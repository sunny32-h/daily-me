import { addDays, format, parseISO, subYears } from 'date-fns'
import { vi } from 'date-fns/locale'

export const WEEK_OPTS = { locale: vi, weekStartsOn: 1 as const }

export function toKey(d: Date): string {
  return format(d, 'yyyy-MM-dd')
}

export function todayKey(): string {
  return toKey(new Date())
}

export function fromKey(key: string): Date {
  return parseISO(key)
}

export function shiftKey(key: string, days: number): string {
  return toKey(addDays(fromKey(key), days))
}

export function lastYearKey(key: string): string {
  return toKey(subYears(fromKey(key), 1))
}

/** "Thứ Hai, 8 tháng 12" */
export function prettyDate(key: string): string {
  const s = format(fromKey(key), 'EEEE, d MMMM', { locale: vi })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function monthTitle(d: Date): string {
  return format(d, "'Tháng' M, yyyy", { locale: vi })
}

/** Số phút ngủ từ giờ ngủ → giờ dậy, tự hiểu qua nửa đêm. */
export function sleepMinutes(start?: string, end?: string): number | null {
  if (!start || !end) return null
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  let m = eh * 60 + em - (sh * 60 + sm)
  if (m <= 0) m += 24 * 60
  return m
}

export function fmtDuration(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  if (!h) return `${m} phút`
  return m ? `${h} tiếng ${m} phút` : `${h} tiếng`
}
