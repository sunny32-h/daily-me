/**
 * Trang chủ theo tâm trạng: Bông đọc 14 ngày gần đây (mood, năng lượng, ngủ, nhật ký, lịch…)
 * rồi chọn 3–4 việc hợp nhất để đưa lên đầu màn Hôm nay, và xếp lại các thẻ bên dưới.
 * Bông nghĩ lại khi mình check-in mood/năng lượng/giấc ngủ mới, hoặc khi sang buổi khác trong ngày.
 */
import { useEffect, useSyncExternalStore } from 'react'
import { db, type DayLog } from '../../db/db'
import { loadSettings, type Settings } from '../../db/settings'
import { ask, inCooldown, parseJson } from '../../lib/ai'
import { shiftKey, sleepMinutes, todayKey } from '../../lib/date'
import { bongMood, moodSnap, setAutoMood, toMood, useBongMood, type BongMood } from '../../lib/bongMood'
import { brain, persona } from '../bong/context'
import { daysTo, holidayOn } from '../holiday/holidays'
import { GAMES } from '../games/catalog'

/** Những chỗ trong app Bông có thể gợi ý */
export interface Target {
  id: string
  emoji: string
  label: string
  to: string
}
export function targets(date = todayKey()): Target[] {
  return [
    ...GAMES.map((g) => ({ id: `game:${g.id}`, emoji: g.emoji, label: `Chơi ${g.name}`, to: `/tro-choi/${g.id}` })),
    { id: 'gym', emoji: '🏋️', label: 'Đi tập gym', to: '/gym' },
    { id: 'selfcare', emoji: '🛁', label: 'Chăm mình (self-care)', to: '/self-care' },
    { id: 'news', emoji: '📰', label: 'Đọc tin tức', to: '/tin-tuc' },
    { id: 'picks', emoji: '🍿', label: 'Xem phim / đọc sách', to: '/goi-y' },
    { id: 'journal', emoji: '📔', label: 'Viết nhật ký', to: `/nhat-ky/${date}` },
    { id: 'study', emoji: '📚', label: 'Học bài (Pomodoro)', to: '/sap-xep?tab=hoc-tap' },
    { id: 'tasks', emoji: '✅', label: 'Làm việc trong danh sách', to: '/sap-xep?tab=viec' },
    { id: 'habits', emoji: '🌱', label: 'Giữ thói quen', to: '/sap-xep?tab=thoi-quen' },
    { id: 'money', emoji: '💰', label: 'Xem lại chi tiêu', to: '/tien' },
    { id: 'people', emoji: '💌', label: 'Nhắn hỏi thăm người thương', to: '/nguoi-quen' },
    { id: 'chat', emoji: '💬', label: 'Tâm sự với Bông', to: '/bong' },
    { id: 'memories', emoji: '🖼️', label: 'Ngắm lại kỷ niệm', to: '/ky-niem' },
    { id: 'goals', emoji: '🫙', label: 'Nhìn lại mục tiêu', to: '/muc-tieu' },
    { id: 'health', emoji: '🩺', label: 'Ghi sức khoẻ', to: '/suc-khoe' },
    { id: 'meals', emoji: '🍽️', label: 'Ghi bữa ăn', to: '/an-uong' },
    { id: 'media', emoji: '📖', label: 'Đọc tiếp sách đang dở', to: '/sach-phim' },
  ]
}

/** Các thẻ trên màn Hôm nay có thể xếp lại */
export const CARDS = ['letter', 'ask', 'news', 'people', 'summary', 'period', 'bills'] as const
export type CardId = (typeof CARDS)[number]
const CARD_DESC: Record<CardId, string> = {
  letter: 'thư gửi tương lai tới hạn mở',
  ask: 'Bông hỏi vài câu còn thiếu hôm nay',
  news: 'bản tin sáng + chứng khoán',
  people: 'sinh nhật / người quen sắp tới',
  summary: 'tổng kết tuần/tháng',
  period: 'kinh nguyệt dự đoán',
  bills: 'hoá đơn sắp tới hạn',
}

