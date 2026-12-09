/** Hái dâu: dâu nhú lên từ các ụ đất, chạm thật nhanh để hái. Né ong! Dâu vàng được nhiều điểm. */
import { useEffect, useRef, useState } from 'react'
import { CountIn, Hud, Intro, Result, TimeBar, buzz, rand, saveResult, sfx, useCountdown, useGameStore } from '../kit'

const TOTAL = 45
const HOLES = 9

interface Pop {
  kind: 'berry' | 'gold' | 'bee'
  until: number
  id: number
  hit?: boolean
}

export default function BerryGarden() {
  const store = useGameStore()
  const [phase, setPhase] = useState<'intro' | 'count' | 'play' | 'end'>('intro')
  const [holes, setHoles] = useState<(Pop | null)[]>(Array(HOLES).fill(null))
  const [score, setScore] = useState(0)
  const [picked, setPicked] = useState(0)
  const [stung, setStung] = useState(0)
  const [float, setFloat] = useState<{ i: number; text: string; id: number; good: boolean }[]>([])
  const [isBest, setIsBest] = useState(false)
  const idRef = useRef(0)
  const scoreRef = useRef(0)
  const timer = useCountdown(TOTAL, phase === 'play', () => {
    setIsBest(saveResult('berry', 'berry', scoreRef.current))
    setPhase('end')
  })

  // sinh dâu / ong
  useEffect(() => {
    if (phase !== 'play') return
    let alive = true
    const t0 = Date.now()
    const spawn = () => {
      if (!alive) return
      const elapsed = (Date.now() - t0) / 1000
      const now = Date.now()
      setHoles((hs) => {
        const next = hs.map((h) => (h && h.until < now ? null : h))
        const free = next.map((h, i) => (h ? -1 : i)).filter((i) => i >= 0)
        const n = elapsed > 25 ? 2 : 1
        for (let k = 0; k < n && free.length; k++) {
          const i = free.splice(rand(0, free.length - 1), 1)[0]
          const r = Math.random()
          const kind = r < 0.2 ? 'bee' : r < 0.3 ? 'gold' : 'berry'
          const stay = Math.max(620, 1250 - elapsed * 16) * (kind === 'gold' ? 0.75 : 1)
          next[i] = { kind, until: now + stay, id: idRef.current++ }
        }
        return next
      })
      setTimeout(spawn, Math.max(360, 760 - elapsed * 9))
    }
    spawn()
    const clean = setInterval(() => setHoles((hs) => hs.map((h) => (h && h.until < Date.now() ? null : h))), 120)
    return () => {
      alive = false
      clearInterval(clean)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  const start = () => {
    setHoles(Array(HOLES).fill(null))
    setScore(0)
    scoreRef.current = 0
    setPicked(0)
    setStung(0)
    timer.reset()
    setPhase('count')
  }

  const tap = (i: number) => {
    const h = holes[i]
    if (!h || h.hit) return
    const pts = h.kind === 'gold' ? 5 : h.kind === 'berry' ? 1 : -3
    if (pts > 0) {
      sfx.good()
      setPicked((p) => p + 1)
    } else {
      sfx.bad()
      buzz(90)
      setStung((s) => s + 1)
    }
    scoreRef.current = Math.max(0, scoreRef.current + pts)
    setScore(scoreRef.current)
    const fid = idRef.current++
    setFloat((f) => [...f, { i, text: pts > 0 ? `+${pts}` : `${pts}`, id: fid, good: pts > 0 }])
    setTimeout(() => setFloat((f) => f.filter((x) => x.id !== fid)), 700)
    setHoles((hs) => hs.map((x, j) => (j === i && x ? { ...x, hit: true, until: Date.now() + 220 } : x)))
  }

  if (phase === 'intro')
    return (
      <Intro
        pose="eat"
        rules={
          <>
            Dâu nhú lên từ ụ đất, chạm thật nhanh để hái nha! 🍓 +1, dâu vàng 🌟 +5.
            <br />
            Đừng chạm vào ong 🐝, bị chích là mất 3 điểm đó. Có {TOTAL} giây!
          </>
        }
        onStart={start}
        best={store.best.berry !== undefined ? `${store.best.berry} điểm` : undefined}
      />
    )
  if (phase === 'count') return <CountIn onDone={() => setPhase('play')} />
  if (phase === 'end')
    return (
      <Result
        score={`${score} điểm`}
        detail={`Hái ${picked} trái · bị ong chích ${stung} lần`}
        isBest={isBest}
        best={`${store.best.berry} điểm`}
        good={score >= 35}
        onAgain={start}
      />
    )
  return (
    <div>
      <Hud
        items={[
          { label: 'Điểm', value: score },
          { label: 'Hái được', value: `🍓${picked}`, tone: 'ok' },
          { label: 'Còn', value: `${Math.ceil(timer.left)}s`, tone: 'lilac' },
        ]}
      />
      <TimeBar left={timer.left} total={TOTAL} />
      <div className="relative overflow-hidden rounded-[28px] p-4 pt-6" style={{ background: 'linear-gradient(180deg, #CDEFFF 0%, #E8F9FF 28%, #9EDB8C 29%, #7CC873 100%)' }}>
        {/* mây + hoa trang trí */}
        <span className="absolute top-1 left-4 text-2xl opacity-90">☁️</span>
        <span className="absolute top-2 right-8 text-xl opacity-80">☁️</span>
        <span className="absolute top-1 right-2 text-2xl">🌤️</span>
        <div className="relative grid grid-cols-3 gap-x-3 gap-y-4 pt-8">
          {holes.map((h, i) => {
            const up = h && !h.hit
            return (
              <button key={i} className="relative h-[96px] touch-manipulation" onClick={() => tap(i)} aria-label={`Ụ đất ${i + 1}`}>
                {/* cây dâu nhú lên */}
                <span className="absolute inset-x-0 bottom-5 flex h-[70px] justify-center overflow-hidden">
                  <span
                    key={h?.id}
                    className="absolute text-[46px] leading-none transition-transform duration-150 ease-out"
                    style={{
                      bottom: 0,
                      transform: up ? 'translateY(4px) scale(1)' : h?.hit ? 'translateY(-14px) scale(1.25)' : 'translateY(64px) scale(0.8)',
                      opacity: h?.hit ? 0 : 1,
                      transition: h?.hit ? 'transform 0.22s, opacity 0.22s' : undefined,
                      filter: h?.kind === 'gold' ? 'drop-shadow(0 0 8px #FFD54F) saturate(1.4) hue-rotate(-25deg) brightness(1.15)' : 'none',
                    }}
                  >
                    {h ? (h.kind === 'bee' ? '🐝' : '🍓') : '🍓'}
                    {h?.kind === 'gold' && <span className="absolute -top-2 -right-2 text-lg">✨</span>}
                  </span>
                </span>
                {/* ụ đất */}
                <span className="absolute inset-x-1 bottom-1 h-8 rounded-[50%] shadow-inner" style={{ background: 'radial-gradient(ellipse at 50% 35%, #8A5A3C, #6B4128 70%)' }} />
                <span className="absolute bottom-7 left-2 text-sm">🌱</span>
                {float
                  .filter((f) => f.i === i)
                  .map((f) => (
                    <span key={f.id} className="float-up absolute inset-x-0 top-0 text-center text-xl font-extrabold" style={{ color: f.good ? '#fff' : '#FF6B81', textShadow: '0 2px 4px rgba(0,0,0,0.25)' }}>
                      {f.text}
                    </span>
                  ))}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
