/**
 * Trang chủ theo tâm trạng: Bông đọc 14 ngày gần đây (mood, năng lượng, ngủ, nhật ký, lịch…)
 * rồi chọn 3–4 việc hợp nhất để đưa lên đầu màn Hôm nay, và xếp lại các thẻ bên dưới.
 * Bông nghĩ lại khi mình check-in mood/năng lượng/giấc ngủ mới, hoặc khi sang buổi khác trong ngày.
 */
import { useEffect, useSyncExternalStore } from 'react'
import type { DayLog } from '../../db/db'
import { loadSettings, type Settings } from '../../db/settings'
import { ask, inCooldown, parseJson } from '../../lib/ai'
import { todayKey } from '../../lib/date'
import { brain, persona } from '../bong/context'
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
const basisOf = (log: DayLog | undefined) => [part(), log?.mood ?? '', log?.energy ?? '', log?.sleepEnd ?? '', log?.isRestDay ? 'r' : '', log?.isSoftMode ? 's' : ''].join('|')

/* ---- Bông tự đoán khi không có AI ---- */
function localPlan(log: DayLog | undefined): HomePlan {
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
  return { note: low ? 'Hôm nay mình đi chậm thôi nha ♡' : 'Em xếp sẵn vài thứ hợp với hôm nay nè ✨', picks: picks.slice(0, 4), order: h < 11 ? ['news', 'ask'] : ['ask'], local: true }
}

/* ---- Bông hỏi AI ---- */
async function aiPlan(s: Settings, log: DayLog | undefined): Promise<HomePlan> {
  const list = targets()
  const now = new Date()
  const sys = `${persona(s)}

Nhiệm vụ: sắp xếp TRANG CHỦ hôm nay cho người dùng. Dựa vào tâm trạng, năng lượng, giấc ngủ, nhật ký của hôm nay và mấy ngày trước, lịch học/việc, ngày nghỉ hay không, và giờ hiện tại (${now.getHours()}h, buổi ${part()} theo đồng hồ — nhưng hãy tính theo giờ thức dậy thật của người dùng: vừa dậy thì là đầu ngày của họ, ${['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'][now.getDay()]}).
Chọn 3–4 việc HỢP NHẤT lúc này từ danh sách id bên dưới, mỗi việc 1 lý do ngắn (dưới 14 chữ, giọng Bông, dịu dàng, cụ thể theo dữ liệu, không phán xét).
Gợi ý cân bằng: mệt/buồn → chăm mình, game nhẹ (candy, berry, pairs), tâm sự; năng lượng cao → gym, game phản xạ/rèn não; rảnh/ngày nghỉ → tin tức, phim sách; tối → nhật ký; có lịch học/deadline → học bài. Không gợi ý gym khi đang ốm, mệt hay ngủ ít. Không gợi ý ăn kiêng/giảm cân.
Viết thêm "note": 1 câu Bông nhận xét ngắn về hôm nay có nhắc tới xu hướng mấy ngày qua (dưới 25 chữ).
"order": xếp các thẻ trên trang chủ theo mức hợp lúc này (thẻ nào nên lên trước): ${CARDS.map((c) => `${c} (${CARD_DESC[c]})`).join(', ')}.
Chỉ trả về JSON: {"note":"...","picks":[{"id":"...","why":"..."}],"order":["..."]}

Danh sách id: ${list.map((t) => `${t.id} = ${t.label}`).join('; ')}

Hôm nay: ${log ? JSON.stringify({ mood: log.mood, energy: log.energy, ngủ: log.sleepStart && log.sleepEnd ? `${log.sleepStart}-${log.sleepEnd}` : undefined, nghỉ: log.isRestDay, nhẹNhàng: log.isSoftMode }) : 'chưa check-in'}

Dữ liệu người dùng (đọc hết, kể cả ghi chú nhanh và tin nhắn chat):
${await brain(s)}`
  const j = parseJson<HomePlan>(await ask(sys, [{ role: 'user', text: 'Sắp xếp trang chủ hôm nay giúp mình nha' }], { json: true, temperature: 0.7 }))
  const ids = new Set(list.map((t) => t.id))
  const picks = (j?.picks ?? []).filter((p) => p && ids.has(p.id) && typeof p.why === 'string').slice(0, 4)
  if (!picks.length) throw new Error('no picks')
  const order = (j?.order ?? []).filter((c): c is CardId => (CARDS as readonly string[]).includes(c))
  return { note: String(j?.note ?? '').slice(0, 160), picks, order }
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
      if (snap?.date === date && !snap.plan.local && !force) {
        save({ ...snap, basis })
        return
      }
      plan = localPlan(log)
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
  const basis = basisOf(log)
  useEffect(() => {
    if (!enabled) return
    // đợi 1.2s để mình check-in xong rồi Bông mới nghĩ (đỡ gọi AI nhiều lần)
    const id = setTimeout(() => {
      if (!ready) {
        if (!(s?.date === todayKey() && s.basis === basis)) save({ date: todayKey(), basis, at: Date.now(), plan: localPlan(log) })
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
