/** Mắt tinh: tìm ô có màu hơi khác. Lưới to dần, màu khác càng lúc càng ít. Rèn quan sát. */
import { useState } from 'react'
import { CountIn, Hud, Intro, Result, TimeBar, buzz, rand, saveResult, sfx, useCountdown, useGameStore } from '../kit'

const TOTAL = 40

function makeRound(level: number) {
  const n = Math.min(7, 2 + Math.floor((level + 1) / 2))
  const hue = rand(0, 359)
  const sat = rand(55, 80)
  const light = rand(70, 82)
  const delta = Math.max(2.5, 18 - level * 1.1)
  return { n, odd: rand(0, n * n - 1), base: `hsl(${hue} ${sat}% ${light}%)`, diff: `hsl(${hue} ${sat}% ${light - delta}%)` }
}

export default function OddColor() {
  const store = useGameStore()
  const [phase, setPhase] = useState<'intro' | 'count' | 'play' | 'end'>('intro')
  const [level, setLevel] = useState(0)
  const [round, setRound] = useState(() => makeRound(0))
  const [miss, setMiss] = useState(0)
  const [shake, setShake] = useState(false)
  const [isBest, setIsBest] = useState(false)
  const timer = useCountdown(TOTAL, phase === 'play', () => {
    setIsBest(saveResult('odd', 'odd', level))
    setPhase('end')
  })

  const start = () => {
    setLevel(0)
    setMiss(0)
    setRound(makeRound(0))
    timer.reset()
    setPhase('count')
  }
  const tap = (i: number) => {
    if (i === round.odd) {
      sfx.good()
      setLevel(level + 1)
      setRound(makeRound(level + 1))
    } else {
      sfx.bad()
      buzz()
      setMiss((m) => m + 1)
      setShake(true)
      setTimeout(() => setShake(false), 400)
    }
  }

  if (phase === 'intro')
    return (
      <Intro
        pose="star-cloud"
        rules={<>Trong lưới có đúng 1 ô màu đậm hơn xíu. Tìm và bấm vào nó! Có {TOTAL} giây, lưới sẽ to dần và màu khó phân biệt dần đó 🔍</>}
        onStart={start}
        best={store.best.odd !== undefined ? `màn ${store.best.odd}` : undefined}
      />
    )
  if (phase === 'count') return <CountIn onDone={() => setPhase('play')} />
  if (phase === 'end')
    return (
      <Result
        score={`Màn ${level}`}
        detail={`${miss} lần bấm nhầm`}
        isBest={isBest}
        best={store.best.odd !== undefined ? `màn ${store.best.odd}` : undefined}
        good={level >= 14}
        onAgain={start}
      />
    )
  return (
    <div>
      <Hud
        items={[
          { label: 'Màn', value: level + 1 },
          { label: 'Nhầm', value: miss, tone: 'warn' },
          { label: 'Còn', value: `${Math.ceil(timer.left)}s`, tone: 'lilac' },
        ]}
      />
      <TimeBar left={timer.left} total={TOTAL} />
      <div
        key={level}
        className={`card pop-in mx-auto grid aspect-square w-full max-w-[360px] gap-1.5 p-2.5 ${shake ? 'shake' : ''}`}
        style={{ gridTemplateColumns: `repeat(${round.n}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: round.n * round.n }, (_, i) => (
          <button
            key={i}
            aria-label={`Ô ${i + 1}`}
            className="rounded-[14px] transition-transform active:scale-95"
            style={{ background: i === round.odd ? round.diff : round.base }}
            onClick={() => tap(i)}
          />
        ))}
      </div>
    </div>
  )
}
