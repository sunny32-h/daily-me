import { useEffect, useState } from 'react'
import { db } from '../../db/db'
import { fmtDuration, todayKey } from '../../lib/date'
import Bong from '../../components/Bong'
import { toast } from '../../components/ui'
import { useVoice } from '../../lib/useVoice'
import { useStudyTotal } from './StudyTab'

/**
 * Pomodoro 25/5. Trạng thái lưu trong localStorage (endAt) nên rời trang hay khoá máy
 * quay lại vẫn đúng giờ. Xong mỗi phiên học → cộng 25 phút vào tổng giờ học.
 */
const FOCUS = 25 * 60
const BREAK = 5 * 60
const KEY = 'dm-pomodoro'

interface State {
  phase: 'focus' | 'break'
  running: boolean
  endAt: number // ms, khi running
  left: number // giây, khi đang dừng
}

const initial: State = { phase: 'focus', running: false, endAt: 0, left: FOCUS }

export function load(): State {
  try {
    return { ...initial, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return initial
  }
}

export default function Pomodoro() {
  const [st, setSt] = useState<State>(load)
  const [now, setNow] = useState(Date.now())
  const totals = useStudyTotal()
  const v = useVoice()

  const save = (s: State) => {
    localStorage.setItem(KEY, JSON.stringify(s))
    setSt(s)
  }

  useEffect(() => {
    if (!st.running) return
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [st.running])

  const left = st.running ? Math.max(0, Math.round((st.endAt - now) / 1000)) : st.left

  // Hết giờ → chuyển phiên
  useEffect(() => {
    if (!st.running || left > 0) return
    // tránh cộng 2 lần nếu effect chạy lại
    const fresh = load()
    if (!fresh.running || fresh.endAt !== st.endAt) return
    if (st.phase === 'focus') {
      db.studySessions.add({ date: todayKey(), minutes: 25 })
      // Mở lại app lâu sau khi hết giờ: vẫn cộng giờ học, nhưng không tự chạy giờ nghỉ nữa
      if (Date.now() - st.endAt > BREAK * 1000) {
        toast(`Em cộng 25 phút học vào tổng cho ${v.p} rồi nha 🍅`)
        save({ ...initial })
      } else {
        toast(`Xong 25 phút rồi! Nghỉ 5 phút nha ${v.p} 🍅✨`)
        save({ phase: 'break', running: true, endAt: Date.now() + BREAK * 1000, left: BREAK })
      }
    } else {
      toast(`Hết giờ nghỉ rồi, mình học tiếp hông ${v.p}? 📚`)
      save({ ...initial })
    }
    navigator.vibrate?.(300)
  }, [left, st]) // eslint-disable-line react-hooks/exhaustive-deps

  const total = st.phase === 'focus' ? FOCUS : BREAK
  const pct = 1 - left / total
  const mm = String(Math.floor(left / 60)).padStart(2, '0')
  const ss = String(left % 60).padStart(2, '0')
  const r = 100
  const c = 2 * Math.PI * r

  return (
    <div className="grid gap-4">
      <div className="card flex flex-col items-center p-5">
        <p className="mb-2 font-extrabold">{st.phase === 'focus' ? '📚 Giờ học' : '☕ Giờ nghỉ'}</p>
        <div className="relative h-60 w-60">
          <svg viewBox="0 0 240 240" className="h-full w-full -rotate-90">
            <circle cx={120} cy={120} r={r} fill="none" stroke="var(--pink-soft)" strokeWidth={14} />
            <circle
              cx={120}
              cy={120}
              r={r}
              fill="none"
              stroke={st.phase === 'focus' ? 'var(--pink)' : 'var(--ok)'}
              strokeWidth={14}
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={c * (1 - pct)}
              style={{ transition: 'stroke-dashoffset .5s linear' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <Bong pose={st.phase === 'focus' ? 'study' : 'drink-water'} size={88} className={st.running ? 'bob' : ''} />
            <span className="text-4xl font-extrabold tabular-nums">
              {mm}:{ss}
            </span>
          </div>
        </div>
        <p className="mt-2 text-center text-sm text-ink-soft">
          {st.running
            ? st.phase === 'focus'
              ? `Em ngồi học cùng ${v.p} nè, cất điện thoại đi nha 🤫`
              : 'Đứng dậy vươn vai, uống ngụm nước nè'
            : `Sẵn sàng thì bấm bắt đầu nha ${v.p}`}
        </p>
        <div className="mt-4 flex w-full gap-3">
          {st.running ? (
            <button className="btn btn-soft flex-1" onClick={() => save({ ...st, running: false, left })}>
              ⏸ Tạm dừng
            </button>
          ) : (
            <button className="btn btn-primary flex-1" onClick={() => save({ ...st, running: true, endAt: Date.now() + left * 1000 })}>
              ▶ {left < total ? 'Tiếp tục' : 'Bắt đầu'}
            </button>
          )}
          {(st.running || left < total || st.phase === 'break') && (
            <button className="btn btn-ghost" onClick={() => save({ ...initial })}>
              Làm lại
            </button>
          )}
        </div>
      </div>
      {totals && (
        <div className="grid grid-cols-3 gap-2 text-center">
          {(
            [
              ['Hôm nay', totals.today],
              ['7 ngày', totals.week],
              ['Tổng cộng', totals.total],
            ] as [string, number][]
          ).map(([l, n]) => (
            <div key={l} className="card px-2 py-3">
              <p className="text-[11px] font-bold text-ink-soft">{l}</p>
              <p className="text-[15px] font-extrabold">{n ? fmtDuration(n) : '0'}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
