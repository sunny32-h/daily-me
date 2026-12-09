/**
 * Bông AI: app KHÔNG giữ API key nào. Câu hỏi được gửi tới máy chủ nhỏ trên Supabase (Edge Function "bong-ai"),
 * máy chủ gắn Gemini API key của chủ app (lưu trong Supabase Secrets) rồi hỏi Google.
 * Muốn dùng thì phải đăng nhập. Giới hạn lượt/ngày tuỳ biến DAILY_LIMIT trên máy chủ (mặc định không giới hạn).
 */
import { cloudReady, sb } from '../sync/supabase'
import { syncState, useSyncStatus } from '../sync/sync'

/** Thứ tự model chị chọn: Flash Lite cho nhanh + nhiều lượt; hết lượt / Google bận thì tự xuống model kế tiếp. */
export const MODEL_CHAIN = [
  // gói miễn phí (12/2026): mỗi bản Flash Lite 15 lượt/phút, 500 lượt/ngày; Flash & Gemini 4 chỉ 5 lượt/phút, 20 lượt/ngày
  'gemini-flash-lite-latest',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-4-hydrogen',
]
const SKIP_STORE = 'dm-ai-skip2' // { "model" hoặc "model+search": thời điểm (ms) hết bỏ qua }

function skips(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(SKIP_STORE) ?? '{}')
  } catch {
    return {}
  }
}
const skipKey = (model: string, search?: boolean) => (search ? `${model}+search` : model)
function skip(model: string, search: boolean | undefined, ms: number) {
  localStorage.setItem(SKIP_STORE, JSON.stringify({ ...skips(), [skipKey(model, search)]: Date.now() + ms }))
}
function usable(search?: boolean): string[] {
  const s = skips()
  const now = Date.now()
  const list = MODEL_CHAIN.filter((m) => !(s[skipKey(m, search)] > now) && !(s[m] > now && s[m] - now > 86_400_000))
  return list.length ? list : MODEL_CHAIN.slice(0, 1)
}
const HOUR = 3_600_000

/** Model Bông sẽ thử đầu tiên lúc này. */
export function getModel(): string {
  return usable()[0]
}

/** true khi Bông AI dùng được: app đã nối Supabase và đã đăng nhập. */
export function useHasKey(): boolean {
  const st = useSyncStatus()
  return cloudReady && st.state !== 'off' && st.state !== 'signed-out'
}

/** Như useHasKey nhưng dùng được ngoài React. */
export function hasKeyNow(): boolean {
  const st = syncState()
  return cloudReady && st !== 'off' && st !== 'signed-out'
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

/** Gửi 1 yêu cầu tới máy chủ "bong-ai" (kèm token đăng nhập). */
async function proxy(payload: unknown): Promise<Response> {
  if (!cloudReady) throw new AiError('Bông AI chưa được bật trên bản này nha 🔧')
  if (!navigator.onLine) throw new AiError('Máy đang không có mạng, có mạng em mới nói chuyện được nha 📶')
  // getSession đôi khi bị kẹt (mở app ở nhiều tab cùng lúc) → đợi tối đa 6 giây
  const sess = await Promise.race([
    sb().auth.getSession(),
    new Promise<null>((r) => setTimeout(() => r(null), 6000)),
  ])
  if (!sess) throw Object.assign(new AiError('Em kết nối hơi chậm, thử lại xíu nha 🌧️'), { status: 599 })
  const token = sess.data.session?.access_token
  if (!token) throw new AiError('Đăng nhập ở Cài đặt → Tài khoản là em nói chuyện được liền nè 🔑')
  // không để một lượt hỏi treo mãi: quá 75 giây thì bỏ, thử model khác
  const ctl = new AbortController()
  const kill = setTimeout(() => ctl.abort(), 75_000)
  try {
    return await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/bong-ai`, {
      signal: ctl.signal,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        apikey: import.meta.env.VITE_SUPABASE_KEY as string,
      },
      body: JSON.stringify(payload),
    })
  } catch (e) {
    if (ctl.signal.aborted) throw Object.assign(new AiError('Máy chủ trả lời lâu quá, lát thử lại nha 🌧️'), { status: 504 })
    void e
    throw new AiError('Không kết nối được tới máy chủ. Kiểm tra mạng giúp em nha 📶')
  } finally {
    clearTimeout(kill)
  }
}

/** Nhờ máy chủ lấy giùm 1 trang (bản tin VnExpress, giá chứng khoán VNDirect). */
export async function fetchFeed(url: string): Promise<string> {
  const res = await proxy({ action: 'feed', url })
  if (!res.ok) throw new AiError(`Em chưa lấy được tin (mã ${res.status}), lát thử lại nha`)
  return res.text()
}

/** path: 'models?…' (danh sách model) hoặc 'models/<tên>:generateContent' */
async function request(path: string, init?: RequestInit) {
  const m = path.match(/^models\/([^:]+):generateContent/)
  const payload = m ? { action: 'generate', model: m[1], body: JSON.parse(String(init?.body ?? '{}')) } : { action: 'models' }
  const res = await proxy(payload)
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    const google = res.status === 429 && !text.includes('"limit"')
    // Hết lượt của app → nghỉ 15 phút. Google bắt model nghỉ thì để generate() đổi model khác.
    if (res.status === 429 && !google) localStorage.setItem('dm-ai-cooldown', String(Date.now() + 15 * 60_000))
    throw Object.assign(new AiError(friendly(res.status, text)), { status: res.status, google })
  }
  return res.json()
}

/** Hỏi thử từ đầu chuỗi để biết model nào đang dùng được. Trả về tên model đó. */
export async function checkKey(): Promise<string> {
  const r = await generate('Trả lời đúng 1 chữ: ok', [{ role: 'user', text: 'ping' }], { temperature: 0 })
  return r.model
}

export interface Turn {
  role: 'user' | 'model'
  text: string
  /** ảnh gửi kèm (base64, không có tiền tố data:) */
  images?: { mime: string; data: string }[]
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
): Promise<{ text: string; sources: Source[]; model: string }> {
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: turns.map((t) => ({ role: t.role, parts: [...(t.images ?? []).map((i) => ({ inline_data: { mime_type: i.mime, data: i.data } })), { text: t.text }] })),
    ...(opts.search ? { tools: [{ google_search: {} }] } : {}),
    generationConfig: {
      temperature: opts.temperature ?? 0.8,
      ...(opts.json && !opts.search ? { responseMimeType: 'application/json' } : {}),
    },
  }
  const run = (model: string) =>
    request(`models/${model}:generateContent`, { method: 'POST', body: JSON.stringify(body) })

  let data
  let used = ''
  let lastErr: unknown
  for (const model of usable(opts.search)) {
    try {
      data = await run(model)
      used = model
      break
    } catch (e) {
      const { status, google } = e as { status?: number; google?: boolean }
      lastErr = e
      if (status === 404) skip(model, false, 7 * 24 * HOUR) // Google gỡ / không mở cho key này → 1 tuần sau thử lại
      else if ((status === 429 && google) || status === 403) skip(model, opts.search, HOUR) // hết lượt → 1 tiếng sau thử lại
      else if (status && status >= 500) skip(model, opts.search, 5 * 60_000) // Google đang bận → thử model khác, 5 phút sau quay lại
      else throw e
    }
  }
  if (!data) {
    if (opts.search && (lastErr as { status?: number })?.status === 429)
      throw new AiError('Key AI hiện tại chưa được dùng Google Search nên em chưa đọc tin mới được 📰')
    throw lastErr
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
  return { text, sources, model: used }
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