export interface Pick {
  id: string
  why: string
}
export interface HomePlan {
  /** 1 câu Bông nhận xét về hôm nay */
  note: string
  picks: Pick[]
  order: CardId[]
  /** true = Bông tự đoán (không có AI) */
  local?: boolean
  /** tính khí lúc soạn (đổi tính khí → soạn lại) */
  mood?: BongMood
  /** câu Bông nói trên thiệp lễ, theo tính khí */
  holiday?: string
  /** báo động (khi khó chịu / giận): việc phải làm ngay */
  alert?: Alert
}
export interface Alert {
  title: string
  orders: { text: string; id?: string }[]
}
interface Saved {
  date: string
  basis: string
  at: number
  plan: HomePlan
}

/* ---- lưu + báo giao diện ---- */
const KEY = 'dm-home-plan'
const subs = new Set<() => void>()
let snap: Saved | null = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null')
  } catch {
    return null
  }
})()
let busy = false
function save(v: Saved) {
  snap = v
  localStorage.setItem(KEY, JSON.stringify(v))
  subs.forEach((f) => f())
}
const setBusy = (b: boolean) => {
  busy = b
  subs.forEach((f) => f())
}
const sub = (cb: () => void) => {
  subs.add(cb)
  return () => subs.delete(cb)
}

/** buổi trong ngày */
const part = (h = new Date().getHours()) => (h < 11 ? 'sáng' : h < 14 ? 'trưa' : h < 18 ? 'chiều' : h < 22 ? 'tối' : 'khuya')
/** những gì thay đổi thì Bông nên nghĩ lại */
const basisOf = (log: DayLog | undefined, mood: BongMood = bongMood()) => [mood, part(), log?.mood ?? '', log?.energy ?? '', log?.sleepEnd ?? '', log?.isRestDay ? 'r' : '', log?.isSoftMode ? 's' : ''].join('|')

/* ---- Bông tự đoán khi không có AI ---- */
/** Báo động tự soạn: việc hôm nay chưa xong + việc sắp tới hạn + đi ngủ sớm. */
async function localAlert(mood: BongMood): Promise<Alert | undefined> {
  if (mood === 'hien') return undefined
  const today = todayKey()
  const tasks = (await db.tasks.where('date').between(shiftKey(today, -7), shiftKey(today, 2), true, true).toArray()).filter((t) => !t.done && t.source !== 'softmode')
  tasks.sort((a, b) => a.date.localeCompare(b.date))
  const orders: Alert['orders'] = tasks.slice(0, 3).map((t) => ({
    text: t.date < today ? `“${t.title}” trễ từ ${t.date.slice(8)}/${t.date.slice(5, 7)} rồi đó, làm liền!` : t.date === today ? `Xong “${t.title}” trong hôm nay` : `“${t.title}” tới hạn ${t.date.slice(8)}/${t.date.slice(5, 7)}, bắt đầu ngay`,
    id: 'tasks',
  }))
  const h = new Date().getHours()
  if (h >= 18 || h < 4) orders.push({ text: mood === 'gian' ? 'Tối nay đi ngủ TRƯỚC 0h. Không cãi!' : 'Tối nay ngủ trước 0h nha, đừng thức nữa', id: 'selfcare' })
  if (!orders.length) orders.push({ text: 'Uống đủ nước, ăn đàng hoàng, ngủ đúng giờ', id: 'health' })
  return { title: mood === 'gian' ? 'BÁO ĐỘNG ĐỎ: hôm nay chị PHẢI làm' : 'Cảnh báo: hôm nay lo mấy cái này đi', orders }
}

