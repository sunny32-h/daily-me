import { Link } from 'react-router-dom'
import { useBongMood } from '../../lib/bongMood'
import { targets, usePlanSnap } from './homePlan'

/** Báo động khi Bông khó chịu / giận: việc phải làm ngay hôm nay. */
export default function AlertCard() {
  const { mood, why, mode } = useBongMood()
  const plan = usePlanSnap()
  if (mood === 'hien' || !plan || (plan.mood ?? 'hien') !== mood || !plan.alert?.orders.length) return null
  const all = targets()
  const g = mood === 'gian'
  return (
    <section
      className={`pop-in mt-4 rounded-[24px] p-4 shadow-sm ${g ? 'alert-red' : ''}`}
      style={g ? { background: 'linear-gradient(135deg,#E8414F,#C92A3A)', color: '#fff' } : { background: '#FFE7CF', color: '#5A3415' }}
      role="alert"
    >
      <p className="flex items-center gap-2 text-[15px] font-black tracking-wide uppercase">
        <span className={g ? 'siren text-xl' : 'text-xl'}>{g ? '🚨' : '⚠️'}</span>
        {plan.alert.title || (g ? 'Báo động đỏ' : 'Cảnh báo')}
      </p>
      {why && mode === 'auto' && <p className={`mt-0.5 text-[12px] font-bold ${g ? 'text-white/85' : 'text-[#8A5A30]'}`}>Lý do: {why}</p>}
      <ol className="mt-2 grid gap-1.5">
        {plan.alert.orders.map((o, i) => {
          const t = o.id ? all.find((x) => x.id === o.id) : undefined
          const body = (
            <>
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[12px] font-black ${g ? 'bg-white text-[#C92A3A]' : 'bg-[#F0A06F] text-white'}`}>{i + 1}</span>
              <span className="flex-1 text-[14px] leading-snug font-extrabold">{o.text}</span>
              {t && <span className="text-lg">{t.emoji}</span>}
            </>
          )
          const cls = `flex items-center gap-2 rounded-2xl px-3 py-2 ${g ? 'bg-white/15' : 'bg-white/70'}`
          return t ? (
            <Link key={i} to={t.to} className={`bounce ${cls}`}>
              {body}
            </Link>
          ) : (
            <li key={i} className={cls}>
              {body}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
