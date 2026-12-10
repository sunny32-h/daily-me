/**
 * Đồng hồ học (Pomodoro tuỳ chỉnh) dùng chung cả app: lưu trong localStorage (endAt) nên rời trang,
 * khoá máy rồi quay lại vẫn đúng giờ. StudyTimerSync (gắn 1 lần trong App) lo chuyển phiên + ghi giờ học
 * kể cả khi chị không mở phòng học.
 */
import { useEffect, useSyncExternalStore } from 'react'
import { db } from '../../db/db'
import { todayKey } from '../../lib/date'
import { toast } from '../../components/ui'

export interface TimerState {
  phase: 'focus' | 'break'
  running: boolean
  endAt: number // ms, khi running
  left: number // giây, khi đang dừng
  focusMin: number
  breakMin: number
  /** số vòng định học trong lượt này */
  rounds: number
  /** đã xong mấy vòng */
  done: number
  subject: string
  /** vừa xong hết các vòng (để phòng học ăn mừng) */
  finishedAt?: number
}

const KEY = 'dm-pomodoro'
const base = { focusMin: 25, breakMin: 5, rounds: 4, done: 0, subject: '' }
const fresh = (s: Partial<TimerState> = {}): TimerState => {
  const x = { ...base, ...s }
  return { ...x, phase: 'focus', running: false, endAt: 0, left: x.focusMin * 60, finishedAt: s.finishedAt }
}

export function loadTimer(): TimerState {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return { ...fresh(raw), ...raw }
  } catch {
    return fresh()
  }
}

let st = loadTimer()
const subs = new Set<() => void>()
function set(s: TimerState) {
  st = s
  localStorage.setItem(KEY, JSON.stringify(s))
  subs.forEach((f) => f())
}
export const useTimer = () =>
  useSyncExternalStore(
    (cb) => {
      subs.add(cb)
      return () => subs.delete(cb)
    },
    () => st,
  )

export const phaseTotal = (s: TimerState) => (s.phase === 'focus' ? s.focusMin : s.breakMin) * 60
export const leftOf = (s: TimerState, now = Date.now()) => (s.running ? Math.max(0, Math.round((s.endAt - now) / 1000)) : s.left)

export const timer = {
  start() {
    set({ ...st, running: true, endAt: Date.now() + st.left * 1000, finishedAt: undefined })
  },
  pause() {
    set({ ...st, running: false, left: leftOf(st) })
  },
  /** đổi cài đặt (chỉ khi chưa chạy giờ học) */
  config(p: Partial<Pick<TimerState, 'focusMin' | 'breakMin' | 'rounds' | 'subject'>>) {
    const n = { ...st, ...p }
    const untouched = !st.running && st.phase === 'focus' && st.left === st.focusMin * 60
    set(untouched ? { ...n, left: n.focusMin * 60 } : n)
  },
  /** dừng hẳn: phần đã học (≥ 3 phút) vẫn được cộng */
  async stop() {
    if (st.phase === 'focus') {
      const learned = Math.floor((phaseTotal(st) - leftOf(st)) / 60)
      if (learned >= 3) {
        await record(learned)
        toast(`Em cộng ${learned} phút học vào tiến độ cho chị rồi nha 📚`)
      }
    }
    set(fresh(st))
  },
  /** bỏ qua phần hiện tại (nghỉ xong sớm / học đủ rồi) */
  async skip() {
    if (st.phase === 'break') return set({ ...st, phase: 'focus', running: true, endAt: Date.now() + st.focusMin * 60_000, left: st.focusMin * 60 })
    const learned = Math.floor((phaseTotal(st) - leftOf(st)) / 60)
    if (learned >= 3) await record(learned)
    next(false)
  },
}

async function record(minutes: number) {
  await db.studySessions.add({ date: todayKey(), minutes, subject: st.subject.trim() || undefined, at: Date.now() })
}

/** xong một phần: học → nghỉ (hoặc hết vòng), nghỉ → học */
function next(late: boolean) {
  if (st.phase === 'focus') {
    const done = st.done + 1
    if (done >= st.rounds) {
      set({ ...fresh(st), done: 0, finishedAt: Date.now() })
      return 'all'
    }
    if (late) {
      set({ ...fresh(st), done })
      return 'late'
    }
    set({ ...st, done, phase: 'break', running: true, endAt: Date.now() + st.breakMin * 60_000, left: st.breakMin * 60 })
    return 'break'
  }
  set({ ...st, phase: 'focus', running: true, endAt: Date.now() + st.focusMin * 60_000, left: st.focusMin * 60 })
  return 'focus'
}

/** tiếng "tinh tong" nhẹ khi chuyển phiên */
function chime(up: boolean) {
  try {
    const c = new AudioContext()
    ;(up ? [659, 784, 1047] : [784, 659]).forEach((f, i) => {
      const o = c.createOscillator()
      const g = c.createGain()
      const t = c.currentTime + i * 0.16
      o.type = 'sine'
      o.frequency.value = f
      g.gain.setValueAtTime(0.0001, t)
      g.gain.linearRampToValueAtTime(0.12, t + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9)
      o.connect(g).connect(c.destination)
      o.start(t)
      o.stop(t + 1)
    })
    setTimeout(() => c.close(), 2000)
  } catch {
    /* không có âm thanh thì thôi */
  }
}

let busy = false
async function check() {
  if (busy || !st.running || leftOf(st) > 0) return
  busy = true
  try {
    const endAt = st.endAt
    const late = Date.now() - endAt > st.breakMin * 60_000 // mở lại app lâu sau khi hết giờ
    if (st.phase === 'focus') await record(st.focusMin)
    if (st.endAt !== endAt) return // đã có chỗ khác xử lý
    const r = next(late)
    if (r === 'all') toast(`Xong hết ${st.rounds || ''} vòng rồi! Chị giỏi quá trời 🎉📚`)
    else if (r === 'late') toast(`Em cộng ${st.focusMin} phút học vào tiến độ cho chị rồi nha 🍅`)
    else if (r === 'break') toast(`Xong ${st.focusMin} phút rồi! Nghỉ ${st.breakMin} phút nha chị ☕`)
    else toast('Hết giờ nghỉ rồi, mình học tiếp nha chị 📚')
    if (!late) {
      chime(r !== 'focus')
      navigator.vibrate?.(300)
    }
  } finally {
    busy = false
  }
}

/** Gắn 1 lần trong App. */
export function StudyTimerSync() {
  useEffect(() => {
    const id = setInterval(check, 1000)
    const vis = () => check()
    document.addEventListener('visibilitychange', vis)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', vis)
    }
  }, [])
  return null
}
