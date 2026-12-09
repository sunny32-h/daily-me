import { useBongMood, type BongMood } from '../../lib/bongMood'
import Emo from '../../components/Emo'
import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { db } from '../../db/db'
import { isScheduled, toggleHabit } from '../../db/habits'
import { toggleTask } from '../../db/days'
import { useSettings } from '../../db/settings'
import { nagLine, nagMax } from '../../lib/bong'
import { shiftKey, todayKey } from '../../lib/date'
import { useVoice } from '../../lib/useVoice'
import Bong from '../../components/Bong'
import { toast } from '../../components/ui'

/**
 * Nhắc nhở tăng dần — chỉ chạy khi app đang mở (PWA trên iPhone không gửi thông báo nền được).
 * Mỗi việc/thói quen có giờ: tới giờ → nhắc lần 1; 30 phút sau còn chưa xong → lần 2; rồi lần 3.
 * Mức Hiền dừng ở lần 1, Vừa ở lần 2, Lầy đủ 3 lần.
 */
/** khoảng cách giữa các lần nhắc: hiền 30 phút, khó chịu 20, giận 15 */
const gapOf = (m: BongMood) => (m === 'gian' ? 15 : m === 'kho-chiu' ? 20 : 30) * 60 * 1000

interface NagState {
  attempt: number
  lastAt: number
}
type Store = Record<string, NagState>

interface Due {
  key: string
  kind: 'habit' | 'task'
  id: number
  what: string
  icon: string
}

const storeKey = (d: string) => `dm-nag-${d}`
function load(d: string): Store {
  try {
    return JSON.parse(localStorage.getItem(storeKey(d)) ?? '{}')
  } catch {
    return {}
  }
}
function save(d: string, s: Store) {
  localStorage.setItem(storeKey(d), JSON.stringify(s))
  // dọn dữ liệu của những ngày cũ
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i)
    if (k?.startsWith('dm-nag-') && k !== storeKey(d)) localStorage.removeItem(k)
  }
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
const nowHM = () => {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

async function findDue(date: string, mood: BongMood): Promise<Due[]> {
  const hm = nowHM()
  const [habits, checks, tasks, log] = await Promise.all([
    db.habits.toArray(),
    db.habitChecks.where('date').equals(date).toArray(),
    db.tasks.where('date').equals(date).toArray(),
    db.dayLogs.get(date),
  ])
  const done = new Set(checks.filter((c) => c.done).map((c) => c.habitId))
  const out: Due[] = []
  for (const h of habits) {
    if (h.archived || !h.reminderTime || h.reminderTime > hm || done.has(h.id!) || !isScheduled(h, date)) continue
    out.push({ key: `h${h.id}`, kind: 'habit', id: h.id!, what: lower(h.name), icon: h.icon })
  }
  // Ngày nghỉ / chế độ nhẹ nhàng thì không nhắc việc
  if (!log?.isRestDay && !log?.isSoftMode) {
    for (const t of tasks) {
      if (t.done || !t.time || t.time > hm) continue
      out.push({ key: `t${t.id}`, kind: 'task', id: t.id!, what: `làm “${t.title}”`, icon: '✅' })
    }
    // Khó chịu / giận: nhắc luôn deadline (việc trễ hạn + việc tới hạn trong 2 ngày) từ 10h sáng
    if (mood !== 'hien' && hm >= '10:00') {
      const soon = await db.tasks.where('date').between(shiftKey(date, -7), shiftKey(date, 2), true, true).toArray()
      for (const t of soon) {
        if (t.done || t.source === 'softmode' || (t.date === date && t.time)) continue
        const when = t.date < date ? `trễ từ ${t.date.slice(8)}/${t.date.slice(5, 7)}` : t.date === date ? 'hạn hôm nay' : `hạn ${t.date.slice(8)}/${t.date.slice(5, 7)}`
        out.push({ key: `d${t.id}`, kind: 'task', id: t.id!, what: `làm “${t.title}” (${when})`, icon: '⏰' })
      }
    }
  }
  return out
}

export default function Reminders() {
  const settings = useSettings()
  const v = useVoice()
  const [cur, setCur] = useState<{ due: Due; attempt: 1 | 2 | 3 } | null>(null)
  const level = useBongMood().mood
  const max = nagMax(level)

  const check = useCallback(async () => {
    if (document.visibilityState !== 'visible' || cur) return
    const date = todayKey()
    const store = load(date)
    const now = Date.now()
    for (const due of await findDue(date, level)) {
      const st = store[due.key]
      let attempt = 0
      if (!st) attempt = 1
      else if (st.attempt < max && now - st.lastAt >= gapOf(level)) attempt = st.attempt + 1
      if (attempt) {
        store[due.key] = { attempt, lastAt: now }
        save(date, store)
        setCur({ due, attempt: attempt as 1 | 2 | 3 })
        return
      }
    }
  }, [cur, max, level])

  useEffect(() => {
    const first = setTimeout(check, 2500)
    const id = setInterval(check, 30_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearTimeout(first)
      clearInterval(id)
      document.removeEventListener('visibilitychange', check)
    }
  }, [check])

  if (!cur || !settings) return null
  const { due, attempt } = cur
  const pose = attempt === 1 ? 'hello' : attempt === 2 ? 'thinking' : 'sad-hug'

  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-[max(10px,env(safe-area-inset-top))] z-[55] flex justify-center px-3">
      <div className={`pop-in card pointer-events-auto flex w-full max-w-[460px] items-center gap-3 p-3 ${attempt === 3 || level === 'gian' ? 'shake' : ''} ${level === 'gian' ? '!border-2 !border-[#E8414F]' : level === 'kho-chiu' ? '!border-2 !border-[#F0A06F]' : ''}`} role="alert">
        <Bong pose={pose} size={56} />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] leading-snug font-bold">
            <Emo e={due.icon} size={22} className="mr-1 align-[-5px]" />{nagLine(v, due.what, attempt, level)}
          </p>
          <div className="mt-2 flex gap-2">
            <button
              className="btn btn-primary !px-3 !py-1.5 text-sm"
              onClick={async () => {
                if (due.kind === 'habit') await toggleHabit(due.id, todayKey())
                else {
                  const t = await db.tasks.get(due.id)
                  if (t && !t.done) await toggleTask(t)
                }
                toast(level === 'gian' ? 'Vậy mới được chứ! Đừng để em nhắc nữa nha 😤' : level === 'kho-chiu' ? 'Ừ, vậy được rồi đó 😑' : `Giỏi quá ${v.p} ơi ✨`)
                setCur(null)
              }}
            >
              Xong rồi ✓
            </button>
            <button className="btn btn-soft !px-3 !py-1.5 text-sm" onClick={() => setCur(null)}>
              Lát nữa nha
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
