/**
 * Bông "sống theo chị": mỗi buổi Bông tự chọn một bộ đồ, và đổi tình trạng theo dữ liệu thật
 * (chưa ăn → đói, ngủ ít → mệt, uống ít → khát, tiêu lố → nghèo, tới kỳ → ốm, thức khuya → cú đêm…).
 * Ảnh nằm ở src/assets/bong/state-*.png và outfit-*.png.
 */
import { useEffect, useState, useSyncExternalStore } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { budgetFor } from '../db/money'
import { cycleStats } from '../db/period'
import { sleepMinutes, todayKey } from './date'
import { monthKey } from './money'
import { holidayNow } from '../features/holiday/holidays'

export type LookState = 'hungry' | 'full' | 'tired' | 'thirsty' | 'broke' | 'rich' | 'sick' | 'nightowl' | 'sleepy'
export type Outfit = 'pyjama' | 'sweater' | 'sport' | 'dress' | 'rain' | 'overall' | 'school' | 'chef' | 'hoodie'
export interface Look {
  /** tên ảnh trong assets/bong */
  pic: string
  kind: 'state' | 'outfit'
  /** câu ngắn cho Bông AI biết Bông đang thế nào và vì sao */
  why: string
}

const OUTFIT_NAME: Record<Outfit, string> = {
  pyjama: 'pyjama chấm bi',
  sweater: 'áo len và khăn',
  sport: 'đồ thể thao',
  dress: 'váy tiểu thư',
  rain: 'áo mưa vàng',
  overall: 'yếm jean',
  school: 'đồng phục học sinh',
  chef: 'tạp dề đầu bếp',
  hoodie: 'hoodie tai thỏ',
}
const DAY_POOL: Outfit[] = ['sweater', 'sport', 'dress', 'rain', 'overall', 'school', 'chef', 'hoodie']

/** Buổi trong ngày: mỗi buổi Bông thay một bộ. */
function partOf(h: number) {
  return h < 5 ? 'dem' : h < 11 ? 'sang' : h < 14 ? 'trua' : h < 18 ? 'chieu' : h < 22 ? 'toi' : 'dem'
}
function seeded(s: string) {
  let x = 2166136261
  for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619)
  return ((x >>> 0) % 10000) / 10000
}
const minOf = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + (m || 0)
}

