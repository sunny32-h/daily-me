/**
 * Gom số liệu của một khoảng ngày + tự tìm "insight" (quy luật nhỏ) trong dữ liệu.
 * Chạy hoàn toàn trên máy, không cần AI. AI chỉ đọc kết quả này để nói cho dễ thương.
 */
import { db, type DayLog } from '../../db/db'
import { dowOf, isScheduled } from '../../db/habits'
import { totals } from '../../db/money'
import { shiftKey, sleepMinutes, fmtDuration, todayKey } from '../../lib/date'
import { fmtMoney } from '../../lib/money'
import { moodInfo } from '../../lib/mood'

const DOW_NAME = ['', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật']

export interface Report {
  from: string
  to: string
  days: number
  moodCount: number
  moodAvg: number | null
  moodDist: number[] // index 1..5
  topTags: { tag: string; n: number }[]
  bestDay?: { date: string; mood: number; text?: string }
  journalDays: number
  happyThings: string[]
  sleepAvg: number | null
  sleepNights: number
  waterAvg: number | null
  stepsTotal: number
  stepsAvg: number | null
  screenAvg: number | null
  tasksDone: number
  tasksOpen: number
  habitRate: number | null
  habitBest?: { name: string; icon: string; rate: number }
  gym: number
  moneyOut: number
  moneyIn: number
  topCats: { cat: string; amount: number }[]
  studyMin: number
  photos: number
  mediaDone: string[]
  wishesDone: string[]
  insights: string[]
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
const r1 = (x: number) => Math.round(x * 10) / 10

function daysBetween(from: string, to: string) {
  const out: string[] = []
  for (let d = from; d <= to && out.length < 400; d = shiftKey(d, 1)) out.push(d)
  return out
}

export async function buildReport(from: string, to: string): Promise<Report> {
  const end = to > todayKey() ? todayKey() : to
  const inRange = <T extends { date: string }>(xs: T[]) => xs.filter((x) => x.date >= from && x.date <= end)
  const [logsAll, tasks, habits, checks, workouts, txs, sessions, photos, media, wishes] = await Promise.all([
    db.dayLogs.toArray(),
    db.tasks.where('date').between(from, end, true, true).toArray(),
    db.habits.toArray(),
    db.habitChecks.where('date').between(from, end, true, true).toArray(),
    db.workouts.where('date').between(from, end, true, true).count(),
    db.transactions.where('date').between(from, end, true, true).toArray(),
    db.studySessions.where('date').between(from, end, true, true).toArray(),
    db.photos.where('date').between(from, end, true, true).count(),
    db.media.toArray(),
    db.wishes.toArray(),
  ])
  const logs = inRange(logsAll)
  const days = daysBetween(from, end)

  const moods = logs.filter((l) => l.mood)
  const moodDist = [0, 0, 0, 0, 0, 0]
  moods.forEach((l) => moodDist[l.mood!]++)
  const tagCount = new Map<string, number>()
  moods.forEach((l) => l.moodTags?.forEach((t) => tagCount.set(t, (tagCount.get(t) ?? 0) + 1)))
  const best = [...moods].sort((a, b) => b.mood! - a.mood! || (b.journal?.length ?? 0) - (a.journal?.length ?? 0))[0]

  const sleeps = logs.map((l) => sleepMinutes(l.sleepStart, l.sleepEnd)).filter((x): x is number => x !== null)
  const steps = logs.map((l) => l.steps ?? 0).filter((x) => x > 0)

  // thói quen: số lần xong / số lần có lịch
  const rest = new Set(logs.filter((l) => l.isRestDay).map((l) => l.date))
  const doneSet = new Set(checks.filter((c) => c.done).map((c) => `${c.habitId}|${c.date}`))
  let sched = 0
  let hit = 0
  let habitBest: Report['habitBest']
  for (const h of habits.filter((h) => !h.archived)) {
    let s = 0
    let d = 0
    for (const day of days) {
      if (rest.has(day) || !isScheduled(h, day) || day < toDay(h.createdAt)) continue
      s++
      if (doneSet.has(`${h.id}|${day}`)) d++
    }
    sched += s
    hit += d
    if (s >= 2 && (!habitBest || d / s > habitBest.rate)) habitBest = { name: h.name, icon: h.icon, rate: d / s }
  }

  const out = txs.filter((t) => t.type === 'out')
  const cats = new Map<string, number>()
  out.forEach((t) => cats.set(t.category, (cats.get(t.category) ?? 0) + t.amount))
  const { inc, out: outSum } = totals(txs)

  const inDays = (ms?: string) => !!ms && ms >= from && ms <= end
  const insightFrom = shiftKey(end, -Math.max(60, days.length) + 1)
  const insightLogs = logsAll.filter((l) => l.date >= insightFrom && l.date <= end)
  const insightTx = await db.transactions.where('date').between(insightFrom, end, true, true).toArray()

  return {
    from,
    to: end,
    days: days.length,
    moodCount: moods.length,
    moodAvg: avg(moods.map((l) => l.mood!)),
    moodDist,
    topTags: [...tagCount].map(([tag, n]) => ({ tag, n })).sort((a, b) => b.n - a.n).slice(0, 3),
    bestDay: best && { date: best.date, mood: best.mood!, text: best.happyThings?.find((h) => h.trim()) || best.journal?.slice(0, 80) },
    journalDays: logs.filter((l) => l.journal?.trim()).length,
    happyThings: logs.flatMap((l) => l.happyThings ?? []).filter((h) => h.trim()),
    sleepAvg: avg(sleeps),
    sleepNights: sleeps.length,
    waterAvg: avg(logs.map((l) => l.water ?? 0).filter((x) => x > 0)),
    stepsTotal: steps.reduce((a, b) => a + b, 0),
    stepsAvg: avg(steps),
    screenAvg: avg(logs.map((l) => l.screenTimeMin ?? 0).filter((x) => x > 0)),
    tasksDone: tasks.filter((t) => t.done).length,
    tasksOpen: tasks.filter((t) => !t.done && t.source !== 'softmode').length,
    habitRate: sched ? hit / sched : null,
    habitBest,
    gym: workouts,
    moneyOut: outSum,
    moneyIn: inc,
    topCats: [...cats].map(([cat, amount]) => ({ cat, amount })).sort((a, b) => b.amount - a.amount).slice(0, 3),
    studyMin: sessions.reduce((a, s) => a + s.minutes, 0),
    photos,
    mediaDone: media.filter((m) => m.status === 'done' && inDays(m.doneAt)).map((m) => m.title),
    wishesDone: wishes.filter((w) => w.fulfilled && w.fulfilledAt && inDays(toDay(w.fulfilledAt))).map((w) => w.text),
    insights: findInsights(insightLogs, insightTx),
  }
}

function toDay(ms: number) {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Tìm vài quy luật nhỏ. Chỉ nói khi đủ dữ liệu và chênh lệch rõ ràng. */
export function findInsights(logs: DayLog[], txs: { date: string; type: string; amount: number }[]): string[] {
  const out: string[] = []
  const moodOf = new Map(logs.filter((l) => l.mood).map((l) => [l.date, l.mood!]))
  const cmp = (a: number[], b: number[], min = 3) => {
    const x = avg(a)
    const y = avg(b)
    return a.length >= min && b.length >= min && x !== null && y !== null ? x - y : null
  }

  // Ngủ & mood (mood của ngày thức dậy)
  const good: number[] = []
  const bad: number[] = []
  for (const l of logs) {
    const s = sleepMinutes(l.sleepStart, l.sleepEnd)
    if (s === null || !l.mood) continue
    if (s >= 7 * 60) good.push(l.mood)
    else if (s < 6 * 60) bad.push(l.mood)
  }
  const dSleep = cmp(good, bad)
  if (dSleep !== null && dSleep >= 0.5)
    out.push(`Những ngày ngủ đủ 7 tiếng, mood trung bình cao hơn ${r1(dSleep)} điểm so với ngày ngủ dưới 6 tiếng 😴`)

  // Ngày trong tuần
  const byDow = new Map<number, number[]>()
  for (const [d, m] of moodOf) byDow.set(dowOf(d), [...(byDow.get(dowOf(d)) ?? []), m])
  const dows = [...byDow].filter(([, ms]) => ms.length >= 2).map(([d, ms]) => ({ d, a: avg(ms)! }))
  if (dows.length >= 4) {
    dows.sort((a, b) => b.a - a.a)
    const hi = dows[0]
    const lo = dows[dows.length - 1]
    if (hi.a - lo.a >= 0.7) out.push(`${DOW_NAME[hi.d]} thường là ngày vui nhất, còn ${DOW_NAME[lo.d]} hay hơi trầm hơn 🗓️`)
  }

  // Bước chân & mood
  const active: number[] = []
  const still: number[] = []
  for (const l of logs) {
    if (!l.mood || !l.steps) continue
    if (l.steps >= 6000) active.push(l.mood)
    else if (l.steps < 3000) still.push(l.mood)
  }
  const dSteps = cmp(active, still)
  if (dSteps !== null && dSteps >= 0.5) out.push(`Ngày đi trên 6.000 bước, mood thường tươi hơn ${r1(dSteps)} điểm 👟`)

  // Chi tiêu & mood
  const spent = new Map<string, number>()
  txs.filter((t) => t.type === 'out').forEach((t) => spent.set(t.date, (spent.get(t.date) ?? 0) + t.amount))
  const low: number[] = []
  const high: number[] = []
  for (const [d, m] of moodOf) {
    const s = spent.get(d) ?? 0
    if (m <= 2) low.push(s)
    else if (m >= 4) high.push(s)
  }
  const lowA = avg(low)
  const highA = avg(high)
  if (low.length >= 3 && high.length >= 3 && lowA && highA && lowA > highA * 1.4)
    out.push(`Ngày buồn thường tiêu nhiều hơn (trung bình ${fmtMoney(Math.round(lowA))} so với ${fmtMoney(Math.round(highA))} ngày vui) 💸`)

  // Chủ đề hay đi kèm mood thấp
  const tagLow = new Map<string, number[]>()
  for (const l of logs) if (l.mood) l.moodTags?.forEach((t) => tagLow.set(t, [...(tagLow.get(t) ?? []), l.mood!]))
  const all = avg([...moodOf.values()])
  const worst = [...tagLow].filter(([, ms]) => ms.length >= 3).map(([t, ms]) => ({ t, a: avg(ms)! })).sort((a, b) => a.a - b.a)[0]
  if (worst && all !== null && all - worst.a >= 0.6) out.push(`Mấy hôm có chuyện "${worst.t}" thì mood hay xuống hơn bình thường 🫂`)

  // Nước
  const wet: number[] = []
  const dry: number[] = []
  for (const l of logs) {
    if (!l.mood || l.water === undefined) continue
    if (l.water >= 6) wet.push(l.mood)
    else if (l.water <= 3) dry.push(l.mood)
  }
  const dWater = cmp(wet, dry)
  if (dWater !== null && dWater >= 0.5) out.push(`Uống từ 6 ly nước trở lên thì mood cũng nhỉnh hơn ${r1(dWater)} điểm 💧`)

  return out
}

/** Viết báo cáo thành chữ để đưa cho AI đọc. Chỉ đưa những phần được phép. */
export function reportText(r: Report, share: { mood: boolean; journal: boolean; health: boolean; tasks: boolean; money: boolean; study: boolean }) {
  const L: string[] = [`Khoảng thời gian: ${r.from} → ${r.to} (${r.days} ngày)`]
  if (share.mood) {
    L.push(
      r.moodCount
        ? `Mood: ghi ${r.moodCount} ngày, trung bình ${r1(r.moodAvg!)} /5. Phân bố: ${[5, 4, 3, 2, 1].map((m) => `${moodInfo(m)!.label} ${r.moodDist[m]}`).join(', ')}.`
        : 'Mood: chưa ghi ngày nào.',
    )
    if (r.topTags.length) L.push(`Chủ đề hay nhắc: ${r.topTags.map((t) => `${t.tag} (${t.n})`).join(', ')}`)
    if (r.happyThings.length) L.push(`Điều vui đã ghi: ${r.happyThings.slice(0, 12).join('; ')}`)
  }
  if (share.journal) L.push(`Số ngày viết nhật ký: ${r.journalDays}`)
  if (share.health) {
    if (r.sleepAvg) L.push(`Ngủ trung bình ${fmtDuration(Math.round(r.sleepAvg))} (${r.sleepNights} đêm có ghi)`)
    if (r.waterAvg) L.push(`Nước trung bình ${r1(r.waterAvg)} ly/ngày`)
    if (r.stepsTotal) L.push(`Bước chân: tổng ${r.stepsTotal.toLocaleString('vi')}, trung bình ${Math.round(r.stepsAvg!).toLocaleString('vi')}/ngày`)
    if (r.screenAvg) L.push(`Screen time trung bình ${fmtDuration(Math.round(r.screenAvg))}/ngày`)
    L.push(`Buổi tập gym: ${r.gym}`)
  }
  if (share.tasks) {
    L.push(`Việc đã xong: ${r.tasksDone}, việc còn mở: ${r.tasksOpen}`)
    if (r.habitRate !== null) L.push(`Thói quen: hoàn thành ${Math.round(r.habitRate * 100)}% số lần có lịch`)
    if (r.habitBest) L.push(`Thói quen giữ tốt nhất: ${r.habitBest.name} (${Math.round(r.habitBest.rate * 100)}%)`)
  }
  if (share.money && (r.moneyOut || r.moneyIn)) {
    L.push(`Tiền: chi ${fmtMoney(r.moneyOut)}, thu ${fmtMoney(r.moneyIn)}`)
    if (r.topCats.length) L.push(`Chi nhiều nhất: ${r.topCats.map((c) => `${c.cat} ${fmtMoney(c.amount)}`).join(', ')}`)
  }
  if (share.study && r.studyMin) L.push(`Học tập trung (Pomodoro): ${fmtDuration(r.studyMin)}`)
  if (r.mediaDone.length) L.push(`Sách/phim xong: ${r.mediaDone.join(', ')}`)
  if (r.wishesDone.length) L.push(`Điều ước thành thật: ${r.wishesDone.join(', ')}`)
  const ins = share.mood ? r.insights.filter((i) => share.money || !i.includes('💸')) : []
  if (ins.length) L.push(`Quy luật app tự tìm thấy:\n- ${ins.join('\n- ')}`)
  return L.join('\n')
}
