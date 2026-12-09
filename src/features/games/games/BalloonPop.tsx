/** Bong bóng tính: bóng bay lên mang số, chỉ chọc bóng đúng yêu cầu (số chẵn, chia hết cho 3…). Yêu cầu đổi liên tục. */
import { useEffect, useRef, useState } from 'react'
import { Hud, Intro, Result, buzz, rand, saveResult, sfx, useGameStore } from '../kit'

const LIVES = 3
const COLORS = ['#FF9EBB', '#FFD36E', '#9FD8FF', '#B9A3F0', '#8FE0B8', '#FFB38A']

interface Rule {
  text: string
  ok: (n: number) => boolean
  gen: () => number
}
const RULES: Rule[] = [
  { text: 'Chọc bóng số CHẴN', ok: (n) => n % 2 === 0, gen: () => rand(1, 40) },
  { text: 'Chọc bóng số LẺ', ok: (n) => n % 2 === 1, gen: () => rand(1, 40) },
  { text: 'Chọc bóng CHIA HẾT CHO 3', ok: (n) => n % 3 === 0, gen: () => rand(1, 45) },
  { text: 'Chọc bóng CHIA HẾT CHO 5', ok: (n) => n % 5 === 0, gen: () => (Math.random() < 0.4 ? rand(1, 10) * 5 : rand(1, 50)) },
  { text: 'Chọc bóng LỚN HƠN 50', ok: (n) => n > 50, gen: () => rand(20, 85) },
  { text: 'Chọc bóng NHỎ HƠN 20', ok: (n) => n < 20, gen: () => rand(5, 40) },
  { text: 'Chọc bóng có tổng 2 chữ số = 9', ok: (n) => Math.floor(n / 10) + (n % 10) === 9, gen: () => (Math.random() < 0.4 ? [18, 27, 36, 45, 54, 63, 72, 81][rand(0, 7)] : rand(10, 89)) },
  { text: 'Chọc bóng SỐ TRÒN CHỤC', ok: (n) => n % 10 === 0, gen: () => (Math.random() < 0.4 ? rand(1, 9) * 10 : rand(11, 99)) },
]

interface Balloon {
  id: number
  x: number // %
  y: number // px từ dưới lên
  n: number
  c: string
  sway: number
  speed: number
  popped?: number // thời điểm nổ
  good?: boolean
}