export async function computeLook(now = new Date()): Promise<Look> {
  const today = todayKey()
  const h = now.getHours()
  const mins = h * 60 + now.getMinutes()
  const part = partOf(h)
  const roll = seeded(`${today}-${part}`)
  const [log, meals, periods, budget] = await Promise.all([
    db.dayLogs.get(today),
    db.meals.where('date').equals(today).toArray(),
    db.periods.toArray(),
    budgetFor(monthKey(now)),
  ])
  const st = (pic: LookState, why: string): Look => ({ pic: `state-${pic}`, kind: 'state', why })

  // 1. Thức khuya
  if (h < 5) return st('nightowl', 'Bông đang thức khuya cùng chị, mắt thâm quầng')
  // 2. Mới ngủ dậy (trong 45 phút)
  if (log?.sleepEnd) {
    const d = mins - minOf(log.sleepEnd)
    if (d >= 0 && d < 45) return st('sleepy', 'Bông cũng vừa ngủ dậy, còn ngái ngủ ôm gối')
  }
  // 3. Đang tới kỳ
  if (periods.length && cycleStats(periods).current) return st('sick', 'Chị đang tới kỳ nên Bông cũng quấn chăn ôm túi chườm')
  // 4. Vừa ăn xong (trong 45 phút)
  const lastMeal = Math.max(0, ...meals.map((m) => m.createdAt))
  if (lastMeal && Date.now() - lastMeal < 45 * 60_000) return st('full', 'Chị vừa ăn xong nên Bông cũng no căng bụng')
  // 5. Quá giờ ăn mà chưa ghi bữa
  const ate = (from: number, to: number) => meals.some((m) => minOf(m.time) >= from && minOf(m.time) <= to)
  if (mins >= 13 * 60 && mins < 17 * 60 && !ate(10 * 60 + 30, 16 * 60)) return st('hungry', 'Quá trưa rồi mà chị chưa ghi bữa trưa nên Bông đói meo, bụng réo')
  if (mins >= 20 * 60 && !ate(16 * 60 + 30, 24 * 60)) return st('hungry', 'Tối rồi mà chị chưa ghi bữa tối nên Bông đói meo, bụng réo')
  // 6. Mệt: ngủ ít hoặc năng lượng thấp (sáng → chiều)
  const sleep = sleepMinutes(log?.sleepStart, log?.sleepEnd)
  if (h < 18 && ((sleep !== null && sleep < 6 * 60) || (log?.energy && log.energy <= 2)))
    return st('tired', sleep !== null && sleep < 6 * 60 ? `Chị ngủ có ${Math.floor(sleep / 60)} tiếng nên Bông cũng mệt, ngáp ngắn ngáp dài` : 'Chị đang ít năng lượng nên Bông cũng mệt rũ tai')
  // 7. Khát
  if (h >= 15 && h < 22 && (log?.water ?? 0) < 3) return st('thirsty', `${h < 18 ? 'Chiều' : 'Tối'} rồi mà chị mới uống ${log?.water ?? 0} ly nước nên Bông khát khô cổ`)
  // 8. Tiền (không phải buổi nào cũng nhắc)
  if (budget && roll < 0.5) {
    const month = monthKey(now)
    const out = (await db.transactions.where('date').between(`${month}-01`, `${month}-31`, true, true).toArray())
      .filter((t) => t.type === 'out')
      .reduce((a, t) => a + t.amount, 0)
    const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
    if (out > budget) return st('broke', 'Tháng này chị tiêu lố ngân sách rồi nên Bông nghèo rớt mồng tơi, mặc áo vá')
    if (now.getDate() >= 10 && out < budget * (now.getDate() / dim) * 0.7) return st('rich', 'Tháng này chị tiêu tiết kiệm nên Bông giàu sụ, đeo kính râm ôm túi tiền')
  }

  // Không có gì đặc biệt → đồ theo buổi
  if (part === 'dem') return { pic: 'outfit-pyjama', kind: 'outfit', why: `Bông đang mặc ${OUTFIT_NAME.pyjama} chuẩn bị đi ngủ` }
  const pool: string[] = [...DAY_POOL]
  const hol = holidayNow()
  if (hol?.wear) pool.push(`holiday-${hol.wear}`, `holiday-${hol.wear}`) // dịp lễ thì hay mặc đồ lễ hơn
  const pick = pool[Math.floor(roll * pool.length)]
  const name = pick.startsWith('holiday-') ? `đồ ${hol?.name ?? 'lễ'}` : OUTFIT_NAME[pick as Outfit]
  return { pic: pick.startsWith('holiday-') ? pick : `outfit-${pick}`, kind: 'outfit', why: `Buổi này Bông mặc ${name}` }
}

let last: Look | null = null
const subs = new Set<() => void>()
/** Tình trạng gần nhất (cho Bông AI đọc và cho mọi bé Bông trên màn hình). */
export const lookNow = () => last
export const useLookNow = () =>
  useSyncExternalStore(
    (cb) => {
      subs.add(cb)
      return () => subs.delete(cb)
    },
    () => last,
  )

/** Gắn 1 lần trong App: tự tính lại khi dữ liệu đổi và mỗi 5 phút (qua buổi mới, quá giờ ăn…). */
export function BongLookSync() {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 5 * 60_000)
    return () => clearInterval(id)
  }, [])
  const look = useLiveQuery(() => computeLook(), [tick])
  useEffect(() => {
    if (look && (look.pic !== last?.pic || look.why !== last?.why)) {
      last = look
      subs.forEach((f) => f())
    }
  }, [look])
  return null
}
