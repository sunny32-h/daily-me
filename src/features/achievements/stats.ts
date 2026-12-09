import { db } from '../../db/db'
import { budgetFor, totals } from '../../db/money'
import { habitStreak } from '../../db/habits'
import { loadSettings } from '../../db/settings'
import { monthKey } from '../../lib/money'
import { shiftKey, sleepMinutes, todayKey } from '../../lib/date'
import type { BongPose } from '../../components/Bong'

/* ---------------- Bông lớn lên ---------------- */
export const STAGES: { min: number; name: string; icon: string; pose: BongPose; size: number }[] = [
  { min: 0, name: 'Bé xíu', icon: '🍼', pose: 'stage-0', size: 110 },
  { min: 7, name: 'Bé con', icon: '🌱', pose: 'stage-1', size: 124 },
  { min: 30, name: 'Bé lớn', icon: '🌸', pose: 'stage-2', size: 140 },
  { min: 100, name: 'Bé vương miện', icon: '👑', pose: 'stage-3', size: 156 },
]

export function stageOf(days: number) {
  let i = 0
  STAGES.forEach((s, k) => days >= s.min && (i = k))
  const next = STAGES[i + 1]
  return { ...STAGES[i], index: i, next, toNext: next ? next.min - days : 0 }
}

/* ---------------- Số liệu cho huy hiệu ---------------- */
export interface Stats {
  daysUsed: number
  journalDays: number
  gym: number
  books: number
  steps: number
  sleepGood: number
  photos: number
  moodStreak: number
  studyMin: number
  wishesDone: number
  letters: number
  budgetOkMonths: number
  bestHabit: number
  tasksDone: number
  backup: number
  periodsLogged: number
}

export async function computeStats(): Promise<Stats> {
  const [logs, photos, checks, workouts, media, sessions, wishes, letters, tasks, habits, periods, settings] = await Promise.all([
    db.dayLogs.toArray(),
    db.photos.toArray(),
    db.habitChecks.toArray(),
    db.workouts.count(),
    db.media.toArray(),
    db.studySessions.toArray(),
    db.wishes.toArray(),
    db.letters.count(),
    db.tasks.filter((t) => !!t.done).count(),
    db.habits.toArray(),
    db.periods.count(),
    loadSettings(),
  ])

  // số ngày dùng app = số ngày khác nhau có ghi gì đó
  const used = new Set<string>()
  for (const l of logs) if (l.mood || l.journal || l.water || l.energy || l.isRestDay) used.add(l.date)
  for (const p of photos) used.add(p.date)
  for (const c of checks) if (c.done) used.add(c.date)

  // chuỗi mood hiện tại
  const ok = new Set(logs.filter((l) => l.mood || l.isRestDay).map((l) => l.date))
  let d = todayKey()
  if (!ok.has(d)) d = shiftKey(d, -1)
  let moodStreak = 0
  while (ok.has(d)) {
    moodStreak++
    d = shiftKey(d, -1)
  }

  // tháng đã qua có ngân sách & không vượt
  let budgetOkMonths = 0
  const now = new Date()
  for (let i = 1; i <= 12; i++) {
    const mk = monthKey(new Date(now.getFullYear(), now.getMonth() - i, 1))
    const b = await budgetFor(mk)
    if (!b) continue
    const txs = await db.transactions.where('date').between(`${mk}-01`, `${mk}-31`, true, true).toArray()
    if (txs.length && totals(txs).out <= b) budgetOkMonths++
  }

  const rest = new Set(logs.filter((l) => l.isRestDay).map((l) => l.date))
  let bestHabit = 0
  for (const h of habits) {
    const done = new Set(checks.filter((c) => c.habitId === h.id && c.done).map((c) => c.date))
    bestHabit = Math.max(bestHabit, await habitStreak(h, done, rest))
  }

  return {
    daysUsed: used.size,
    journalDays: logs.filter((l) => l.journal?.trim() || l.happyThings?.some((h) => h.trim())).length,
    gym: workouts,
    books: media.filter((m) => m.type === 'book' && m.status === 'done').length,
    steps: logs.reduce((a, l) => a + (l.steps ?? 0), 0),
    sleepGood: logs.filter((l) => (sleepMinutes(l.sleepStart, l.sleepEnd) ?? 0) >= 7 * 60).length,
    photos: photos.length,
    moodStreak,
    studyMin: sessions.reduce((a, s) => a + s.minutes, 0),
    wishesDone: wishes.filter((w) => w.fulfilled).length,
    letters,
    budgetOkMonths,
    bestHabit,
    tasksDone: tasks,
    backup: settings.lastBackupAt || localStorage.getItem('dm-sync-user') ? 1 : 0,
    periodsLogged: periods,
  }
}