function localPlan(log: DayLog | undefined): HomePlan {
  const mood = bongMood()
  if (mood !== 'hien') {
    const g = mood === 'gian'
    return {
      mood,
      local: true,
      note: g ? 'Em nói bao nhiêu lần rồi?! Hôm nay chị làm theo em, không bàn cãi! 💢' : 'Thật à chị? Cứ sống kiểu này hoài sao được 😑',
      picks: [
        { id: 'tasks', why: g ? 'Làm việc đang để dồn NGAY, đừng để em nhắc nữa!' : 'Việc dồn kìa, làm đi chứ chị' },
        { id: 'study', why: g ? 'Mở bài ra học liền cho em!' : 'Một Pomodoro thôi cũng được, đừng né nữa' },
        { id: 'selfcare', why: g ? 'Tắm rửa, ăn uống đàng hoàng rồi ĐI NGỦ SỚM!' : 'Ăn uống, ngủ nghỉ cho tử tế giùm em' },
        { id: 'health', why: g ? 'Ghi giờ ngủ vô đây cho em kiểm tra!' : 'Ghi giờ ngủ thật đi, em coi' },
      ],
      order: ['ask'],
    }
  }
  const h = new Date().getHours()
  const low = (log?.mood ?? 3) <= 2 || (log?.energy ?? 3) <= 2
  const high = (log?.energy ?? 3) >= 4
  const picks: Pick[] = []
  if (low) {
    picks.push({ id: 'selfcare', why: 'Hôm nay hơi mệt, mình chăm mình trước nha' })
    picks.push({ id: 'game:candy', why: 'Một ván nhẹ nhàng cho đầu óc thư giãn' })
    picks.push({ id: 'chat', why: 'Có gì buồn cứ kể em nghe' })
  } else {
    if (high && h < 20) picks.push({ id: 'gym', why: 'Năng lượng đang tốt, vận động xíu cho khoẻ' })
    if (h < 11) picks.push({ id: 'news', why: 'Buổi sáng lướt tin cho biết chuyện' })
    if (!log?.isRestDay && h >= 8 && h < 21) picks.push({ id: 'study', why: 'Tranh thủ 1 Pomodoro cho việc học' })
    picks.push({ id: 'game:pairs', why: 'Khởi động não 2 phút' })
    if (h >= 20) picks.push({ id: 'journal', why: 'Cuối ngày rồi, ghi lại vài dòng nha' })
    if (log?.isRestDay) picks.push({ id: 'picks', why: 'Ngày nghỉ hợp xem một bộ phim nhẹ' })
  }
  return { mood, note: low ? 'Hôm nay mình đi chậm thôi nha ♡' : 'Em xếp sẵn vài thứ hợp với hôm nay nè ✨', picks: picks.slice(0, 4), order: h < 11 ? ['news', 'ask'] : ['ask'], local: true }
}

/* ---- Tính khí Bông ---- */
/** Buồn / chế độ nhẹ nhàng → Bông luôn hiền, không mắng lúc mình đang yếu lòng. */
function applyMood(mood: BongMood, why: string, log: DayLog | undefined) {
  if ((log?.mood && log.mood <= 2) || log?.isSoftMode) return setAutoMood('hien', 'chị đang buồn/mệt, em chăm chị trước')
  setAutoMood(mood, why)
}
const lateSleep = (t?: string) => !!t && t >= '03:00' && t < '12:00'
/** Không có AI: Bông tự đoán tính khí từ giờ ngủ mấy hôm gần đây + việc để dành. */
async function localMood(log: DayLog | undefined) {
  const today = todayKey()
  const logs = await db.dayLogs.where('date').between(shiftKey(today, -2), today, true, true).toArray()
  const late = logs.filter((l) => lateSleep(l.sleepStart) || (sleepMinutes(l.sleepStart, l.sleepEnd) ?? 999) < 300).length
  const pushed = (await db.tasks.where('done').equals(0).toArray()).filter((t) => t.postponeCount >= 3).length
  const lateNow = lateSleep(log?.sleepStart)
  if (late >= 3 || (late >= 2 && pushed >= 2)) return applyMood('gian', `${late} hôm liền thức khuya / ngủ quá ít${pushed ? `, ${pushed} việc để dành mãi` : ''}`, log)
  if (lateNow || late >= 1 || pushed >= 3) return applyMood('kho-chiu', lateNow ? `ngủ lúc ${log!.sleepStart}` : pushed >= 3 ? `${pushed} việc để dành hoài` : 'gần đây ngủ ít quá', log)
  applyMood('hien', '', log)
}

