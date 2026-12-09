/**
 * Tính khí của Bông: Hiền 🐰 / Khó chịu 😤 / Giận 💢.
 * "Tự động": Bông (AI) tự xem tình hình của mình (thức khuya, deadline, việc để dành mãi…) rồi đổi tính khí.
 * Khi mình buồn, mệt lả, đang ở chế độ nhẹ nhàng → Bông luôn hiền lại.
 */
import { useSyncExternalStore } from 'react'

export type BongMood = 'hien' | 'kho-chiu' | 'gian'
export type MoodMode = 'auto' | BongMood

export const MOOD_INFO: Record<BongMood, { label: string; emoji: string; chip: string }> = {
  hien: { label: 'Hiền', emoji: '🐰', chip: 'Bông đang hiền' },
  'kho-chiu': { label: 'Khó chịu', emoji: '😤', chip: 'Bông đang khó chịu' },
  gian: { label: 'Giận', emoji: '💢', chip: 'Bông đang giận' },
}
export const isMood = (x: unknown): x is BongMood => x === 'hien' || x === 'kho-chiu' || x === 'gian'
/** Đọc tính khí AI trả về, chấp nhận cả "hiền", "Khó chịu", "kho_chiu", "giận dữ"… */
export function toMood(x: unknown): BongMood | null {
  if (typeof x !== 'string') return null
  const t = x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase()
  if (t.includes('gian') || t.includes('angry')) return 'gian'
  if (t.includes('kho') || t.includes('annoy')) return 'kho-chiu'
  if (t.includes('hien') || t.includes('gentle') || t.includes('kind')) return 'hien'
  return null
}

const KEY = 'dm-bong-mood'
const MODE_KEY = 'dm-bong-mood-mode'
const TTL = 18 * 3600_000 // tính khí tự động giữ tối đa 18 giờ, sau đó Bông hiền lại chờ xem lại

interface Saved {
  mood: BongMood
  why: string
  at: number
}
function load(): Saved | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return s && isMood(s.mood) ? s : null
  } catch {
    return null
  }
}
let saved = load()
let mode: MoodMode = (() => {
  const m = localStorage.getItem(MODE_KEY)
  return m === 'auto' || isMood(m) ? m : 'auto'
})()

export interface MoodSnap {
  mood: BongMood
  why: string
  mode: MoodMode
}
function compute(): MoodSnap {
  if (mode !== 'auto') return { mood: mode, why: 'Chị chọn trong Cài đặt', mode }
  if (!saved || Date.now() - saved.at > TTL) return { mood: 'hien', why: '', mode }
  return { mood: saved.mood, why: saved.why, mode }
}
let snap = compute()
const subs = new Set<() => void>()
function emit() {
  const n = compute()
  if (n.mood === snap.mood && n.why === snap.why && n.mode === snap.mode) return
  snap = n
  subs.forEach((f) => f())
}
const sub = (cb: () => void) => {
  subs.add(cb)
  return () => void subs.delete(cb)
}
// hết hạn 18 giờ thì tự hiền lại
setInterval(emit, 60_000)

/** Tính khí hiện tại (dùng ngoài React). */
export const bongMood = () => snap.mood
export const moodSnap = () => snap
export const useBongMood = () => useSyncExternalStore(sub, () => snap)

/** AI / luật trong máy vừa đánh giá xong. */
export function setAutoMood(mood: BongMood, why: string) {
  saved = { mood, why: why.slice(0, 160), at: Date.now() }
  localStorage.setItem(KEY, JSON.stringify(saved))
  emit()
}
export function setMoodMode(m: MoodMode) {
  mode = m
  localStorage.setItem(MODE_KEY, m)
  emit()
}
