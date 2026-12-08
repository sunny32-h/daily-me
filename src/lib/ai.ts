/**
 * Bông AI: app KHÔNG giữ API key nào. Câu hỏi được gửi tới máy chủ nhỏ trên Supabase (Edge Function "bong-ai"),
 * máy chủ gắn Gemini API key của chủ app (lưu trong Supabase Secrets) rồi hỏi Google.
 * Muốn dùng thì phải đăng nhập. Giới hạn lượt/ngày tuỳ biến DAILY_LIMIT trên máy chủ (mặc định không giới hạn).
 */
import { cloudReady, sb } from '../sync/supabase'
import { useSyncStatus } from '../sync/sync'

const MODEL_STORE = 'dm-gemini-model-v2' // model xịn nhất (Pro mới nhất)
const FAST_STORE = 'dm-gemini-fast' // model dự phòng khi Pro bị Google bắt nghỉ
const FALLBACK_MODEL = 'gemini-2.5-pro'
const FALLBACK_FAST = 'gemini-2.5-flash'

export function getModel(): string {
  return localStorage.getItem(MODEL_STORE) || FALLBACK_MODEL
}
function getFast(): string {
  return localStorage.getItem(FAST_STORE) || FALLBACK_FAST
}

/** true khi Bông AI dùng được: app đã nối Supabase và đã đăng nhập. */
export function useHasKey(): boolean {
  const st = useSyncStatus()
  return cloudReady && st.state !== 'off' && st.state !== 'signed-out'
}

/** Vừa bị báo hết lượt → tạm không tự gọi AI trong 15 phút. */
export function inCooldown() {
  return Number(localStorage.getItem('dm-ai-cooldown') ?? 0) > Date.now()
}

export class AiError extends Error {}

function friendly(status: number, body: string): string {
  if (status === 401) return 'Mình đăng nhập lại giúp em nha 🔑'
  if (status === 429 && body.includes('"limit"')) return 'Hôm nay mình hỏi em nhiều quá rồi, mai em trả lời tiếp nha 🫖'
  if (status === 429) return 'Google đang bắt em nghỉ xíu vì nhiều người hỏi quá. Lát nữa thử lại nha 🫖'
  if (status === 503 && body.includes('no-key')) return 'Bông AI chưa được chủ app bật. Đợi chút nha 🔧'
  if (status === 400 && /API_KEY|api key/i.test(body)) return 'Key AI của app đang có vấn đề, em báo chủ app rồi nha 🔧'
  if (status === 404 && body.includes('NOT_FOUND') && body.includes('Function')) return 'Máy chủ Bông AI chưa sẵn sàng. Đợi chút nha 🔧'
  if (status >= 500) return 'Máy chủ đang mệt, lát thử lại nha 🌧️'
  return `Em chưa trả lời được (mã ${status}). Thử lại sau xíu nha`
}

