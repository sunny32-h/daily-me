/** Trang "Trò chơi rèn não": bài tập hôm nay + tất cả trò chơi. */
import { useState } from 'react'
import Emo from '../../components/Emo'
import { Link } from 'react-router-dom'
import Bong from '../../components/Bong'
import MusicButton from '../../components/MusicButton'
import { SubPage } from '../../components/ui'
import { useVoice } from '../../lib/useVoice'
import { GAMES, dailyTrio, type GameInfo } from './catalog'
import { isMuted, setMuted, streak, today, useGameStore } from './kit'

export default function GamesPage() {
  const v = useVoice()
  const store = useGameStore()
  const [mute, setMute] = useState(isMuted)
  const trio = dailyTrio(today())
  const played = new Set(store.days[today()] ?? [])
  const doneN = trio.filter((g) => played.has(g.id)).length
  const st = streak(store.days)

  return (
    <SubPage
      title="Trò chơi 🎮"
      right={
        <span className="flex items-center gap-2">
        <MusicButton className="!h-10 !w-10" />
        <button
          className="bounce grid h-10 w-10 place-items-center rounded-full bg-card text-lg shadow-sm"
          aria-label={mute ? 'Bật tiếng hiệu ứng' : 'Tắt tiếng hiệu ứng'}
          onClick={() => {
            setMuted(!mute)
            setMute(!mute)
          }}
        >
          {mute ? '🔕' : '🔔'}
        </button>
        </span>
      }
    >
      {/* Bài tập não hôm nay */}
      <section
        className="relative mb-5 overflow-hidden rounded-[28px] p-4 shadow-sm"
        style={{ background: 'linear-gradient(135deg, #FFE1EE 0%, #EDE3FF 55%, #DDF3FF 100%)' }}
      >
        <Sparkles />
        <div className="relative flex items-start gap-3">
          <Bong pose={doneN === 3 ? 'crown' : 'study'} size={78} className="bob shrink-0" />
          <div className="min-w-0 flex-1 text-[#4A3B52]">
            <p className="text-[12px] font-extrabold tracking-wide text-[#C25B8A] uppercase">Bài tập não hôm nay</p>
            <p className="mt-0.5 text-[17px] leading-snug font-extrabold">
              {doneN === 3 ? `Xong hết rồi! ${v.P} đỉnh quá 🎉` : doneN ? `Còn ${3 - doneN} trò nữa thôi nè ✨` : `3 trò nhỏ, 5 phút cho não khởi động nha ${v.p}`}
            </p>
            <div className="mt-2 flex items-center gap-2 text-[13px] font-bold text-[#7A6A85]">
              <span>🔥 {st} ngày liên tiếp</span>
              <span>·</span>
              <span>🎮 {store.plays} ván</span>
            </div>
          </div>
        </div>
        <div className="relative mt-3 grid grid-cols-3 gap-2">
          {trio.map((g) => {
            const ok = played.has(g.id)
            return (
              <Link
                key={g.id}
                to={`/tro-choi/${g.id}`}
                className="bounce relative flex flex-col items-center gap-1 rounded-2xl bg-white/75 px-1 py-2.5 text-center text-[#4A3B52] shadow-sm"
              >
                {ok && <span className="absolute top-1 right-1.5 text-sm">✅</span>}
                <Emo e={g.emoji} size={36} className={ok ? 'opacity-60' : ''} />
                <span className="text-[12px] leading-tight font-extrabold">{g.name}</span>
              </Link>
            )
          })}
        </div>
        <div className="relative mt-3 h-2 overflow-hidden rounded-full bg-white/60">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${(doneN / 3) * 100}%`, background: 'linear-gradient(90deg, #C9A8FF, #F28DB2)' }}
          />
        </div>
      </section>

      <GameGrid title="🎉 Giải trí vui vui" games={GAMES.filter((g) => g.kind === 'fun')} best={store.best} />
      <GameGrid title="🧠 Rèn não" games={GAMES.filter((g) => g.kind === 'brain')} best={store.best} />
      <p className="mt-4 px-2 text-center text-[13px] font-semibold text-ink-soft">
        Chơi đều mỗi ngày một chút là não khoẻ re. Kỷ lục lưu trên máy này thôi nha 🐰
      </p>
    </SubPage>
  )
}

function Sparkles() {
  const dots = [
    [8, 14, 10],
    [88, 10, 12],
    [70, 34, 8],
    [94, 62, 9],
    [40, 8, 7],
  ]
  return (
    <>
      {dots.map(([x, y, s], i) => (
        <span
          key={i}
          aria-hidden
          className="twinkle-slow pointer-events-none absolute text-white"
          style={{ left: `${x}%`, top: `${y}%`, fontSize: s, animationDelay: `${i * 0.5}s` }}
        >
          ✦
        </span>
      ))}
    </>
  )
}

function GameGrid({ title, games, best: bests }: { title: string; games: GameInfo[]; best: Partial<Record<string, number>> }) {
  return (
    <section className="mb-5">
      <h2 className="mb-2 px-1 text-sm font-extrabold tracking-wide text-ink-soft uppercase">{title}</h2>
      <div className="grid grid-cols-2 gap-3">
        {games.map((g) => {
          const dark = g.id === 'spot' || g.id === 'catch'
          const best = g.best(bests)
          return (
            <Link
              key={g.id}
              to={`/tro-choi/${g.id}`}
              className="bounce relative flex min-h-[150px] flex-col overflow-hidden rounded-[24px] p-3.5 shadow-sm"
              style={{ background: g.bg, color: dark ? '#fff' : '#4A3B52' }}
            >
              <span aria-hidden className="pointer-events-none absolute -right-3 -bottom-4 rotate-[-12deg] opacity-25 select-none">
                <Emo e={g.emoji} size={92} />
              </span>
              <Emo e={g.emoji} size={44} className="drop-shadow-sm" />
              <span className="mt-2 text-[16px] leading-tight font-extrabold">{g.name}</span>
              <span className={`mt-0.5 text-[12px] leading-snug font-semibold ${dark ? 'text-white/80' : 'text-[#7A6A85]'}`}>{g.desc}</span>
              <span className="mt-auto flex items-center gap-1.5 pt-2">
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${dark ? 'bg-white/20' : 'bg-white/70'}`}>{g.skill}</span>
                {best && <span className="text-[11px] font-extrabold">🏆 {best}</span>}
              </span>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
