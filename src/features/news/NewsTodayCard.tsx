import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useHasKey, inCooldown } from '../../lib/ai'
import { todayKey } from '../../lib/date'
import { fetchNews, fetchStocks, newsFresh, useNews, useStocks } from './news'

const dayOf = (ms: number) => new Date(ms).toLocaleDateString('sv-SE')

/** Thẻ "Bản tin sáng" ở màn Hôm nay. Mỗi ngày tự soạn 1 lần khi mở app (sau 5 giờ sáng). */
export default function NewsTodayCard() {
  const ready = useHasKey()
  const news = useNews()
  const stocks = useStocks()

  useEffect(() => {
    if (!ready || !navigator.onLine || inCooldown() || new Date().getHours() < 5) return
    if (!newsFresh()) fetchNews().catch(() => {})
    if (!stocks || dayOf(stocks.at) !== todayKey()) fetchStocks().catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])

  if (!ready) return null
  const vn = stocks?.indexes.find((i) => /vn-?index/i.test(i.name))
  const heads = news?.sections.flatMap((s) => s.items.slice(0, 1).map((i) => i.title)).slice(0, 3) ?? []
  return (
    <Link to="/tin-tuc" className="card bounce mt-4 block p-4">
      <div className="flex items-center gap-2">
        <span className="text-2xl">☀️</span>
        <span className="flex-1 font-extrabold">Bản tin sáng</span>
        {vn?.value != null && (
          <span className={`text-sm font-extrabold ${(vn.pct ?? 0) >= 0 ? 'text-[#3f9a77]' : 'text-[#d9824f]'}`}>
            VN-Index {vn.value.toLocaleString('vi', { maximumFractionDigits: 1 })} {(vn.pct ?? 0) >= 0 ? '▲' : '▼'}
            {Math.abs(vn.pct ?? 0).toLocaleString('vi', { maximumFractionDigits: 2 })}%
          </span>
        )}
        <span className="text-ink-soft">›</span>
      </div>
      {heads.length ? (
        <ul className="mt-2 grid list-disc gap-1 pl-5 text-[14px] leading-snug">
          {heads.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-ink-soft">Bông đang đọc báo sáng nay cho mình nè…</p>
      )}
    </Link>
  )
}
