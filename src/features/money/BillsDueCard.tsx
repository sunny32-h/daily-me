import { Link } from 'react-router-dom'
import { dueDate, useBillsDueSoon } from '../../db/money'
import { fmtMoney } from '../../lib/money'
import { todayKey } from '../../lib/date'
import { useVoice } from '../../lib/useVoice'

/** Thẻ trên màn Hôm nay: khoản cố định sắp tới hạn (trước 3 ngày). */
export default function BillsDueCard() {
  const bills = useBillsDueSoon(3)
  const v = useVoice()
  if (!bills?.length) return null
  const today = todayKey()
  return (
    <Link to="/tien?tab=co-dinh" className="card bounce mt-4 flex items-center gap-3 p-4">
      <span className="text-3xl">🧾</span>
      <span className="flex-1 text-[15px]">
        <span className="block font-extrabold">{v.P} ơi, sắp tới hạn trả nè</span>
        {bills.map((b) => {
          const d = dueDate(b)
          return (
            <span key={b.id} className="block text-sm text-ink-soft">
              {b.name} · {fmtMoney(b.amount)} · {d === today ? 'hôm nay' : d < today ? `ngày ${b.dayOfMonth} (chưa đánh dấu)` : `ngày ${b.dayOfMonth}`}
            </span>
          )
        })}
      </span>
      <span className="text-ink-soft">›</span>
    </Link>
  )
}
