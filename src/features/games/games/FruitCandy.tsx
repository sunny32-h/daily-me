/** Kẹo trái cây: đổi chỗ 2 viên cạnh nhau để có 3 viên giống nhau thẳng hàng. 20 lượt, ăn càng nhiều càng tốt. */
import { useRef, useState } from 'react'
import { Hud, Intro, Result, buzz, rand, saveResult, sfx, useGameStore } from '../kit'

const N = 7
const MOVES = 20
const KINDS = [
  { e: '🍓', c: '#FFC4D3' },
  { e: '🍋', c: '#FFF0A8' },
  { e: '🫐', c: '#CFD8FF' },
  { e: '🍀', c: '#C9F0DD' },
  { e: '🍬', c: '#E7D4FF' },
  { e: '🍊', c: '#FFD8B8' },
]

interface Tile {
  id: number
  k: number
  fresh?: boolean
  gone?: boolean
}
let nextId = 0
const tile = (k: number, fresh = false): Tile => ({ id: nextId++, k, fresh })

function findMatches(b: Tile[]): Set<number> {
  const out = new Set<number>()
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++) {
      const i = r * N + c
      const k = b[i].k
      if (c <= N - 3 && b[i + 1].k === k && b[i + 2].k === k) {
        let j = c
        while (j < N && b[r * N + j].k === k) out.add(r * N + j++)
      }
      if (r <= N - 3 && b[i + N].k === k && b[i + 2 * N].k === k) {
        let j = r
        while (j < N && b[j * N + c].k === k) out.add(j++ * N + c)
      }
    }
  return out
}
function fresh(): Tile[] {
  const b: Tile[] = []
  for (let i = 0; i < N * N; i++) {
    let k = rand(0, KINDS.length - 1)
    const c = i % N
    // tránh tạo sẵn 3 viên liền
    while ((c >= 2 && b[i - 1].k === k && b[i - 2].k === k) || (i >= 2 * N && b[i - N].k === k && b[i - 2 * N].k === k)) k = rand(0, KINDS.length - 1)
    b.push(tile(k))
  }
  return hasMove(b) ? b : fresh()
}
function swapped(b: Tile[], a: number, c: number) {
  const x = [...b]
  ;[x[a], x[c]] = [x[c], x[a]]
  return x
}
function hasMove(b: Tile[]) {
  for (let i = 0; i < N * N; i++) {
    if (i % N < N - 1 && findMatches(swapped(b, i, i + 1)).size) return true
    if (i < N * (N - 1) && findMatches(swapped(b, i, i + N)).size) return true
  }
  return false
}
/** rơi xuống lấp chỗ trống + thêm viên mới từ trên */
function gravity(b: Tile[], gone: Set<number>): Tile[] {
  const out: Tile[] = Array(N * N)
  for (let c = 0; c < N; c++) {
    const col: Tile[] = []
    for (let r = N - 1; r >= 0; r--) if (!gone.has(r * N + c)) col.push({ ...b[r * N + c], fresh: false })
    while (col.length < N) col.push(tile(rand(0, KINDS.length - 1), true))
    for (let r = N - 1, j = 0; r >= 0; r--, j++) out[r * N + c] = col[j]
  }
  return out
}
const adjacent = (a: number, b: number) => (Math.abs(a - b) === 1 && Math.floor(a / N) === Math.floor(b / N)) || Math.abs(a - b) === N

