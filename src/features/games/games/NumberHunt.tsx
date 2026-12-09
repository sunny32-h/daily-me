/** Săn số: bấm các số từ 1 đến hết theo thứ tự, càng nhanh càng tốt. Rèn tầm nhìn rộng + tập trung. */
import { useState } from 'react'
import { CountIn, Hud, Intro, Result, buzz, fmtSec, saveResult, sfx, shuffle, useGameStore, useStopwatch } from '../kit'

const LEVELS = [
  { id: '4', label: '4×4', n: 4 },
  { id: '5', label: '5×5', n: 5 },
  { id: '6', label: '6×6', n: 6 },
] as const
type Lv = (typeof LEVELS)[number]['id']
const TINTS = ['var(--pink-soft)', 'var(--lilac-soft)', 'var(--ok-soft)', 'var(--warn-soft)']

export default function NumberHunt() {
  const store = useGameStore()
  const [lv, setLv] = useState<Lv>('5')
  const n = LEVELS.find((l) => l.id === lv)!.n
  const [phase, setPhase] = useState<'intro' | 'count' | 'play' | 'end'>('intro')
  const [grid, setGrid] = useState<{ v: number; tint: string; rot: number }[]>([])
  const [next, setNext] = useState(1)
  const [wrongCell, setWrongCell] = useState<number | null>(null)
  const [miss, setMiss] = useState(0)
  const [isBest, setIsBest] = useState(false)
  const clock = useStopwatch(phase === 'play')
  const key = `schulte-${lv}`
  const fmtBest = (v?: number) => (v !== undefined ? fmtSec(v) : undefined)

  const start = () => {
    setGrid(
      shuffle(Array.from({ length: n * n }, (_, i) => i + 1)).map((v) => ({
        v,
        tint: TINTS[Math.floor(Math.random() * TINTS.length)],
        rot: Math.random() * 16 - 8,
      })),
    )
    setNext(1)
    setMiss(0)
    clock.reset()
    setPhase('count')
  }

  const tap = (i: number) => {
    const c = grid[i]
    if (c.v < next) return
    if (c.v === next) {
      sfx.tap()
      if (next === n * n) {
        sfx.good()
        const t = Math.round(clock.t * 10) / 10
        setIsBest(saveResult('schulte', key, t, true))
        setTimeout(() => setPhase('end'), 250)
      }
      setNext(next + 1)
    } else {
      sfx.bad()
      buzz()
      setMiss((m) => m + 1)
      setWrongCell(i)
      setTimeout(() => setWrongCell(null), 300)
    }
  }

  if (phase === 'intro')
    return (
      <Intro
        pose="study"
        rules={<>Bấm các số theo thứ tự 1, 2, 3… tới hết thật nhanh. Mắt nhìn vào giữa bảng, liếc rộng ra xung quanh sẽ nhanh hơn đó 👀</>}
        levels={LEVELS.map((l) => ({ id: l.id, label: l.label }))}
        level={lv}
        onLevel={setLv}
        onStart={start}
        best={fmtBest(store.best[key])}
      />
    )
  if (phase === 'count') return <CountIn onDone={() => setPhase('play')} />
  if (phase === 'end')
    return (
      <Result
        score={fmtSec(clock.t)}
        detail={`${n * n} số · ${miss} lần bấm nhầm`}
        isBest={isBest}
        best={fmtBest(store.best[key])}
        good={clock.t < n * n * 1.4}
        onAgain={() => setPhase('intro')}
      />
    )
  return (
    <div>
      <Hud
        items={[
          { label: 'Tìm số', value: next > n * n ? '✓' : next },
          { label: 'Nhầm', value: miss, tone: 'warn' },
          { label: 'Thời gian', value: fmtSec(clock.t), tone: 'lilac' },
        ]}
      />
      <div className="card grid gap-1.5 p-2.5" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {grid.map((c, i) => {
          const done = c.v < next
          return (
            <button
              key={c.v}
              className={`grid aspect-square place-items-center rounded-2xl font-extrabold tabular-nums transition-all duration-200 ${wrongCell === i ? 'shake' : ''}`}
              style={{
                background: done ? 'transparent' : c.tint,
                color: done ? 'var(--line)' : 'var(--ink)',
                fontSize: n >= 6 ? 20 : n === 5 ? 24 : 28,
                transform: done ? 'scale(0.82)' : 'none',
              }}
              onClick={() => tap(i)}
            >
              <span style={{ transform: done ? 'none' : `rotate(${c.rot}deg)` }}>{done ? '♡' : c.v}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
