/** Lật thẻ nhớ: lật 2 thẻ, giống nhau thì giữ lại. Rèn trí nhớ ngắn hạn. */
import { useEffect, useRef, useState } from 'react'
import { Hud, Intro, Result, buzz, fmtSec, saveResult, sfx, shuffle, useGameStore, useStopwatch } from '../kit'

const DECK = ['🍓', '🍑', '🧁', '🌷', '🍒', '🦋', '🌙', '⭐', '🍋', '🫐', '🌈', '🐣', '🍩', '🌻', '🎀', '🐚']
const LEVELS = [
  { id: 'easy', label: 'Dễ · 12 thẻ', pairs: 6, cols: 3 },
  { id: 'mid', label: 'Vừa · 16 thẻ', pairs: 8, cols: 4 },
  { id: 'hard', label: 'Khó · 20 thẻ', pairs: 10, cols: 5 },
] as const
type Lv = (typeof LEVELS)[number]['id']

interface Card {
  id: number
  face: string
  open: boolean
  done: boolean
}

export default function Pairs() {
  const store = useGameStore()
  const [lv, setLv] = useState<Lv>('mid')
  const [phase, setPhase] = useState<'intro' | 'play' | 'end'>('intro')
  const [cards, setCards] = useState<Card[]>([])
  const [picked, setPicked] = useState<number[]>([])
  const [moves, setMoves] = useState(0)
  const [isBest, setIsBest] = useState(false)
  const conf = LEVELS.find((l) => l.id === lv)!
  const clock = useStopwatch(phase === 'play')
  const key = `pairs-${lv}`

  const start = () => {
    const faces = shuffle(DECK).slice(0, conf.pairs)
    setCards(shuffle([...faces, ...faces]).map((face, id) => ({ id, face, open: false, done: false })))
    setPicked([])
    setMoves(0)
    clock.reset()
    setPhase('play')
  }

  // ref để bấm nhanh 2 thẻ liền vẫn đúng (không đợi giao diện vẽ lại)
  const live = useRef({ cards, picked })
  live.current = { cards, picked }

  const flip = (i: number) => {
    const { cards: cs0, picked: pk0 } = live.current
    const c = cs0[i]
    if (phase !== 'play' || !c || c.open || c.done || pk0.length === 2) return
    sfx.tap()
    const next = cs0.map((x, j) => (j === i ? { ...x, open: true } : x))
    const p = [...pk0, i]
    live.current = { cards: next, picked: p }
    setCards(next)
    setPicked(p)
    if (p.length === 2) {
      setMoves((m) => m + 1)
      const [a, b] = p
      const same = next[a].face === next[b].face
      setTimeout(
        () => {
          if (same) sfx.good()
          else buzz()
          setCards((cs) => cs.map((x, j) => (j === a || j === b ? (same ? { ...x, done: true } : { ...x, open: false }) : x)))
          setPicked([])
        },
        same ? 280 : 750,
      )
    }
  }

  useEffect(() => {
    if (phase === 'play' && cards.length && cards.every((c) => c.done)) {
      setIsBest(saveResult('pairs', key, moves, true))
      setTimeout(() => setPhase('end'), 500)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards])

  if (phase === 'intro')
    return (
      <Intro
        pose="thinking"
        rules={<>Lật 2 thẻ một lần. Giống nhau thì thẻ ở lại, khác thì úp xuống. Nhớ vị trí để ghép hết với ít lượt nhất nha!</>}
        levels={LEVELS.map((l) => ({ id: l.id, label: l.label }))}
        level={lv}
        onLevel={setLv}
        onStart={start}
        best={store.best[key] !== undefined ? `${store.best[key]} lượt` : undefined}
      />
    )
  if (phase === 'end')
    return (
      <Result
        score={`${moves} lượt`}
        detail={`Ghép ${conf.pairs} cặp trong ${fmtSec(clock.t)}`}
        isBest={isBest}
        best={`${store.best[key]} lượt`}
        good={moves <= conf.pairs * 1.8}
        onAgain={() => setPhase('intro')}
      />
    )
  return (
    <div>
      <Hud
        items={[
          { label: 'Lượt', value: moves },
          { label: 'Đã ghép', value: `${cards.filter((c) => c.done).length / 2}/${conf.pairs}`, tone: 'ok' },
          { label: 'Thời gian', value: fmtSec(clock.t), tone: 'lilac' },
        ]}
      />
      <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(${conf.cols}, minmax(0, 1fr))` }}>
        {cards.map((c, i) => (
          <button
            key={c.id}
            className={`flip-card w-full ${conf.cols === 3 ? 'aspect-[4/5]' : 'aspect-square'}`}
            data-open={c.open || c.done}
            aria-label={c.open || c.done ? c.face : 'Thẻ úp'}
            onClick={() => flip(i)}
          >
            <span className="flip-inner">
              <span className="flip-back" />
              <span className={`flip-front ${conf.cols === 5 ? 'text-[26px]' : 'text-[34px]'} ${c.done ? 'match-glow' : ''}`}>{c.face}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