/* ---- Bông hỏi AI ---- */
async function aiPlan(s: Settings, log: DayLog | undefined): Promise<HomePlan> {
  const list = targets()
  const now = new Date()
  const ms = moodSnap()
  const moodRule =
    ms.mode !== 'auto'
      ? `TÍNH KHÍ CỦA BÔNG ĐANG BỊ KHOÁ: "${ms.mood}". Không tự đổi; "bong" trả về đúng "${ms.mood}" kèm lý do bằng dữ liệu thật.`
      : `Tính khí hiện tại của Bông: "${ms.mood}". Đánh giá lại (giữ nguyên nếu không có lý do rõ ràng để đổi).`
  const hd = holidayOn(now, s.birthday)
  const hol = hd ? { name: hd.name, n: Math.max(0, daysTo(hd, now)) } : null
  const sys = `${persona(s)}

Nhiệm vụ: sắp xếp TRANG CHỦ hôm nay cho người dùng. Dựa vào tâm trạng, năng lượng, giấc ngủ, nhật ký của hôm nay và mấy ngày trước, lịch học/việc, ngày nghỉ hay không, và giờ hiện tại (${now.getHours()}h, buổi ${part()} theo đồng hồ — nhưng hãy tính theo giờ thức dậy thật của người dùng: vừa dậy thì là đầu ngày của họ, ${['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'][now.getDay()]}).
Chọn 3–4 việc HỢP NHẤT lúc này từ danh sách id bên dưới, mỗi việc 1 lý do ngắn (dưới 14 chữ, giọng Bông, dịu dàng, cụ thể theo dữ liệu, không phán xét).
Gợi ý cân bằng: mệt/buồn → chăm mình, game nhẹ (candy, berry, pairs), tâm sự; năng lượng cao → gym, game phản xạ/rèn não; rảnh/ngày nghỉ → tin tức, phim sách; tối → nhật ký; có lịch học/deadline → học bài. Không gợi ý gym khi đang ốm, mệt hay ngủ ít. Không gợi ý ăn kiêng/giảm cân.
Viết thêm "note": 1 câu Bông nhận xét ngắn về hôm nay có nhắc tới xu hướng mấy ngày qua (dưới 25 chữ).
"order": xếp các thẻ trên trang chủ theo mức hợp lúc này (thẻ nào nên lên trước): ${CARDS.map((c) => `${c} (${CARD_DESC[c]})`).join(', ')}.
${moodRule}
"holiday": ${hol ? `câu Bông nói trên thiệp ${hol.name} (còn ${hol.n} ngày), ĐÚNG giọng tính khí: hiền thì chúc dễ thương; khó chịu/giận thì lấy dịp lễ ra doạ/răn theo dữ liệu thật (vd "Còn 16 ngày nữa là Noel, cứ đà này tới đó chị khỏi đi chơi luôn!"). Dưới 22 chữ.` : 'bỏ trống ""'}
"alert": nếu tính khí là khó chịu hoặc giận: {"title":"tiêu đề ngắn (giận: kiểu BÁO ĐỘNG ĐỎ)","orders":[{"text":"mệnh lệnh cụ thể phải làm hôm nay, dựa vào deadline/việc/giấc ngủ thật, dưới 16 chữ","id":"id trong danh sách nếu có"}]} 2–4 mệnh lệnh; hiền thì null.
"bong": tính khí của Bông lúc này. Cách đánh giá dựa trên cách người dùng sống mấy ngày qua và hôm nay:
- "hien": bình thường, đang cố gắng, hoặc đang buồn/mệt lả/ốm nặng/chế độ nhẹ nhàng (lúc này PHẢI hiền để chăm).
- "kho-chiu": có thói quen xấu đáng nhắc: thức khuya/thức tới sáng, ngủ quá ít, bỏ bữa, uống quá ít nước, việc để dành nhiều lần, deadline gần mà chưa đụng tới, cày điện thoại quá nhiều…
- "gian": lặp lại nhiều ngày liền dù đã nhắc (vd 3 đêm liền thức tới sáng), hoặc deadline sát nút (≤2 ngày) mà vẫn bỏ bê, hoặc nhiều vấn đề cùng lúc nghiêm trọng.
"why": lý do ngắn, cụ thể bằng số liệu (dưới 16 chữ, vd "thức tới 6h sáng 3 hôm liền, deadline thứ 7").
Viết TẤT CẢ chữ ("note", "why" của picks, "holiday", "alert") đúng giọng của tính khí đó: khó chịu thì cằn nhằn, vặn hỏi; giận thì mắng gay gắt, ra lệnh, có thể VIẾT HOA. Khi khó chịu/giận, picks là việc PHẢI làm (học, việc, ngủ, ăn…), không gợi ý chơi game hay xem phim.
Chỉ trả về JSON: {"bong":{"mood":"hien|kho-chiu|gian","why":"..."},"note":"...","picks":[{"id":"...","why":"..."}],"order":["..."],"holiday":"...","alert":null}

Danh sách id: ${list.map((t) => `${t.id} = ${t.label}`).join('; ')}

Hôm nay: ${log ? JSON.stringify({ mood: log.mood, energy: log.energy, ngủ: log.sleepStart && log.sleepEnd ? `${log.sleepStart}-${log.sleepEnd}` : undefined, nghỉ: log.isRestDay, nhẹNhàng: log.isSoftMode }) : 'chưa check-in'}

Dữ liệu người dùng (đọc hết, kể cả ghi chú nhanh và tin nhắn chat):
${await brain(s)}`
  const j = parseJson<HomePlan & { bong?: { mood?: string; why?: string } | string }>(await ask(sys, [{ role: 'user', text: 'Sắp xếp trang chủ hôm nay giúp mình nha' }], { json: true, temperature: 0.7 }))
  const bm = j?.bong && typeof j.bong === 'object' ? toMood(j.bong.mood) : toMood(j?.bong)
  if (bm) applyMood(bm, String((j?.bong as { why?: string })?.why ?? ''), log)
  else await localMood(log)
  const mood = bongMood()
  const a = j?.alert
  const alert: Alert | undefined =
    mood !== 'hien' && a && typeof a === 'object' && Array.isArray(a.orders)
      ? { title: String(a.title ?? '').slice(0, 60), orders: a.orders.filter((o) => o && typeof o.text === 'string').slice(0, 4).map((o) => ({ text: o.text.slice(0, 120), id: typeof o.id === 'string' ? o.id : undefined })) }
      : await localAlert(mood)
  const ids = new Set(list.map((t) => t.id))
  const picks = (j?.picks ?? []).filter((p) => p && ids.has(p.id) && typeof p.why === 'string').slice(0, 4)
  if (!picks.length) throw new Error('no picks')
  const order = (j?.order ?? []).filter((c): c is CardId => (CARDS as readonly string[]).includes(c))
  return { mood, note: String(j?.note ?? '').slice(0, 200), picks, order, holiday: typeof j?.holiday === 'string' ? j.holiday.slice(0, 160) : undefined, alert }
}

