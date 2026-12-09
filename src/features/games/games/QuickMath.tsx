/** Tính nhanh: 60 giây, chọn đáp án đúng. Càng đúng liên tục càng khó. Rèn tính nhẩm + phản xạ. */
import { useState } from 'react'
import { Hud, Intro, Result, TimeBar, CountIn, buzz, rand, saveResult, sfx, shuffle, useCountdown, useGameStore } from '../kit'

const TOTAL = 60

interface Q {
  text: string
  ans: number
  opts: number[]
}

function makeQ(level: number): Q {
  const ops = level < 3 ? ['+', '−'] : level < 6 ? ['+', '−', '×'] : ['+', '−', '×', '÷']
  const op = ops[rand(0, ops.length - 1)]
  const hi = level < 3 ? 12 : level < 6 ? 30 : 60
  let a = rand(2, hi)
  let b = rand(2, hi)
  let ans = 0
  if (op === '+') ans = a + b
  if (op === '−') {
    if (b > a) [a, b] = [b, a]
    ans = a - b
  }
  if (op === '×') {
    a = rand(2, level < 6 ? 9 : 12)
    b = rand(2, level < 6 ? 9 : 15)
    ans = a * b
  }
  if (op === '÷') {
    b = rand(2, 9)
    ans = rand(2, 12)
    a = ans * b
  }
  const near = new Set<number>([ans])
  while (near.size < 4) {
    const d = rand(1, Math.max(3, Math.round(ans * 0.15)))
    const v = ans + (Math.random() < 0.5 ? -d : d)
    if (v >= 0) near.add(v)
  }
  return { text: `${a} ${op} ${b}`, ans, opts: shuffle([...near]) }
}

export default function QuickMath() {
  const store = useGameStore()
  const [phase, setPhase] = useState<'intro' | 'count' | 'play' | 'end'>('intro')
  const [q, setQ] = useState<Q>(() => makeQ(0))
  const [score, setScore] = useState(0)
  const [streakN, setStreakN] = useState(0)
  const [wrong, setWrong] = useState(0)
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null)
  const [isBest, setIsBest] = useState(false)
  const timer = useCountdown(TOTAL, phase === 'play', () => {
    setIsBest(saveResult('math', 'math', score))
    setPhase('end')
  })

  const start = () => {
    setScore(0)
    setStreakN(0)
    setWrong(0)
    setQ(makeQ(0))
    timer.reset()
    setPhase('count')
  }

  const answer = (v: number) => {
    if (v === q.ans) {
      sfx.good()
      const s = streakN + 1
      setStreakN(s)
      setScore((x) => x + 1)
      setFlash('ok')
      setQ(makeQ(Math.floor((score + 1) / 3) + (s >= 5 ? 1 : 0)))
    } else {
      sfx.bad()
      buzz()
      setStreakN(0)
      setWrong((w) => w + 1)
      setFlash('bad')
    }
    setTimeout(() => setFlash(null), 300)
  }

  if (phase === 'intro')
    return (
      <Intro
        pose="study"
        rules={<>Có {TOTAL} giây. Chọn đáp án đúng cho mỗi phép tính. Đúng liên tục thì phép tính khó dần lên nha!</>}
        onStart={start}
        best={store.best.math !== undefined ? `${store.best.math} câu` : undefined}
      />
    )
  if (phase === 'count') return <CountIn onDone={() => setPhase('play')} />
  if (phase === 'end')
    return (
      <Result
        score={`${score} câu`}
        detail={`${wrong} câu chọn nhầm · ${(TOTAL / Math.max(1, score)).toFixed(1)}s mỗi câu`}
        isBest={isBest}
        best={`${store.best.math} câu`}
        good={score >= 15}
        onAgain={start}
      />
    )
  return (
    <div>
      <Hud
        items={[
          { label: 'Đúng', value: score, tone: 'ok' },
          { label: 'Chuỗi', value: streakN >= 3 ? `🔥${streakN}` : streakN },
          { label: 'Còn', value: `${Math.ceil(timer.left)}s`, tone: 'lilac' },
        ]}
      />
      <TimeBar left={timer.left} total={TOTAL} />
      <div
        className={`card mb-4 grid h-[150px] place-items-center transition-colors ${flash === 'ok' ? 'bg-ok-soft!' : flash === 'bad' ? 'shake bg-warn-soft!' : ''}`}
      >
        <p key={q.text} className="pop-in text-[46px] font-extrabold tabular-nums">
          {q.text} = <span className="text-pink">?</span>
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {q.opts.map((o, i) => (
          <button
            key={`${q.text}-${o}`}
            className="bounce h-[76px] rounded-[22px] text-3xl font-extrabold tabular-nums shadow-sm"
            style={{ background: ['var(--pink-soft)', 'var(--lilac-soft)', 'var(--ok-soft)', 'var(--warn-soft)'][i] }}
            onClick={() => answer(o)}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  )
}
