/** Trượt ô: xếp các ô số về đúng thứ tự bằng cách trượt vào ô trống. Rèn tư duy logic, lập kế hoạch. */
import { useState } from 'react'
import { Hud, Intro, Result, fmtSec, saveResult, sfx, useGameStore, useStopwatch } from '../kit'

const LEVELS = [
  { id: '3', label: '3×3', n: 3 },
  { id: '4', label: '4×4', n: 4 },
] as const
type Lv = (typeof LEVELS)[number]['id']
const ART = 'linear-gradient(135deg, #FFC4D8 0%, #FFD9A8 30%, #FFF1A8 50%, #C9F0DD 72%, #C9B8FF 100%)'

function neighbors(i: number, n: number) {
  const r = Math.floor(i / n)
  const c = i % n
  return [r > 0 && i - n, r < n - 1 && i + n, c > 0 && i - 1, c < n - 1 && i + 1].filter((x): x is number => x !== false)
}
/** Xáo bằng các bước trượt hợp lệ → chắc chắn giải được. */
function scramble(n: number) {
  const b = Array.from({ length: n * n }, (_, i) => (i + 1) % (n * n))
  let empty = n * n - 1
  let prev = -1
  for (let k = 0; k < n * n * 25; k++) {
    const opts = neighbors(empty, n).filter((x) => x !== prev)
    const pick = opts[Math.floor(Math.random() * opts.length)]
    ;[b[empty], b[pick]] = [b[pick], b[empty]]
    prev = empty
    empty = pick
  }
  if (b.every((v, i) => v === (i + 1) % (n * n))) return scramble(n)
  return b
}

export default function Slide() {
  const store = useGameStore()
  const [lv, setLv] = useState<Lv>('3')
  const n = LEVELS.find((l) => l.id === lv)!.n
  const [phase, setPhase] = useState<'intro' | 'play' | 'end'>('intro')
  const [board, setBoard] = useState<number[]>([])
  const [moves, setMoves] = useState(0)
  const [isBest, setIsBest] = useState(false)
  const clock = useStopwatch(phase === 'play')
  const key = `slide-${lv}`

  const start = () => {
    setBoard(scramble(n))
    setMoves(0)
    clock.reset()
    setPhase('play')
  }

  const tap = (i: number) => {
    const empty = board.indexOf(0)
    if (!neighbors(empty, n).includes(i)) return
    sfx.tap()
    const b = [...board]
    ;[b[empty], b[i]] = [b[i], b[empty]]
    setBoard(b)
    const m = moves + 1
    setMoves(m)
    if (b.every((v, k) => v === (k + 1) % (n * n))) {
      sfx.good()
      setIsBest(saveResult('slide', key, m, true))
      setTimeout(() => setPhase('end'), 600)
    }
  }

  if (phase === 'intro')
    return (
      <Intro
        pose="thinking"
        rules={<>Bấm vào ô cạnh ô trống để trượt nó qua. Xếp lại thành 1, 2, 3… theo hàng ngang, ô trống nằm cuối cùng là xong!</>}
        levels={LEVELS.map((l) => ({ id: l.id, label: l.label }))}
        level={lv}
        onLevel={setLv}
        onStart={start}
        best={store.best[key] !== undefined ? `${store.best[key]} bước` : undefined}
      />
    )
  if (phase === 'end')
    return (
      <Result
        score={`${moves} bước`}
        detail={`Xếp xong trong ${fmtSec(clock.t)}`}
        isBest={isBest}
        best={`${store.best[key]} bước`}
        onAgain={() => setPhase('intro')}
      />
    )
  const size = 100 / n
  return (
    <div>
      <Hud
        items={[
          { label: 'Bước', value: moves },
          { label: 'Đúng chỗ', value: `${board.filter((v, k) => v && v === k + 1).length}/${n * n - 1}`, tone: 'ok' },
          { label: 'Thời gian', value: fmtSec(clock.t), tone: 'lilac' },
        ]}
      />
      <div className="card relative mx-auto aspect-square w-full max-w-[360px] p-2">
        <div className="relative h-full w-full">
          {board.map((v, i) => {
            if (!v) return null
            const home = v - 1
            const r = Math.floor(i / n)
            const c = i % n
            const ok = home === i
            return (
              <button
                key={v}
                className="absolute p-1 transition-[left,top] duration-150 ease-out"
                style={{ left: `${c * size}%`, top: `${r * size}%`, width: `${size}%`, height: `${size}%` }}
                onClick={() => tap(i)}
              >
                <span
                  className="grid h-full w-full place-items-center rounded-2xl font-extrabold text-[#5A3550] shadow-sm"
                  style={{
                    backgroundImage: ART,
                    backgroundSize: `${n * 100}% ${n * 100}%`,
                    backgroundPosition: `${((home % n) / (n - 1)) * 100}% ${(Math.floor(home / n) / (n - 1)) * 100}%`,
                    fontSize: n === 3 ? 34 : 26,
                    outline: ok ? '3px solid rgba(255,255,255,0.9)' : 'none',
                    outlineOffset: -3,
                  }}
                >
                  {v}
                </span>
              </button>
            )
          })}
        </div>
      </div>
      <p className="mt-3 text-center text-sm font-semibold text-ink-soft">Ô viền trắng là đã đúng chỗ ✨</p>
    </div>
  )
}
