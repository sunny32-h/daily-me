import { Link } from 'react-router-dom'
import { fmtDuration } from '../../lib/date'
import Bong from '../../components/Bong'
import { useStudyTotal } from './StudyTab'
import { leftOf, useTimer } from './studyTimer'

/** Thẻ 🍅 trong tab Học tập: dẫn vào phòng "Học cùng Bông" + tổng giờ học. */
export default function Pomodoro() {
  const t = useTimer()
  const totals = useStudyTotal()
  const l = leftOf(t)
  return (
    <div className="grid gap-4">
      <Link to="/hoc-cung-bong" className="card bounce study-day flex items-center gap-3 p-4 text-[#5b4a5e]">
        <Bong pose="study" size={84} className="study-write" />
        <div className="flex-1">
          <p className="text-[17px] font-extrabold">Học cùng Bông 📚</p>
          <p className="text-[13px] opacity-75">
            {t.running || l < t.focusMin * 60
              ? `${t.phase === 'focus' ? 'Đang học' : 'Đang nghỉ'} · còn ${Math.ceil(l / 60)} phút`
              : 'Đếm ngược, nhạc không lời, Bông ngồi học cùng chị'}
          </p>
        </div>
        <span className="text-xl">›</span>
      </Link>
      {totals && (
        <div className="grid grid-cols-3 gap-2 text-center">
          {(
            [
              ['Hôm nay', totals.today],
              ['7 ngày', totals.week],
              ['Tổng cộng', totals.total],
            ] as [string, number][]
          ).map(([lb, n]) => (
            <div key={lb} className="card px-2 py-3">
              <p className="text-[11px] font-bold text-ink-soft">{lb}</p>
              <p className="text-[15px] font-extrabold">{n ? fmtDuration(n) : '0'}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