export interface BadgeDef {
  id: string
  icon: string
  name: string
  desc: string
  key: keyof Stats
  target: number
}

export const BADGES: BadgeDef[] = [
  { id: 'first-mood', icon: '🌈', name: 'Ngày đầu tiên', desc: 'Ghi mood lần đầu', key: 'moodStreak', target: 1 },
  { id: 'streak-7', icon: '🔥', name: 'Chuỗi 7 ngày', desc: 'Ghi mood 7 ngày liền', key: 'moodStreak', target: 7 },
  { id: 'streak-30', icon: '☄️', name: 'Chuỗi 30 ngày', desc: 'Ghi mood 30 ngày liền', key: 'moodStreak', target: 30 },
  { id: 'journal-7', icon: '📔', name: 'Cây bút nhỏ', desc: '7 ngày viết nhật ký', key: 'journalDays', target: 7 },
  { id: 'journal-30', icon: '🖋️', name: 'Nhà văn nhí', desc: '30 ngày viết nhật ký', key: 'journalDays', target: 30 },
  { id: 'gym-10', icon: '💪', name: 'Chăm tập', desc: '10 buổi gym', key: 'gym', target: 10 },
  { id: 'books-5', icon: '📚', name: 'Mọt sách', desc: 'Đọc xong 5 cuốn sách', key: 'books', target: 5 },
  { id: 'steps-100k', icon: '👟', name: '100k bước', desc: 'Tổng cộng 100.000 bước', key: 'steps', target: 100000 },
  { id: 'sleep-7', icon: '😴', name: 'Ngủ ngon', desc: '7 ngày ngủ đủ 7 tiếng', key: 'sleepGood', target: 7 },
  { id: 'photos-1', icon: '📸', name: 'Tấm đầu tiên', desc: 'Lưu tấm ảnh kỷ niệm đầu tiên', key: 'photos', target: 1 },
  { id: 'photos-50', icon: '🖼️', name: 'Album 50 tấm', desc: '50 tấm ảnh kỷ niệm', key: 'photos', target: 50 },
  { id: 'study-10h', icon: '🍅', name: 'Chăm học', desc: '10 giờ Pomodoro', key: 'studyMin', target: 600 },
  { id: 'budget-ok', icon: '🐷', name: 'Heo đất vui', desc: 'Một tháng không vượt ngân sách', key: 'budgetOkMonths', target: 1 },
  { id: 'habit-21', icon: '🌳', name: 'Thói quen bén rễ', desc: 'Giữ 1 thói quen 21 lần liền', key: 'bestHabit', target: 21 },
  { id: 'tasks-50', icon: '✅', name: '50 việc xong', desc: 'Hoàn thành 50 việc', key: 'tasksDone', target: 50 },
  { id: 'wish-1', icon: '🌟', name: 'Ước gì được nấy', desc: 'Một điều ước thành sự thật', key: 'wishesDone', target: 1 },
  { id: 'letter-1', icon: '💌', name: 'Gửi tương lai', desc: 'Viết lá thư đầu tiên', key: 'letters', target: 1 },
  { id: 'backup-1', icon: '☁️', name: 'Lên mây', desc: 'Đăng nhập để lưu dữ liệu lên mây', key: 'backup', target: 1 },
  { id: 'days-100', icon: '👑', name: '100 ngày bên nhau', desc: 'Dùng Daily Me 100 ngày', key: 'daysUsed', target: 100 },
]

/** Ghi nhận huy hiệu mới mở khoá, trả về danh sách mới. */
export async function syncBadges(stats?: Stats): Promise<BadgeDef[]> {
  const s = stats ?? (await computeStats())
  const have = new Set((await db.badges.toArray()).map((b) => b.id))
  const fresh = BADGES.filter((b) => !have.has(b.id) && s[b.key] >= b.target)
  if (fresh.length) await db.badges.bulkPut(fresh.map((b) => ({ id: b.id, unlockedAt: Date.now() })))
  return fresh
}

/** Nhẹ hơn computeStats — chỉ đếm số ngày dùng app (cho chip trên màn Hôm nay). */
export async function countDaysUsed(): Promise<number> {
  const [logs, photos, checks] = await Promise.all([db.dayLogs.toArray(), db.photos.toArray(), db.habitChecks.toArray()])
  const used = new Set<string>()
  for (const l of logs) if (l.mood || l.journal || l.water || l.energy || l.isRestDay) used.add(l.date)
  for (const p of photos) used.add(p.date)
  for (const c of checks) if (c.done) used.add(c.date)
  return used.size
}