export async function planHome(log: DayLog | undefined, force = false) {
  if (busy) return
  const date = todayKey()
  const basis = basisOf(log)
  if (!force && snap?.date === date && snap.basis === basis) {
    if (!snap.plan.local) return
    // lần trước AI bận → đợi 3 phút rồi mới hỏi lại
    if (Date.now() - snap.at < 3 * 60_000) return
  }
  setBusy(true)
  try {
    const s = await loadSettings()
    let plan: HomePlan
    try {
      if (!navigator.onLine || inCooldown()) throw new Error('offline')
      plan = await aiPlan(s, log)
    } catch {
      // AI bận: giữ kế hoạch AI cũ của hôm nay nếu có, không thì Bông tự đoán
      if (snap?.date === date && !snap.plan.local && !force && (snap.plan.mood ?? 'hien') === bongMood()) {
        save({ ...snap, basis })
        return
      }
      await localMood(log)
      plan = { ...localPlan(log), alert: await localAlert(bongMood()) }
    }
    save({ date, basis, at: Date.now(), plan })
  } finally {
    setBusy(false)
  }
}

/** Kế hoạch trang chủ hôm nay (tự soạn lại khi cần). */
export function useHomePlan(log: DayLog | undefined, ready: boolean, enabled: boolean) {
  const s = useSyncExternalStore(sub, () => snap)
  const loading = useSyncExternalStore(sub, () => busy)
  const mood = useBongMood().mood
  const basis = basisOf(log, mood)
  useEffect(() => {
    if (!enabled) return
    // đợi 1.2s để mình check-in xong rồi Bông mới nghĩ (đỡ gọi AI nhiều lần)
    const id = setTimeout(() => {
      if (!ready) {
        if (!(s?.date === todayKey() && s.basis === basis)) {
          void localMood(log).then(async () => save({ date: todayKey(), basis: basisOf(log), at: Date.now(), plan: { ...localPlan(log), alert: await localAlert(bongMood()) } }))
        }
        return
      }
      void planHome(log)
    }, 1200)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basis, ready, enabled])
  const plan = s?.date === todayKey() ? s.plan : null
  return { plan, loading, refresh: () => planHome(log, true) }
}

/** Kế hoạch hôm nay (chỉ đọc, không tự soạn) — cho thiệp lễ, thẻ báo động. */
export function usePlanSnap(): HomePlan | null {
  const s = useSyncExternalStore(sub, () => snap)
  return s?.date === todayKey() ? s.plan : null
}
