import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import { cycleStats, type CycleStats } from '../../db/period'
import { useVoice } from '../../lib/useVoice'

export function usePeriodStats(): CycleStats | undefined {
  return useLiveQuery(async () => cycleStats(await db.periods.toArray()), [])
}

/** Thẻ nhỏ trên màn Hôm nay: nhắc trước 3 ngày & khi đang trong kỳ. */
export default function PeriodTodayCard() {
  const st = usePeriodStats()
  const v = useVoice()
  if (!st?.last) return null
  let text: string | null = null
  if (st.current) text = `Đang trong kỳ nè ${v.p}, nhớ nghỉ ngơi và uống đồ ấm nha 🫂`
  else if (st.daysToNext !== undefined && st.daysToNext <= 3 && st.daysToNext >= -5)
    text = st.daysToNext <= 0 ? `Kỳ có thể tới trong mấy ngày này (dự đoán). Mang theo đồ nha 🌸` : `Còn khoảng ${st.daysToNext} ngày nữa tới kỳ (dự đoán) 🌸`
  if (!text) return null
  return (
    <Link to="/kinh-nguyet" className="card bounce mt-4 flex items-center gap-3 p-4">
      <span className="text-3xl">🌸</span>
      <span className="flex-1 text-[15px] font-semibold">{text}</span>
      <span className="text-ink-soft">›</span>
    </Link>
  )
}
