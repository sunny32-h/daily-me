/** Thẻ "Hôm nay hợp với…" trên đầu màn Hôm nay: Bông chọn theo tâm trạng mấy ngày qua. */
import { Link } from 'react-router-dom'
import Bong from '../../components/Bong'
import type { HomePlan, Target } from './homePlan'
import { targets } from './homePlan'

const TINTS = ['#FFE1EC', '#EDE4FF', '#DDF5EA', '#FFF0D9']

export default function BongPicksCard({ plan, loading, onRefresh, you }: { plan: HomePlan | null; loading: boolean; onRefresh: () => void; you: string }) {
  const all = targets()
  const items = (plan?.picks ?? []).map((p) => ({ p, t: all.find((t) => t.id === p.id) })).filter((x): x is { p: (typeof x)['p']; t: Target } => !!x.t)
  return (
    <section
      className="relative mt-4 overflow-hidden rounded-[26px] p-4 shadow-sm"
      style={{ background: 'linear-gradient(140deg, #FFF3F8 0%, #F3EDFF 55%, #EAF7FF 100%)', color: '#4A3B52' }}
    >
      <span aria-hidden className="twinkle-slow absolute top-3 right-14 text-xs text-[#F7A8C8]">
        ✦
      </span>
      <span aria-hidden className="twinkle-slow absolute top-10 right-24 text-[9px] text-[#C3AEFF]" style={{ animationDelay: '1s' }}>
        ✦
      </span>
      <div className="flex items-start gap-3">
        <Bong pose={loading ? 'thinking' : 'hello'} size={58} className="-mt-1 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-extrabold tracking-wide text-[#C25B8A] uppercase">Hôm nay hợp với {you}</p>
          <p className="mt-0.5 text-[14px] leading-snug font-semibold">
            {loading && !plan ? `Em đang xem mấy hôm nay của ${you} thế nào…` : plan?.note || 'Em xếp sẵn vài thứ hợp với hôm nay nè ✨'}
          </p>
        </div>
        <button
          className={`bounce grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/70 text-sm ${loading ? 'animate-spin' : ''}`}
          aria-label="Bông nghĩ lại"
          disabled={loading}
          onClick={onRefresh}
        >
          🔄
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {items.length
          ? items.map(({ p, t }, i) => (
              <Link
                key={t.id}
                to={t.to}
                className="bounce pop-in flex min-h-[86px] flex-col rounded-2xl px-3 py-2.5 shadow-sm"
                style={{ background: TINTS[i % TINTS.length], animationDelay: `${i * 60}ms` }}
              >
                <span className="flex items-center gap-1.5">
                  <span className="text-2xl leading-none">{t.emoji}</span>
                  <span className="text-[14px] leading-tight font-extrabold">{t.label}</span>
                </span>
                <span className="mt-1 text-[12px] leading-snug font-semibold text-[#7A6A85]">{p.why}</span>
              </Link>
            ))
          : [0, 1, 2, 3].map((i) => <div key={i} className="h-[86px] animate-pulse rounded-2xl bg-white/60" />)}
      </div>
      {plan?.local && <p className="mt-2 text-center text-[11px] font-semibold text-[#9A8BA3]">Bông AI đang bận nên em tự đoán, lát em xem kĩ lại nha</p>}
    </section>
  )
}