export default function FruitCandy() {
  const store = useGameStore()
  const [phase, setPhase] = useState<'intro' | 'play' | 'end'>('intro')
  const [board, setBoard] = useState<Tile[]>([])
  const [sel, setSel] = useState<number | null>(null)
  const [moves, setMoves] = useState(MOVES)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [busy, setBusy] = useState(false)
  const [bad, setBad] = useState<number[]>([])
  const [isBest, setIsBest] = useState(false)
  const scoreRef = useRef(0)
  const drag = useRef<{ i: number; x: number; y: number } | null>(null)
  const swiped = useRef(false)

  const start = () => {
    setBoard(fresh())
    setSel(null)
    setMoves(MOVES)
    setScore(0)
    scoreRef.current = 0
    setCombo(0)
    setBusy(false)
    setPhase('play')
  }

  const resolve = (b: Tile[], chain: number, movesLeft: number) => {
    const m = findMatches(b)
    if (!m.size) {
      setCombo(0)
      setBusy(false)
      if (movesLeft <= 0) {
        setIsBest(saveResult('candy', 'candy', scoreRef.current))
        setTimeout(() => setPhase('end'), 400)
      } else if (!hasMove(b)) setTimeout(() => setBoard(fresh()), 300)
      return
    }
    const gained = m.size * 10 * chain
    scoreRef.current += gained
    setScore(scoreRef.current)
    setCombo(chain)
    if (chain > 1) sfx.win()
    else sfx.good()
    setBoard(b.map((t, i) => (m.has(i) ? { ...t, gone: true } : t)))
    setTimeout(() => {
      const nb = gravity(b, m)
      setBoard(nb)
      setTimeout(() => resolve(nb, chain + 1, movesLeft), 330)
    }, 230)
  }

  const trySwap = (a: number, c: number) => {
    if (busy || !adjacent(a, c)) return
    const nb = swapped(board, a, c)
    setSel(null)
    if (findMatches(nb).size) {
      setBusy(true)
      setBoard(nb)
      const left = moves - 1
      setMoves(left)
      setTimeout(() => resolve(nb, 1, left), 200)
    } else {
      sfx.bad()
      buzz()
      setBoard(nb)
      setBusy(true)
      setTimeout(() => {
        setBoard(board)
        setBad([a, c])
        setBusy(false)
        setTimeout(() => setBad([]), 350)
      }, 220)
    }
  }

  const tap = (i: number) => {
    if (swiped.current) {
      swiped.current = false
      return
    }
    if (busy) return
    if (sel === null) {
      sfx.tap()
      setSel(i)
    } else if (sel === i) setSel(null)
    else if (adjacent(sel, i)) trySwap(sel, i)
    else {
      sfx.tap()
      setSel(i)
    }
  }

  if (phase === 'intro')
    return (
      <Intro
        pose="eat"
        rules={
          <>
            Chạm 1 viên rồi chạm viên bên cạnh (hoặc vuốt) để đổi chỗ. Xếp được 3 viên giống nhau thẳng hàng là ăn được nha 🍓🍋🫐
            <br />
            Có {MOVES} lượt. Ăn dây chuyền liên tiếp thì điểm nhân lên!
          </>
        }
        onStart={start}
        best={store.best.candy !== undefined ? `${store.best.candy} điểm` : undefined}
      />
    )
  if (phase === 'end')
    return (
      <Result score={`${score} điểm`} detail={`Dùng hết ${MOVES} lượt`} isBest={isBest} best={`${store.best.candy} điểm`} good={score >= 900} onAgain={start} />
    )
  const size = 100 / N
  return (
    <div>
      <Hud
        items={[
          { label: 'Điểm', value: score },
          { label: 'Lượt còn', value: moves, tone: moves <= 5 ? 'warn' : 'lilac' },
          { label: 'Dây chuyền', value: combo > 1 ? `×${combo}` : '–', tone: 'ok' },
        ]}
      />
      <div className="card relative mx-auto aspect-square w-full max-w-[380px] touch-none p-2" style={{ background: 'linear-gradient(160deg, var(--pink-soft), var(--lilac-soft))' }}>
        <div className="relative h-full w-full">
          {board.map((t, i) => {
            const r = Math.floor(i / N)
            const c = i % N
            return (
              <button
                key={t.id}
                className="absolute p-[3px] transition-[left,top] duration-200 ease-out"
                style={{ left: `${c * size}%`, top: `${r * size}%`, width: `${size}%`, height: `${size}%` }}
                onClick={() => tap(i)}
                onPointerDown={(e) => (drag.current = { i, x: e.clientX, y: e.clientY })}
                onPointerUp={(e) => {
                  const d = drag.current
                  drag.current = null
                  if (!d || d.i !== i) return
                  const dx = e.clientX - d.x
                  const dy = e.clientY - d.y
                  if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return
                  swiped.current = true
                  const to = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? (c < N - 1 ? i + 1 : -1) : c > 0 ? i - 1 : -1) : dy > 0 ? (r < N - 1 ? i + N : -1) : r > 0 ? i - N : -1
                  if (to >= 0) trySwap(i, to)
                }}
              >
                <span
                  className={`grid h-full w-full place-items-center rounded-[14px] text-[26px] leading-none shadow-sm transition-all duration-200 ${t.fresh ? 'drop-in' : ''} ${bad.includes(i) ? 'shake' : ''}`}
                  style={{
                    background: KINDS[t.k].c,
                    transform: t.gone ? 'scale(0)' : sel === i ? 'scale(1.12)' : 'scale(1)',
                    opacity: t.gone ? 0 : 1,
                    boxShadow: sel === i ? '0 0 0 3px #fff, 0 0 14px rgba(242,141,178,0.8)' : 'inset 0 -3px 0 rgba(0,0,0,0.07)',
                  }}
                >
                  {KINDS[t.k].e}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
