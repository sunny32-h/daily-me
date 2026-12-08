import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import Bong from '../../components/Bong'
import { useHasKey } from '../../lib/ai'
import { useVoice } from '../../lib/useVoice'
import { findGaps } from './ask'

/** Thẻ nhỏ trên Hôm nay: Bông có vài câu muốn hỏi (khi hôm nay còn thiếu thông tin). */
export default function AskTodayCard() {
  const ready = useHasKey()
  const v = useVoice()
  const tick = useLiveQuery(async () => `${await db.dayLogs.count()}|${await db.transactions.count()}|${await db.habitChecks.count()}`, [])
  const [n, setN] = useState(0)
  useEffect(() => {
    findGaps().then((g) => setN(g.length))
  }, [tick])
  if (!ready || n === 0) return null
  return (
    <Link to="/bong-hoi" className="card mt-4 flex items-center gap-3 p-3">
      <Bong pose="hello" size={48} />
      <div className="min-w-0 flex-1">
        <p className="font-extrabold">Bông có {Math.min(n, 5)} câu muốn hỏi {v.p} nè</p>
        <p className="text-[13px] text-ink-soft">Trả lời 1 chỗ, em tự ghi vào từng mục</p>
      </div>
      <span className="text-ink-soft">›</span>
    </Link>
  )
}
