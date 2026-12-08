import { differenceInCalendarDays } from 'date-fns'
import type { DayLog, Period } from './db'
import { fromKey, shiftKey, todayKey } from '../lib/date'

export const SYMPTOMS = ['Đau bụng', 'Mụn', 'Thèm ngọt', 'Mệt', 'Đau lưng', 'Đầy hơi', 'Nhức đầu', 'Căng ngực', 'Dễ khóc', 'Khó ngủ']

export type Phase = 'kinh' | 'nang' | 'rung' | 'hoang'
export const PHASES: Record<Phase, { label: string; icon: string; color: string; note: string }> = {
  kinh: { label: 'Kỳ kinh', icon: '🌸', color: '#F28DB2', note: 'Nghỉ ngơi nhiều, uống đồ ấm nha' },
  nang: { label: 'Nang noãn', icon: '🌱', color: '#8FD3B6', note: 'Năng lượng thường lên dần' },
  rung: { label: 'Rụng trứng (dự đoán)', icon: '✨', color: '#B9A3F0', note: 'Hay thấy mình tươi tắn hơn' },
  hoang: { label: 'Hoàng thể', icon: '🌙', color: '#FFB98A', note: 'Dễ mệt, dễ nhạy cảm — thương mình nhiều hơn chút' },
}

const diff = (a: string, b: string) => differenceInCalendarDays(fromKey(a), fromKey(b))

export interface CycleStats {
  sorted: Period[]
  avgCycle: number
  avgLen: number
  /** true khi đã có ít nhất 1 chu kỳ đầy đủ để tính trung bình */
  enoughData: boolean
  current?: Period // kỳ đang diễn ra (hôm nay nằm trong)
  last?: Period
  nextStart?: string
  daysToNext?: number
}

export function cycleStats(periods: Period[], today = todayKey()): CycleStats {
  const sorted = [...periods].sort((a, b) => a.startDate.localeCompare(b.startDate))
  const cycles: number[] = []
  for (let i = 1; i < sorted.length; i++) {
    const c = diff(sorted[i].startDate, sorted[i - 1].startDate)
    if (c >= 15 && c <= 60) cycles.push(c)
  }
  const recent = cycles.slice(-6)
  const avgCycle = recent.length ? Math.round(recent.reduce((a, b) => a + b, 0) / recent.length) : 28
  const lens = sorted.filter((p) => p.endDate).map((p) => diff(p.endDate!, p.startDate) + 1).filter((n) => n >= 1 && n <= 12)
  const avgLen = lens.length ? Math.round(lens.slice(-6).reduce((a, b) => a + b, 0) / Math.min(lens.length, 6)) : 5
  const last = sorted[sorted.length - 1]
  let current: Period | undefined
  if (last) {
    const end = last.endDate ?? shiftKey(last.startDate, avgLen - 1)
    const open = !last.endDate && diff(today, last.startDate) < 12
    if (last.startDate <= today && (today <= end || open)) current = last
  }
  let nextStart: string | undefined
  if (last) {
    nextStart = shiftKey(last.startDate, avgCycle)
    // Trễ vài ngày thì vẫn giữ ngày dự đoán (để báo "trễ"); quên ghi lâu quá mới nhảy sang chu kỳ sau
    while (!current && diff(today, nextStart) > 10) nextStart = shiftKey(nextStart, avgCycle)
  }
  return {
    sorted,
    avgCycle,
    avgLen,
    enoughData: recent.length > 0,
    current,
    last,
    nextStart,
    daysToNext: nextStart ? diff(nextStart, today) : undefined,
  }
}

/** Giai đoạn của 1 ngày, dựa trên kỳ gần nhất bắt đầu trước/đúng ngày đó. */
export function phaseOf(date: string, st: CycleStats): { phase: Phase; day: number } | null {
  let start: Period | undefined
  for (const p of st.sorted) if (p.startDate <= date) start = p
  if (!start) return null
  const day = diff(date, start.startDate) + 1
  if (day > st.avgCycle + 10) return null // quá xa, không đoán bừa
  const len = start.endDate ? diff(start.endDate, start.startDate) + 1 : st.avgLen
  const ov = st.avgCycle - 14
  if (day <= len) return { phase: 'kinh', day }
  if (day >= ov - 1 && day <= ov + 1) return { phase: 'rung', day }
  if (day < ov - 1) return { phase: 'nang', day }
  return { phase: 'hoang', day }
}

/** Mood trung bình theo từng giai đoạn. */
export function moodByPhase(logs: DayLog[], st: CycleStats) {
  const acc: Record<Phase, number[]> = { kinh: [], nang: [], rung: [], hoang: [] }
  for (const l of logs) {
    if (!l.mood) continue
    const ph = phaseOf(l.date, st)
    if (ph) acc[ph.phase].push(l.mood)
  }
  return (Object.keys(acc) as Phase[]).map((k) => ({
    phase: k,
    avg: acc[k].length ? acc[k].reduce((a, b) => a + b, 0) / acc[k].length : null,
    n: acc[k].length,
  }))
}
