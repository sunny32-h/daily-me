/** Bông hứng sao: kéo Bông qua lại hứng sao, dâu, tim rơi; né mây sấm. Càng lâu rơi càng nhanh. */
import { useEffect, useRef, useState } from 'react'
import Bong from '../../../components/Bong'
import { Hud, Intro, Result, buzz, saveResult, sfx, useGameStore } from '../kit'

const LIVES = 3
const ITEMS = [
  { e: '⭐', pts: 1, w: 50 },
  { e: '🍓', pts: 2, w: 22 },
  { e: '💖', pts: 3, w: 8 },
  { e: '🌩️', pts: -1, w: 20 },
]
const pickItem = () => {
  let r = Math.random() * ITEMS.reduce((s, i) => s + i.w, 0)
  for (const it of ITEMS) if ((r -= it.w) < 0) return it
  return ITEMS[0]
}

interface Drop {
  id: number
  x: number // 0..100 (%)
  y: number // px
  e: string
  pts: number
  spin: number
}
interface Pop {
  id: number
  x: number
  y: number
  text: string
  good: boolean
}

export default function CatchStars() {
  const store = useGameStore()
  const [phase, setPhase] = useState<'intro' | 'play' | 'end'>('intro')
  const [, force] = useState(0)
  const [isBest, setIsBest] = useState(false)
  const area = useRef<HTMLDivElement>(null)
  const g = useRef({ x: 50, drops: [] as Drop[], pops: [] as Pop[], score: 0, lives: LIVES, t: 0, nextDrop: 0, id: 0, hurt: 0, h: 440 })

  const start = () => {
    g.current = { x: 50, drops: [], pops: [], score: 0, lives: LIVES, t: 0, nextDrop: 0, id: 0, hurt: 0, h: 440 }
    setPhase('play')
  }

  useEffect(() => {
    if (phase !== 'play') return
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const s = g.current
      s.h = area.current?.clientHeight ?? 440
      s.t += dt
      const speed = 150 + Math.min(260, s.t * 6) // px/giây
      // thả đồ mới
      s.nextDrop -= dt
      if (s.nextDrop <= 0) {
        const it = pickItem()
        s.drops.push({ id: s.id++, x: 8 + Math.random() * 84, y: -30, e: it.e, pts: it.pts, spin: Math.random() * 40 - 20 })
        s.nextDrop = Math.max(0.32, 0.9 - s.t * 0.012) * (0.7 + Math.random() * 0.6)
      }
      // rơi + hứng
      const catchY = s.h - 70
      const keep: Drop[] = []
      for (const d of s.drops) {
        d.y += speed * dt * (d.pts < 0 ? 1.1 : 1)
        if (d.y > catchY - 20 && d.y < catchY + 30 && Math.abs(d.x - s.x) < 11) {
          if (d.pts > 0) {
            s.score += d.pts
            sfx.good()
            s.pops.push({ id: d.id, x: d.x, y: catchY - 40, text: `+${d.pts}`, good: true })
          } else {
            s.lives--
            s.hurt = 0.6
            sfx.bad()
            buzz(90)
            s.pops.push({ id: d.id, x: d.x, y: catchY - 40, text: 'Ui!', good: false })
          }
          continue
        }
        if (d.y < s.h + 40) keep.push(d)
      }
      s.drops = keep
      s.pops.forEach((p) => (p.y -= 40 * dt))
      s.pops = s.pops.filter((p) => p.y > catchY - 110)
      s.hurt = Math.max(0, s.hurt - dt)
      if (s.lives <= 0) {
        setIsBest(saveResult('catch', 'catch', s.score))
        setPhase('end')
        return
      }
      force((n) => n + 1)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [phase])

  const move = (clientX: number) => {
    const r = area.current?.getBoundingClientRect()
    if (!r) return
    g.current.x = Math.max(8, Math.min(92, ((clientX - r.left) / r.width) * 100))
  }

  if (phase === 'intro')
    return (
      <Intro
        pose="star-cloud"
        rules={
          <>
            Kéo ngón tay qua lại để Bông hứng đồ rơi: ⭐ +1, 🍓 +2, 💖 +3.
            <br />
            Né mây sấm 🌩️ nha, trúng 3 lần là hết lượt!
          </>
        }
        onStart={start}
        best={store.best.catch !== undefined ? `${store.best.catch} điểm` : undefined}
      />
    )
  if (phase === 'end')
    return (
      <Result
        score={`${g.current.score} điểm`}
        detail={`Hứng được trong ${Math.round(g.current.t)} giây`}
        isBest={isBest}
        best={`${store.best.catch} điểm`}
        good={g.current.score >= 40}
        onAgain={start}
      />
    )
  const s = g.current
  return (
    <div>
      <Hud
        items={[
          { label: 'Điểm', value: s.score },
          { label: 'Mạng', value: '♥'.repeat(Math.max(0, s.lives)) + '♡'.repeat(LIVES - Math.max(0, s.lives)), tone: 'warn' },
        ]}
      />
      <div
        ref={area}
        className="relative h-[440px] touch-none overflow-hidden rounded-[28px] select-none"
        style={{ background: 'linear-gradient(180deg, #2B2350 0%, #5B4A8F 55%, #F6B8CF 100%)' }}
        onPointerDown={(e) => move(e.clientX)}
        onPointerMove={(e) => (e.buttons || e.pointerType === 'touch') && move(e.clientX)}
      >
        {/* sao nền lấp lánh */}
        {[12, 30, 55, 72, 88, 20, 64, 44].map((x, i) => (
          <span key={i} className="twinkle-slow absolute text-[10px] text-white/70" style={{ left: `${x}%`, top: `${8 + ((i * 37) % 50)}%`, animationDelay: `${i * 0.4}s` }}>
            ✦
          </span>
        ))}
        {/* mặt đất mây */}
        <div className="absolute inset-x-0 bottom-0 h-10" style={{ background: 'radial-gradient(60% 100% at 50% 100%, #fff 60%, transparent 61%), radial-gradient(40% 90% at 10% 100%, #fff 60%, transparent 61%), radial-gradient(40% 90% at 90% 100%, #fff 60%, transparent 61%)', opacity: 0.85 }} />
        {s.drops.map((d) => (
          <span
            key={d.id}
            className="absolute text-[30px] leading-none"
            style={{ left: `${d.x}%`, top: d.y, transform: `translate(-50%, 0) rotate(${d.spin + d.y * 0.2}deg)`, filter: d.pts > 0 ? 'drop-shadow(0 0 6px rgba(255,230,150,0.8))' : 'none' }}
          >
            {d.e}
          </span>
        ))}
        {s.pops.map((p) => (
          <span key={`p${p.id}`} className="absolute text-lg font-extrabold" style={{ left: `${p.x}%`, top: p.y, transform: 'translateX(-50%)', color: p.good ? '#FFE08A' : '#FF9AAE' }}>
            {p.text}
          </span>
        ))}
        <div
          className="absolute bottom-3"
          style={{ left: `${s.x}%`, transform: `translateX(-50%) ${s.hurt ? 'rotate(-8deg)' : ''}`, transition: 'left 60ms linear', opacity: s.hurt && Math.floor(s.hurt * 10) % 2 ? 0.5 : 1 }}
        >
          <Bong pose={s.hurt ? 'sad-hug' : 'happy-jump'} size={72} wear={null} />
        </div>
      </div>
      <p className="mt-2 text-center text-[13px] font-semibold text-ink-soft">Chạm hoặc kéo ngón tay để di chuyển Bông</p>
    </div>
  )
}
