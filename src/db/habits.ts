import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Habit } from './db'
import { fromKey, shiftKey, todayKey } from '../lib/date'

/** Thứ trong tuần theo kiểu VN: 1 = Thứ Hai … 7 = Chủ nhật. */
export function dowOf(key: string): number {
  const d = fromKey(key).getDay()
  return d === 0 ? 7 : d
}

export const DOW_SHORT = ['', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

export function isScheduled(h: Habit, key: string) {
  return h.daysOfWeek.includes(dowOf(key)) && key >= toDayKey(h.createdAt)
}

function toDayKey(ms: number) {
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function useHabits(): Habit[] | undefined {
  return useLiveQuery(async () => (await db.habits.toArray()).filter((h) => !h.archived), [])
}

/** Bộ các habitId đã xong trong ngày. */
export function useHabitDone(date: string): Set<number> | undefined {
  return useLiveQuery(
    async () =>
      new Set((await db.habitChecks.where('date').equals(date).toArray()).filter((c) => c.done).map((c) => c.habitId)),
    [date],
  )
}

export async function toggleHabit(habitId: number, date: string) {
  const cur = await db.habitChecks.get([habitId, date])
  const done = cur?.done ? 0 : 1
  await db.habitChecks.put({ habitId, date, done })
  return done
}

/**
 * Chuỗi 🔥 của 1 thói quen: đếm ngược các ngày CÓ LỊCH liên tiếp đã xong.
 * Ngày không có lịch thì bỏ qua (không làm đứt). Hôm nay chưa xong thì chưa tính là đứt.
 * Ngày nghỉ (isRestDay) cũng không làm đứt chuỗi.
 */
export async function habitStreak(h: Habit, done: Set<string>, rest: Set<string>): Promise<number> {
  let d = todayKey()
  let n = 0
  const start = toDayKey(h.createdAt)
  if (!done.has(d)) d = shiftKey(d, -1)
  for (let i = 0; i < 400 && d >= start; i++) {
    if (h.daysOfWeek.includes(dowOf(d))) {
      if (done.has(d)) n++
      else if (!rest.has(d)) break
    }
    d = shiftKey(d, -1)
  }
  return n
}

export function useHabitStreaks(): Map<number, number> | undefined {
  return useLiveQuery(async () => {
    const [habits, checks, logs] = await Promise.all([
      db.habits.toArray(),
      db.habitChecks.toArray(),
      db.dayLogs.toArray(),
    ])
    const rest = new Set(logs.filter((l) => l.isRestDay).map((l) => l.date))
    const map = new Map<number, number>()
    for (const h of habits) {
      const done = new Set(checks.filter((c) => c.habitId === h.id && c.done).map((c) => c.date))
      map.set(h.id!, await habitStreak(h, done, rest))
    }
    return map
  }, [])
}

export async function deleteHabit(id: number) {
  await db.transaction('rw', db.habits, db.habitChecks, async () => {
    await db.habits.delete(id)
    await db.habitChecks.where('habitId').equals(id).delete()
  })
}
