import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import { useVoice } from '../../lib/useVoice'

/** Chủ nhật: nhắc xem tổng kết tuần. 1–3 đầu tháng: nhắc tổng kết + reset tháng trước. */
export function SummaryTodayCard() {
  const v = useVoice()
  const now = new Date()
  const day = now.getDate()
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const prevKey = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`
  const resetDone = useLiveQuery(async () => !!(await db.monthlyResets.get(prevKey)), [prevKey])

  if (day <= 3 && resetDone === false)
    return (
      <Link to="/tong-ket?loai=thang&truoc=1" className="card bounce mt-4 flex items-center gap-3 p-4">
        <span className="text-3xl">🌙</span>
        <span className="flex-1">
          <span className="block font-extrabold">Tháng mới rồi nè {v.you}!</span>
          <span className="text-sm text-ink-soft">Xem lại tháng {prev.getMonth() + 1} rồi reset nhẹ nhàng với em nha</span>
        </span>
        <span className="text-ink-soft">›</span>
      </Link>
    )
  if (now.getDay() === 0)
    return (
      <Link to="/tong-ket?loai=tuan" className="card bounce mt-4 flex items-center gap-3 p-4">
        <span className="text-3xl">🎞️</span>
        <span className="flex-1">
          <span className="block font-extrabold">Tổng kết tuần nè</span>
          <span className="text-sm text-ink-soft">Coi tuần này {v.p} đã làm được những gì nha ✨</span>
        </span>
        <span className="text-ink-soft">›</span>
      </Link>
    )
  return null
}