export default function BalloonPop() {
  const store = useGameStore()
  const [phase, setPhase] = useState<'intro' | 'play' | 'end'>('intro')
  const [, force] = useState(0)
  const [isBest, setIsBest] = useState(false)
  const area = useRef<HTMLDivElement>(null)
  const g = useRef({ balloons: [] as Balloon[], rule: RULES[0], score: 0, lives: LIVES, t: 0, next: 0, id: 0, hitsInRule: 0, ruleFlash: 0 })

  const start = () => {
    g.current = { balloons: [], rule: RULES[rand(0, 1)], score: 0, lives: LIVES, t: 0, next: 0, id: 0, hitsInRule: 0, ruleFlash: 1.2 }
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
      const h = area.current?.clientHeight ?? 460
      s.t += dt
      s.ruleFlash = Math.max(0, s.ruleFlash - dt)
      s.next -= dt
      if (s.next <= 0) {
        // khoảng 45% bóng đúng yêu cầu
        let n = s.rule.gen()
        for (let k = 0; k < 6 && Math.random() < 0.45 && !s.rule.ok(n); k++) n = s.rule.gen()
        s.balloons.push({ id: s.id++, x: 10 + Math.random() * 80, y: -80, n, c: COLORS[rand(0, COLORS.length - 1)], sway: Math.random() * Math.PI * 2, speed: 70 + Math.random() * 30 + Math.min(90, s.t * 2.2) })
        s.next = Math.max(0.45, 1.05 - s.t * 0.01)
      }
      for (const b of s.balloons) if (!b.popped) b.y += b.speed * dt
      s.balloons = s.balloons.filter((b) => (b.popped ? s.t - b.popped < 0.35 : b.y < h + 20))
      force((x) => x + 1)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [phase])

  const pop = (b: Balloon) => {
    const s = g.current
    if (b.popped || phase !== 'play') return
    b.popped = s.t
    b.good = s.rule.ok(b.n)
    if (b.good) {
      sfx.good()
      s.score++
      s.hitsInRule++
      if (s.hitsInRule >= 5) {
        // đổi yêu cầu
        let r = RULES[rand(0, RULES.length - 1)]
        while (r === s.rule) r = RULES[rand(0, RULES.length - 1)]
        s.rule = r
        s.hitsInRule = 0
        s.ruleFlash = 1.2
        sfx.win()
      }
    } else {
      sfx.bad()
      buzz(90)
      s.lives--
      if (s.lives <= 0) {
        setIsBest(saveResult('balloon', 'balloon', s.score))
        setTimeout(() => setPhase('end'), 400)
      }
    }
  }

  if (phase === 'intro')
    return (
      <Intro
        pose="happy-jump"
        rules={
          <>
            Bóng bay lên mang theo số. Nhìn yêu cầu phía trên rồi chỉ chọc bóng đúng thôi nha 🎈
            <br />
            Cứ 5 bóng đúng là Bông đổi yêu cầu. Chọc nhầm 3 lần là hết lượt!
          </>
        }
        onStart={start}
        best={store.best.balloon !== undefined ? `${store.best.balloon} bóng` : undefined}
      />
    )
  if (phase === 'end')
    return (
      <Result
        score={`${g.current.score} bóng`}
        detail={`Chơi được ${Math.round(g.current.t)} giây`}
        isBest={isBest}
        best={`${store.best.balloon} bóng`}
        good={g.current.score >= 20}
        onAgain={start}
      />
    )
  const s = g.current
  return (
    <div>
      <Hud
        items={[
          { label: 'Đúng', value: s.score, tone: 'ok' },
          { label: 'Mạng', value: '♥'.repeat(Math.max(0, s.lives)) + '♡'.repeat(LIVES - Math.max(0, s.lives)), tone: 'warn' },
        ]}
      />
      <div
        className={`mb-2 rounded-2xl px-3 py-2.5 text-center text-[16px] font-extrabold transition-all ${s.ruleFlash ? 'scale-105 bg-warn-soft' : 'bg-lilac-soft'}`}
      >
        🎯 {s.rule.text}
      </div>
      <div ref={area} className="relative h-[460px] touch-manipulation overflow-hidden rounded-[28px] select-none" style={{ background: 'linear-gradient(180deg, #BFE6FF 0%, #E3F4FF 60%, #FFF1F6 100%)' }}>
        <span className="absolute top-6 left-6 text-3xl opacity-90">☁️</span>
        <span className="absolute top-24 right-6 text-2xl opacity-80">☁️</span>
        <span className="absolute top-52 left-1/3 text-xl opacity-60">☁️</span>
        {s.balloons.map((b) => {
          const x = b.x + Math.sin(s.t * 1.6 + b.sway) * 2.5
          if (b.popped)
            return (
              <span key={b.id} className="pointer-events-none absolute text-3xl font-extrabold" style={{ left: `${x}%`, bottom: b.y + 30, transform: `translateX(-50%) scale(${1 + (s.t - b.popped) * 3})`, opacity: 1 - (s.t - b.popped) / 0.35, color: b.good ? '#3FB37F' : '#EF5B73' }}>
                {b.good ? '✦' : '✕'}
              </span>
            )
          return (
            <button key={b.id} className="absolute" style={{ left: `${x}%`, bottom: b.y, transform: 'translateX(-50%)' }} onPointerDown={() => pop(b)} aria-label={`Bóng số ${b.n}`}>
              <svg width="66" height="96" viewBox="0 0 66 96">
                <path d="M33 74 Q30 84 35 94" stroke="#9A8BA3" strokeWidth="1.5" fill="none" />
                <ellipse cx="33" cy="36" rx="28" ry="33" fill={b.c} />
                <ellipse cx="22" cy="22" rx="7" ry="10" fill="#fff" opacity="0.45" transform="rotate(-20 22 22)" />
                <path d="M28 68 L38 68 L33 75 Z" fill={b.c} />
                <text x="33" y="44" textAnchor="middle" fontSize="24" fontWeight="800" fill="#4A3B52" fontFamily="Nunito, sans-serif">
                  {b.n}
                </text>
              </svg>
            </button>
          )
        })}
      </div>
    </div>
  )
}
