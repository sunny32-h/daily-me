/**
 * Gọi Gemini (Google AI Studio) thẳng từ máy, không qua server nào.
 * API key nằm trong localStorage của máy này — không nằm trong code, không vào file backup.
 */
import { useSyncExternalStore } from 'react'

const KEY_STORE = 'dm-gemini-key'
const MODEL_STORE = 'dm-gemini-model'
const BASE = 'https://generativelanguage.googleapis.com/v1beta'
const FALLBACK_MODEL = 'gemini-2.5-flash'

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function getKey(): string {
  return localStorage.getItem(KEY_STORE) ?? ''
}

export function setKey(k: string) {
  if (k) localStorage.setItem(KEY_STORE, k.trim())
  else {
    localStorage.removeItem(KEY_STORE)
    localStorage.removeItem(MODEL_STORE)
  }
  emit()
}

export function getModel(): string {
  return localStorage.getItem(MODEL_STORE) || FALLBACK_MODEL
}

/** true nếu máy này đã có key. Tự cập nhật khi dán/xoá key. */
export function useHasKey(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => !!getKey(),
  )
}

/** Vừa bị Google báo hết lượt → tạm không tự gọi AI trong 15 phút. */
export function inCooldown() {
  return Number(localStorage.getItem('dm-ai-cooldown') ?? 0) > Date.now()
}

export class AiError extends Error {}

function friendly(status: number, body: string): string {
  if (status === 400 && /API_KEY|api key/i.test(body)) return 'Key này hình như không đúng á, kiểm tra lại giúp em nha 🔑'
  if (status === 403) return 'Key này chưa được phép dùng Gemini. Mở lại AI Studio xem thử nha 🔑'
  if (status === 429) return 'Hôm nay hỏi em nhiều quá nên Google bắt nghỉ xíu rồi. Lát nữa thử lại nha 🫖'
  if (status >= 500) return 'Máy chủ của Google đang mệt, lát thử lại nha 🌧️'
  return `Em chưa trả lời được (mã ${status}). Thử lại sau xíu nha`
}

async function request(path: string, init?: RequestInit) {
  const key = getKey()
  if (!key) throw new AiError('Chưa có API key nè, vào Cài đặt dán key cho em nha 🔑')
  if (!navigator.onLine) throw new AiError('Máy đang không có mạng, có mạng em mới nói chuyện được nha 📶')
  let res: Response
  try {
    res = await fetch(`${BASE}/${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key, ...init?.headers },
    })
  } catch {
    throw new AiError('Không kết nối được tới Google. Kiểm tra mạng giúp em nha 📶')
  }
  if (res.status === 429) localStorage.setItem('dm-ai-cooldown', String(Date.now() + 15 * 60_000))
  if (!res.ok) throw Object.assign(new AiError(friendly(res.status, await res.text().catch(() => ''))), { status: res.status })
  return res.json()
}

interface ModelInfo {
  name: string
  supportedGenerationMethods?: string[]
}

/** Chọn bản "flash" mới nhất mà key này dùng được (nhanh, rẻ, đủ thông minh). */
function bestModel(models: ModelInfo[]): string | null {
  const ok = models
    .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m) => m.name.replace(/^models\//, ''))
    .filter((n) => /^gemini-[\d.]+-flash/.test(n) && !/(image|tts|audio|live|exp|thinking|8b)/.test(n))
  const score = (n: string) => {
    const v = parseFloat(n.split('-')[1]) || 0
    return v * 100 - (n.includes('lite') ? 30 : 0) - (n.includes('preview') ? 20 : 0) - (/\d{3,}$/.test(n) ? 1 : 0)
  }
  ok.sort((a, b) => score(b) - score(a))
  return ok[0] ?? null
}

/** Kiểm tra key + chọn model. Trả về tên model đang dùng. */
export async function checkKey(): Promise<string> {
  const data = await request('models?pageSize=200')
  const m = bestModel(data.models ?? []) ?? FALLBACK_MODEL
  localStorage.setItem(MODEL_STORE, m)
  return m
}

export interface Turn {
  role: 'user' | 'model'
  text: string
}

/** Gửi 1 lượt hỏi. `system` là tính cách + bối cảnh, `turns` là đoạn chat trước đó. */
export async function ask(system: string, turns: Turn[], opts: { json?: boolean; temperature?: number } = {}): Promise<string> {
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
    generationConfig: {
      temperature: opts.temperature ?? 0.8,
      ...(opts.json ? { responseMimeType: 'application/json' } : {}),
    },
  }
  const run = (model: string) =>
    request(`models/${model}:generateContent`, { method: 'POST', body: JSON.stringify(body) })

  let data
  try {
    data = await run(getModel())
  } catch (e) {
    // Model cũ bị Google gỡ → tìm model mới rồi thử lại một lần
    if ((e as { status?: number }).status === 404) data = await run(await checkKey())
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
  return text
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