/** path: 'models?…' (danh sách model) hoặc 'models/<tên>:generateContent' */
async function request(path: string, init?: RequestInit) {
  if (!cloudReady) throw new AiError('Bông AI chưa được bật trên bản này nha 🔧')
  if (!navigator.onLine) throw new AiError('Máy đang không có mạng, có mạng em mới nói chuyện được nha 📶')
  const { data } = await sb().auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new AiError('Đăng nhập ở Cài đặt → Tài khoản là em nói chuyện được liền nè 🔑')
  const m = path.match(/^models\/([^:]+):generateContent/)
  const payload = m ? { action: 'generate', model: m[1], body: JSON.parse(String(init?.body ?? '{}')) } : { action: 'models' }
  let res: Response
  try {
    res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/bong-ai`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        apikey: import.meta.env.VITE_SUPABASE_KEY as string,
      },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new AiError('Không kết nối được tới máy chủ. Kiểm tra mạng giúp em nha 📶')
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    const google = res.status === 429 && !text.includes('"limit"')
    // Hết lượt của app → nghỉ 15 phút. Google bắt Pro nghỉ thì để generate() đổi qua Flash.
    if (res.status === 429 && !google) localStorage.setItem('dm-ai-cooldown', String(Date.now() + 15 * 60_000))
    throw Object.assign(new AiError(friendly(res.status, text)), { status: res.status, google })
  }
  return res.json()
}

interface ModelInfo {
  name: string
  supportedGenerationMethods?: string[]
}

/** Chọn model mới nhất theo loại: 'pro' (xịn nhất) hoặc 'flash' (nhanh, dự phòng). */
function bestModel(models: ModelInfo[], kind: 'pro' | 'flash'): string | null {
  const re = kind === 'pro' ? /^gemini-[\d.]+-pro/ : /^gemini-[\d.]+-flash/
  const ok = models
    .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m) => m.name.replace(/^models\//, ''))
    .filter((n) => re.test(n) && !/(image|tts|audio|live|exp|thinking|8b|lite|customtools|computer)/.test(n))
  const score = (n: string) => {
    const v = parseFloat(n.split('-')[1]) || 0
    return v * 100 - (n.includes('preview') ? 5 : 0) - (/\d{3,}$/.test(n) ? 1 : 0)
  }
  ok.sort((a, b) => score(b) - score(a))
  return ok[0] ?? null
}

/** Hỏi Google có những model nào, chọn bản Pro mới nhất (và 1 bản Flash dự phòng). */
export async function checkKey(): Promise<string> {
  const data = await request('models?pageSize=200')
  const list = data.models ?? []
  const fast = bestModel(list, 'flash') ?? FALLBACK_FAST
  const m = bestModel(list, 'pro') ?? fast
  localStorage.setItem(MODEL_STORE, m)
  localStorage.setItem(FAST_STORE, fast)
  return m
}

export interface Turn {
  role: 'user' | 'model'
  text: string
}

export interface Source {
  title: string
  uri: string
}

/** Gửi 1 lượt hỏi. `system` là tính cách + bối cảnh, `turns` là đoạn chat trước đó. */
export async function ask(system: string, turns: Turn[], opts: { json?: boolean; temperature?: number } = {}): Promise<string> {
  return (await generate(system, turns, opts)).text
}

/** Hỏi có tra Google (tin tức, giá cổ phiếu…). Trả thêm danh sách nguồn. */
export async function askWithSearch(system: string, prompt: string): Promise<{ text: string; sources: Source[] }> {
  return generate(system, [{ role: 'user', text: prompt }], { search: true, temperature: 0.4 })
}

async function generate(
  system: string,
  turns: Turn[],
  opts: { json?: boolean; temperature?: number; search?: boolean },
): Promise<{ text: string; sources: Source[] }> {
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
    ...(opts.search ? { tools: [{ google_search: {} }] } : {}),
    generationConfig: {
      temperature: opts.temperature ?? 0.8,
      ...(opts.json && !opts.search ? { responseMimeType: 'application/json' } : {}),
    },
  }
  const run = (model: string) =>
    request(`models/${model}:generateContent`, { method: 'POST', body: JSON.stringify(body) })

  let data
  try {
    if (!localStorage.getItem(MODEL_STORE)) await checkKey().catch(() => {})
    data = await run(getModel())
  } catch (e) {
    const { status: st, google } = e as { status?: number; google?: boolean }
    // Model cũ bị Google gỡ → tìm model mới rồi thử lại một lần
    if (st === 404) data = await run(await checkKey())
    // Pro bị Google bắt nghỉ (hết lượt miễn phí của Pro) → hỏi bản Flash
    else if (st === 429 && google && getFast() !== getModel()) data = await run(getFast())
    else throw e
  }
  const cand = data.candidates?.[0]
  const text: string = (cand?.content?.parts ?? [])
    .filter((p: { thought?: boolean }) => !p.thought)
    .map((p: { text?: string }) => p.text ?? '')
    .join('')
    .trim()
  if (!text) {
    if (data.promptFeedback?.blockReason || cand?.finishReason === 'SAFETY')
      throw new AiError('Chuyện này em không nói được, mình đổi cách hỏi khác nha 🫧')
    throw new AiError('Em lỡ quên mất câu trả lời rồi, hỏi lại em nha 🥺')
  }
  const seen = new Set<string>()
  const sources: Source[] = []
  for (const c of cand?.groundingMetadata?.groundingChunks ?? []) {
    const w = c.web
    if (w?.uri && !seen.has(w.uri)) {
      seen.add(w.uri)
      sources.push({ title: w.title ?? w.uri, uri: w.uri })
    }
  }
  return { text, sources }
}

/** Lấy JSON ra từ câu trả lời (kể cả khi bị bọc trong ```json). */
export function parseJson<T>(text: string): T | null {
  const m = text.match(/```(?:json)?\s*([\s\S]*?)```/)
  try {
    return JSON.parse((m ? m[1] : text).trim()) as T
  } catch {
    return null
  }
}
