import { useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import Bong, { posePic } from '../../components/Bong'

const badgePics = import.meta.glob('../../assets/badges/*.png', { eager: true, import: 'default' }) as Record<string, string>
const badgePic = (id: string) => badgePics[`../../assets/badges/${id}.png`]
import { Bar, SubPage, toast } from '../../components/ui'
import { useVoice } from '../../lib/useVoice'
import { BADGES, computeStats, stageOf, STAGES, syncBadges, type Stats } from './stats'

export function useStats(): Stats | undefined {
  // tính lại khi bất kỳ bảng nào đổi
  return useLiveQuery(computeStats, [])
}

export default function AchievementsPage() {
  const stats = useStats()
  const unlocked = useLiveQuery(async () => new Map((await db.badges.toArray()).map((b) => [b.id, b.unlockedAt])), [])
  const v = useVoice()
  useEffect(() => {
    if (stats) syncBadges(stats)
  }, [stats])
  if (!stats || !unlocked) return null
  const st = stageOf(stats.daysUsed)
  const got = BADGES.filter((b) => unlocked.has(b.id) || stats[b.key] >= b.target)
  return (
    <SubPage title="Thành tích 🏅">
      <section className="card flex flex-col items-center p-5 text-center">
        <Bong pose={st.pose} size={st.size} className="bob" />
        <p className="mt-2 text-xl font-extrabold">
          {st.icon} {st.name}
        </p>
        <p className="text-sm text-ink-soft">Bông đã ở bên {v.p} {stats.daysUsed} ngày rồi nè ♡</p>
        {st.next ? (
          <div className="mt-3 w-full">
            <Bar value={(stats.daysUsed - st.min) / (st.next.min - st.min)} />
            <p className="mt-1 text-xs font-bold text-ink-soft">
              Còn {st.toNext} ngày nữa em thành {st.next.icon} {st.next.name}
            </p>
          </div>
        ) : (
          <p className="mt-2 font-hand text-xl text-pink">Em lớn hết cỡ rồi, cảm ơn {v.p} đã chăm em 👑</p>
        )}
        <div className="mt-4 flex w-full justify-between">
          {STAGES.map((s, i) => (
            <span key={s.name} className={`flex flex-col items-center text-[11px] font-bold ${i <= st.index ? '' : 'opacity-35'}`}>
              {posePic(s.pose) ? <img src={posePic(s.pose)} alt="" className="h-11 w-11 object-contain" /> : <span className="text-2xl">{s.icon}</span>}
              {s.name.replace('Bé ', '')}
              <span className="text-ink-soft">{s.min}+</span>
            </span>
          ))}
        </div>
      </section>

      <h2 className="mt-6 mb-2 px-1 text-lg font-extrabold">
        Huy hiệu <span className="text-sm font-bold text-ink-soft">{got.length}/{BADGES.length}</span>
      </h2>
      <div className="grid grid-cols-3 gap-3">
        {BADGES.map((b) => {
          const cur = Math.min(stats[b.key], b.target)
          const done = unlocked.has(b.id) || stats[b.key] >= b.target
          return (
            <button
              key={b.id}
              className={`card bounce flex flex-col items-center gap-1 px-2 py-3 text-center ${done ? '' : 'opacity-60 grayscale'}`}
              onClick={() =>
                toast(
                  done
                    ? `${b.icon} ${b.name}: ${b.desc}${unlocked.get(b.id) ? ` · mở ngày ${new Date(unlocked.get(b.id)!).toLocaleDateString('vi-VN')}` : ''}`
                    : `${b.desc} — mới được ${b.key === 'studyMin' ? `${Math.floor(cur / 60)}/${b.target / 60} giờ` : `${cur.toLocaleString('vi-VN')}/${b.target.toLocaleString('vi-VN')}`}`,
                )
              }
            >
              {badgePic(b.id) ? (
                <img src={badgePic(b.id)} alt="" className={`h-16 w-16 object-contain ${done ? 'drop-shadow-sm' : ''}`} />
              ) : (
                <span className="text-3xl">{b.icon}</span>
              )}
              <span className="text-[12px] leading-tight font-extrabold">{b.name}</span>
              {!done && (
                <span className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-pink-soft">
                  <span className="block h-full rounded-full bg-pink" style={{ width: `${(cur / b.target) * 100}%` }} />
                </span>
              )}
            </button>
          )
        })}
      </div>
    </SubPage>
  )
}

