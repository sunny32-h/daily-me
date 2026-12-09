/** Vườn hoa nhớ nhạc: các bông hoa sáng lên kèm nốt nhạc theo dãy, mình bấm lại đúng thứ tự. Dãy dài dần. */
import { useEffect, useRef, useState } from 'react'
import { Hud, Intro, Result, buzz, markPlayed, rand, saveResult, sfx, useGameStore } from '../kit'

const PADS = [
  { f: '🌸', c: '#FFC4D8' },
  { f: '🌼', c: '#FFE29A' },
  { f: '🌷', c: '#FFB3C1' },
  { f: '🪻', c: '#D7C6FF' },
  { f: '🌻', c: '#FFD27A' },
  { f: '💐', c: '#C9F0DD' },
  { f: '🌺', c: '#FFB7A8' },
  { f: '🍀', c: '#BDECC8' },
  { f: '🌹', c: '#FFA9BE' },
]
const LEVELS = [
  { id: 'four', label: '4 bông', n: 4 },
  { id: 'nine', label: '9 bông', n: 9 },
] as const
type Lv = (typeof LEVELS)[number]['id']

export default function Melody() {
  const store = useGameStore()
  const [lv, setLv] = useState<Lv>('four')
  const n = LEVELS.find((l) => l.id === lv)!.n
  const [phase, setPhase] = useState<'intro' | 'show' | 'input' | 'end'>('intro')
  const [seq, setSeq] = useState<number[]>([])
  const [pos, setPos] = useState(0)
  const [lit, setLit] = useState<number | null>(null)
  const [isBest, setIsBest] = useState(false)
  const [msg, setMsg] = useState('')
  const timers = useRef<number[]>([])
  const key = `simon-${lv}`
  const pads = lv === 'four' ? [PADS[0], PADS[1], PADS[3], PADS[5]] : PADS

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const play = (s: number[]) => {
    setPhase('show')
    setMsg('Nhìn và nghe nha… 👀')
    const gap = Math.max(330, 620 - s.length * 22)
    s.forEach((p, i) => {
      timers.current.push(
        window.setTimeout(() => {
          setLit(p)
          sfx.note(p)
        }, 600 + i * gap),
        window.setTimeout(() => setLit(null), 600 + i * gap + gap * 0.6),
      )
    })
    timers.current.push(
      window.setTimeout(
        () => {
          setPhase('input')
          setPos(0)
          setMsg('Tới lượt mình rồi ✨')
        },
        600 + s.length * gap,
      ),
    )
  }

  const start = () => {
    const s = [rand(0, n - 1)]
    setSeq(s)
    play(s)
  }

  const tap = (i: number) => {
    if (phase !== 'input') return
    setLit(i)
    sfx.note(i)
    setTimeout(() => setLit((x) => (x === i ? null : x)), 200)
    if (i !== seq[pos]) {
      sfx.bad()
      buzz(80)
      const score = seq.length - 1
      if (score > 0) setIsBest(saveResult('simon', key, score))
      else {
        setIsBest(false)
        markPlayed('simon')
      }
      setTimeout(() => setPhase('end'), 500)
      return
    }
    if (pos + 1 === seq.length) {
      setMsg('Đúng rồi! 🎉')
      setTimeout(() => sfx.good(), 150)
      const s = [...seq, rand(0, n - 1)]
      setSeq(s)
      setTimeout(() => play(s), 700)
    } else setPos(pos + 1)
  }

  if (phase === 'intro')
    return (
      <Intro
        pose="star-cloud"
        rules={<>Các bông hoa sẽ sáng lên kèm tiếng nhạc. Nhớ thứ tự rồi bấm lại y chang nha. Mỗi lần đúng, dãy dài thêm 1 nốt 🎵</>}
        levels={LEVELS.map((l) => ({ id: l.id, label: l.label }))}
        level={lv}
        onLevel={setLv}
        onStart={start}
        best={store.best[key] !== undefined ? `${store.best[key]} nốt` : undefined}
      />
    )
  if (phase === 'end')
    return (
      <Result
        score={`${seq.length - 1} nốt`}
        detail="Độ dài dãy nhớ đúng"
        isBest={isBest}
        best={store.best[key] !== undefined ? `${store.best[key]} nốt` : undefined}
        good={seq.length - 1 >= 6}
        onAgain={() => setPhase('intro')}
      />
    )
  return (
    <div>
      <Hud
        items={[
          { label: 'Độ dài', value: seq.length },
          { label: 'Đã bấm', value: phase === 'input' ? `${pos}/${seq.length}` : '…', tone: 'lilac' },
        ]}
      />
      <p className="mb-3 text-center font-extrabold text-ink-soft">{msg}</p>
      <div className={`mx-auto grid max-w-[340px] gap-3 ${n === 4 ? 'grid-cols-2' : 'grid-cols-3'}`}>
        {pads.map((p, i) => (
          <button
            key={i}
            className="relative grid aspect-square place-items-center rounded-[28px] transition-all duration-150"
            style={{
              background: p.c,
              transform: lit === i ? 'scale(1.06)' : 'scale(1)',
              boxShadow: lit === i ? `0 0 0 4px #fff, 0 0 28px 6px ${p.c}` : 'inset 0 -6px 0 rgba(0,0,0,0.06)',
              filter: lit === i ? 'brightness(1.08) saturate(1.3)' : phase === 'show' ? 'saturate(0.55) opacity(0.75)' : 'none',
            }}
            aria-label={`Hoa ${i + 1}`}
            onClick={() => tap(i)}
          >
            <span className={`${n === 4 ? 'text-6xl' : 'text-5xl'} transition-transform ${lit === i ? 'scale-125' : ''}`}>{p.f}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
