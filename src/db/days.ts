import { useLiveQuery } from 'dexie-react-hooks'
import { db, type DayLog, type Task } from './db'
import { shiftKey, todayKey } from '../lib/date'
import { SOFT_TASKS } from '../lib/bong'

export function useDayLog(date: string): DayLog | undefined | null {
  // null = chưa có dòng nào cho ngày này; undefined = đang tải
  return useLiveQuery(async () => (await db.dayLogs.get(date)) ?? null, [date])
}

export async function updateDay(date: string, patch: Partial<DayLog>) {
  await db.transaction('rw', db.dayLogs, async () => {
    const cur = await db.dayLogs.get(date)
    await db.dayLogs.put({ ...(cur ?? { date }), ...patch, date, updatedAt: Date.now() })
  })
}

export async function addWater(date: string, delta = 1) {
  const cur = await db.dayLogs.get(date)
  const water = Math.max(0, Math.min(20, (cur?.water ?? 0) + delta))
  await updateDay(date, { water })
  return water
}

/* ---------------- Việc ---------------- */

export function useTasks(date: string): Task[] | undefined {
  return useLiveQuery(
    async () =>
      (await db.tasks.where('date').equals(date).toArray()).sort(
        (a, b) =>
          a.done - b.done ||
          (a.time ?? '99').localeCompare(b.time ?? '99') ||
          (b.priority ?? 2) - (a.priority ?? 2) ||
          a.createdAt - b.createdAt,
      ),
    [date],
  )
}

export async function addTask(t: Omit<Task, 'id' | 'done' | 'postponeCount' | 'createdAt' | 'source'> & Partial<Task>) {
  return db.tasks.add({ done: 0, postponeCount: 0, source: 'manual', createdAt: Date.now(), ...t })
}

export async function toggleTask(t: Task) {
  const done = t.done ? 0 : 1
  await db.tasks.update(t.id!, { done, doneAt: done ? Date.now() : undefined })
  return done
}

/** "Để mai nha" — dời việc sang ngày mai, đếm số lần dời. */
export async function postponeTask(t: Task) {
  await db.tasks.update(t.id!, { date: shiftKey(t.date, 1), postponeCount: (t.postponeCount ?? 0) + 1 })
}

export async function deleteTask(id: number) {
  await db.tasks.delete(id)
}

/**
 * Chế độ nhẹ nhàng: việc gốc chưa xong dời sang mai (không tính là trì hoãn),
 * thay bằng vài việc nhẹ + 2 món trong Self-care menu.
 */
export async function enterSoftMode(date: string) {
  await db.transaction('rw', db.tasks, db.dayLogs, db.selfCare, async () => {
    const tomorrow = shiftKey(date, 1)
    const open = await db.tasks.where('date').equals(date).filter((t) => !t.done && t.source !== 'softmode').toArray()
    for (const t of open) await db.tasks.update(t.id!, { date: tomorrow })
    const care = await db.selfCare.toArray()
    const picks = care.sort(() => Math.random() - 0.5).slice(0, 2).map((c) => c.text)
    const now = Date.now()
    await db.tasks.bulkAdd(
      [...SOFT_TASKS, ...picks].map((title, i) => ({
        title,
        date,
        done: 0 as const,
        postponeCount: 0,
        source: 'softmode' as const,
        createdAt: now + i,
      })),
    )
    const cur = await db.dayLogs.get(date)
    await db.dayLogs.put({ ...(cur ?? { date }), date, isSoftMode: true, softModeAsked: true, updatedAt: now })
  })
}

export async function leaveSoftMode(date: string) {
  await db.transaction('rw', db.tasks, db.dayLogs, async () => {
    await db.tasks.where('date').equals(date).filter((t) => t.source === 'softmode' && !t.done).delete()
    const cur = await db.dayLogs.get(date)
    await db.dayLogs.put({ ...(cur ?? { date }), date, isSoftMode: false, updatedAt: Date.now() })
  })
}

/**
 * Chuỗi 🔥: số ngày liên tiếp có ghi mood hoặc là ngày nghỉ.
 * Hôm nay chưa ghi thì vẫn tính chuỗi tới hôm qua (chưa hết ngày mà).
 */
export function useStreak(): number | undefined {
  return useLiveQuery(async () => {
    const logs = await db.dayLogs.toArray()
    const ok = new Set(logs.filter((l) => l.mood || l.isRestDay).map((l) => l.date))
    let d = todayKey()
    if (!ok.has(d)) d = shiftKey(d, -1)
    let n = 0
    while (ok.has(d)) {
      n++
      d = shiftKey(d, -1)
    }
    return n
  }, [])
}
