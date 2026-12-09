import { useLocation } from 'react-router-dom'
/**
 * Lớp trang trí phủ cả app theo dịp lễ: dây trang trí trên đầu màn hình + hiệu ứng rơi/bay.
 * Không chặn bấm (pointer-events: none). Máy bật "giảm chuyển động" thì chỉ hiện dây trang trí.
 */
import { useEffect, useMemo, type CSSProperties, type ReactNode } from 'react'
import type { Settings } from '../../db/settings'
import { byId, holidayOn, setCurrentHoliday, useCurrentHoliday, type HolidayId } from './holidays'
import { heartPath } from '../../components/BongWear'

/** Chọn dịp lễ theo Cài đặt + ngày hôm nay, báo cho cả app. Đặt 1 lần ở App. */
export function useHolidaySync(s: Settings | undefined) {
  useEffect(() => {
    if (!s) return
    const pick = () => {
      const h = s.holiday === 'off' ? null : s.holiday === 'auto' || !s.holiday ? holidayOn(new Date(), s.birthday) : byId(s.holiday)
      setCurrentHoliday(h, s.holidayFx !== false)
    }
    pick()
    const t = setInterval(pick, 30 * 60_000)
    return () => clearInterval(t)
  }, [s?.holiday, s?.holidayFx, s?.birthday, s])
}

/* ---------- số ngẫu nhiên cố định theo hạt giống (để hạt không nhảy khi vẽ lại) ---------- */
function rng(seed: number) {
  return () => {
    seed = (seed * 9301 + 49297) % 233280
    return seed / 233280
  }
}

/* ---------- hình các hạt ---------- */
const Snow = ({ s }: { s: number }) =>
  s > 13 ? (
    <svg viewBox="-10 -10 20 20" width={s} height={s}>
      <g stroke="#fff" strokeWidth={1.6} strokeLinecap="round">
        {[0, 60, 120].map((r) => (
          <g key={r} transform={`rotate(${r})`}>
            <path d="M0 -8 V8" />
            <path d="M-2.5 -5.5 L0 -3.5 L2.5 -5.5 M-2.5 5.5 L0 3.5 L2.5 5.5" fill="none" />
          </g>
        ))}
      </g>
    </svg>
  ) : (
    <span className="block rounded-full bg-white" style={{ width: s, height: s }} />
  )

const Petal = ({ s, c }: { s: number; c: string }) => (
  <svg viewBox="0 0 20 20" width={s} height={s}>
    <path d="M10 1 C16 5 17 12 10 19 C3 12 4 5 10 1Z" fill={c} opacity={0.92} />
    <path d="M10 4 C11 9 11 13 10 17" stroke="#fff" strokeOpacity={0.5} strokeWidth={1} fill="none" />
  </svg>
)

const Blossom = ({ s, c, center }: { s: number; c: string; center: string }) => (
  <svg viewBox="-10 -10 20 20" width={s} height={s}>
    {[0, 72, 144, 216, 288].map((a) => (
      <ellipse key={a} cx={0} cy={-5} rx={3.6} ry={5} fill={c} transform={`rotate(${a})`} />
    ))}
    <circle r={2.6} fill={center} />
  </svg>
)

const Heart = ({ s, c }: { s: number; c: string }) => (
  <svg viewBox="-12 -12 24 24" width={s} height={s}>
    <path d={heartPath(0, 0, 9)} fill={c} />
    <path d="M-5 -5 q2 -3 5 -2" stroke="#fff" strokeWidth={1.6} fill="none" opacity={0.6} strokeLinecap="round" />
  </svg>
)

const Confetti = ({ s, c, round }: { s: number; c: string; round: boolean }) =>
  round ? <span className="block rounded-full" style={{ width: s * 0.6, height: s * 0.6, background: c }} /> : <span className="block rounded-[2px]" style={{ width: s * 0.45, height: s, background: c }} />

const Balloon = ({ s, c }: { s: number; c: string }) => (
  <svg viewBox="0 0 30 50" width={s} height={s * 1.66}>
    <ellipse cx={15} cy={14} rx={12} ry={14} fill={c} />
    <ellipse cx={10} cy={9} rx={3} ry={5} fill="#fff" opacity={0.45} />
    <path d="M13 28 h4 l-2 3z" fill={c} />
    <path d="M15 31 q-4 6 0 10 q4 4 0 9" stroke="#C9B8D8" strokeWidth={1} fill="none" />
  </svg>
)

const Bat = ({ s }: { s: number }) => (
  <svg viewBox="0 0 40 20" width={s * 1.8} height={s * 0.9} className="bat-flap">
    <path d="M20 8 C16 2 10 2 2 6 C7 8 8 12 10 14 C12 11 15 11 17 13 Q20 10 23 13 C25 11 28 11 30 14 C32 12 33 8 38 6 C30 2 24 2 20 8Z" fill="#4A3566" />
    <circle cx={18.5} cy={8} r={0.9} fill="#FFD86B" />
    <circle cx={21.5} cy={8} r={0.9} fill="#FFD86B" />
  </svg>
)

const Twinkle = ({ s, c }: { s: number; c: string }) => (
  <svg viewBox="-10 -10 20 20" width={s} height={s}>
    <path d="M0 -9 L2 -2 L9 0 L2 2 L0 9 L-2 2 L-9 0 L-2 -2Z" fill={c} />
  </svg>
)

const MiniLantern = ({ s }: { s: number }) => (
  <svg viewBox="0 0 24 36" width={s} height={s * 1.5}>
    <rect x={9} y={1} width={6} height={3} rx={1} fill="#C98A2E" />
    <ellipse cx={12} cy={16} rx={10} ry={12} fill="#F25C54" />
    <path d="M4 16 Q12 9 20 16 M4 16 Q12 23 20 16" stroke="#FFB4A0" strokeWidth={1} fill="none" />
    <ellipse cx={12} cy={16} rx={5} ry={7} fill="#FFD86B" opacity={0.6} />
    <rect x={9} y={27} width={6} height={3} rx={1} fill="#C98A2E" />
    <path d="M12 30 v5" stroke="#F2C94C" strokeWidth={2} />
  </svg>
)

/* ---------- pháo hoa ---------- */
function Firework({ x, y, c, delay }: { x: string; y: string; c: string; delay: number }) {
  return (
    <span className="fx-burst absolute" style={{ left: x, top: y, animationDelay: `${delay}s`, color: c } as CSSProperties}>
      <svg viewBox="-50 -50 100 100" width={110} height={110}>
        {Array.from({ length: 14 }, (_, i) => (
          <g key={i} transform={`rotate(${(360 / 14) * i})`}>
            <path d="M0 -14 L0 -40" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" />
            <circle cx={0} cy={-44} r={2.6} fill="currentColor" />
          </g>
        ))}
        <circle r={5} fill="#fff" />
      </svg>
    </span>
  )
}

interface P {
  key: number
  style: CSSProperties
  cls: string
  node: ReactNode
}

function particles(id: HolidayId, reduce: boolean): P[] {
  const r = rng(id.length * 97 + id.charCodeAt(0))
  const make = (n: number, cls: string, node: (i: number, size: number) => ReactNode, size: [number, number], dur: [number, number]): P[] =>
    Array.from({ length: reduce ? Math.ceil(n / 3) : n }, (_, i) => {
      const s = size[0] + r() * (size[1] - size[0])
      const d = dur[0] + r() * (dur[1] - dur[0])
      return {
        key: i,
        cls,
        node: node(i, s),
        style: {
          left: `${r() * 100}%`,
          top: cls === 'fx-twinkle' ? `${r() * 70}%` : cls === 'fx-fly' ? `${6 + r() * 40}%` : undefined,
          animationDuration: `${d}s`,
          animationDelay: `${-r() * d}s`,
          '--drift': `${(r() - 0.5) * 120}px`,
          '--spin': `${(r() > 0.5 ? 1 : -1) * (180 + r() * 360)}deg`,
          opacity: 0.55 + r() * 0.45,
        } as CSSProperties,
      }
    })
  const pick = <T,>(arr: T[], i: number) => arr[i % arr.length]
  switch (id) {
    case 'noel':
      return make(38, 'fx-fall fx-snow', (_, s) => <Snow s={s} />, [4, 18], [9, 18])
    case 'tet':
      return [
        ...make(14, 'fx-fall fx-spin', (i, s) => <Blossom s={s} c={pick(['#FFD23F', '#FFDE59'], i)} center="#F59E0B" />, [12, 20], [10, 17]),
        ...make(12, 'fx-fall fx-spin', (i, s) => <Petal s={s} c={pick(['#FFB3C7', '#FF9DB8', '#FFD23F'], i)} />, [9, 15], [9, 15]),
      ]
    case 'newyear':
      return make(34, 'fx-fall fx-spin', (i, s) => <Confetti s={s} c={pick(['#FFD86B', '#F28DB2', '#9FC5F0', '#B9A3F0', '#8FD3B6', '#F6A04D'], i)} round={i % 4 === 0} />, [8, 14], [6, 11])
    case 'valentine':
      return make(18, 'fx-rise', (i, s) => <Heart s={s} c={pick(['#FF8FB1', '#F25C8A', '#FFC2D4', '#E2779F'], i)} />, [12, 26], [9, 16])
    case 'women':
    case 'vnwomen':
      return [
        ...make(16, 'fx-fall fx-spin', (i, s) => <Petal s={s} c={pick(['#FFB5C8', '#C9B8F5', '#FF8FB1', '#FFD0DD'], i)} />, [10, 16], [9, 16]),
        ...make(6, 'fx-fall fx-spin', (i, s) => <Blossom s={s} c={pick(['#FFB5C8', '#C9B8F5'], i)} center="#FFD86B" />, [14, 20], [12, 18]),
      ]
    case 'midautumn':
      return [
        ...make(18, 'fx-twinkle', (i, s) => <Twinkle s={s} c={pick(['#FFE08A', '#FFF3C4', '#FFD86B'], i)} />, [6, 13], [2.2, 4.5]),
        ...make(5, 'fx-rise fx-slow', (_, s) => <MiniLantern s={s} />, [14, 20], [18, 28]),
      ]
    case 'halloween':
      return [
        ...make(5, 'fx-fly', (_, s) => <Bat s={s} />, [16, 24], [12, 20]),
        ...make(12, 'fx-twinkle', (i, s) => <Twinkle s={s} c={pick(['#FFD86B', '#C9B8F5'], i)} />, [5, 10], [2.5, 5]),
        ...make(8, 'fx-fall fx-spin', (i, s) => <Petal s={s} c={pick(['#F6A04D', '#B9A3F0'], i)} />, [9, 14], [10, 16]),
      ]
    case 'birthday':
      return [
        ...make(7, 'fx-rise fx-slow', (i, s) => <Balloon s={s} c={pick(['#FFB5C8', '#C9B8F5', '#FFD86B', '#9FC5F0', '#8FD3B6'], i)} />, [18, 26], [14, 22]),
        ...make(22, 'fx-fall fx-spin', (i, s) => <Confetti s={s} c={pick(['#FFD86B', '#F28DB2', '#9FC5F0', '#B9A3F0', '#8FD3B6'], i)} round={i % 3 === 0} />, [7, 12], [7, 12]),
      ]
  }
}

/* ---------- dây trang trí trên đầu màn hình ---------- */
function Garland({ id }: { id: HolidayId }) {
  const W = 400
  const wave = (y: number, amp: number, n: number) => {
    let d = `M0 ${y}`
    const step = W / n
    for (let i = 0; i < n; i++) d += ` Q${i * step + step / 2} ${y + amp} ${(i + 1) * step} ${y}`
    return d
  }
  /** k điểm nằm đúng trên dây sóng (đường cong Q: y = y0 + 2t(1-t)·amp) */
  const along = (y: number, amp: number, n: number, k: number) =>
    Array.from({ length: k }, (_, i) => {
      const x = ((i + 0.5) / k) * W
      const step = W / n
      const t = (x % step) / step
      return [x, y + 2 * t * (1 - t) * amp] as const
    })
  const svg = (h: number, children: ReactNode) => (
    <svg viewBox={`0 0 ${W} ${h}`} preserveAspectRatio="xMidYMin slice" className="block w-full" style={{ height: h * 0.9 }}>
      {children}
    </svg>
  )
  switch (id) {
    case 'noel': {
      const bulbs = along(4, 16, 5, 16)
      const cols = ['#F25C54', '#FFD86B', '#4FB477', '#6EA8FF', '#F28DB2']
      return svg(
        34,
        <>
          <path d={wave(4, 16, 5)} stroke="#3D6B4F" strokeWidth={2.2} fill="none" />
          {bulbs.map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              <rect x={-2.5} y={-1} width={5} height={4} rx={1} fill="#5A6B5E" />
              <ellipse cx={0} cy={9} rx={4.6} ry={7} fill={cols[i % 5]} className="blink" style={{ animationDelay: `${(i % 3) * 0.5}s`, color: cols[i % 5] }} />
              <ellipse cx={-1.4} cy={6.5} rx={1.2} ry={2.2} fill="#fff" opacity={0.6} />
            </g>
          ))}
        </>,
      )
    }
    case 'tet':
    case 'midautumn': {
      const lantern = (x: number, len: number, c: string, i: number) => (
        <g key={x} className="sway" style={{ transformOrigin: `${x}px 0px`, animationDelay: `${i * 0.6}s` }}>
          <path d={`M${x} 0 V${len}`} stroke="#B8862F" strokeWidth={1.4} />
          <rect x={x - 6} y={len} width={12} height={4} rx={1.5} fill="#E0A93B" />
          <ellipse cx={x} cy={len + 17} rx={15} ry={14} fill={c} />
          <path d={`M${x - 15} ${len + 17} Q${x} ${len + 7} ${x + 15} ${len + 17} M${x - 15} ${len + 17} Q${x} ${len + 27} ${x + 15} ${len + 17}`} stroke="#FFD86B" strokeOpacity={0.55} strokeWidth={1.2} fill="none" />
          <path d={`M${x} ${len + 3} V${len + 31}`} stroke="#FFD86B" strokeOpacity={0.45} strokeWidth={1.2} />
          <ellipse cx={x - 5} cy={len + 12} rx={3} ry={5} fill="#fff" opacity={0.25} />
          <rect x={x - 6} y={len + 30} width={12} height={4} rx={1.5} fill="#E0A93B" />
          <path d={`M${x - 3} ${len + 34} v10 M${x} ${len + 34} v13 M${x + 3} ${len + 34} v10`} stroke="#F2C94C" strokeWidth={1.4} />
        </g>
      )
      const items = id === 'tet' ? [lantern(26, 10, '#E0393E', 0), lantern(62, 2, '#E0393E', 1), lantern(338, 2, '#E0393E', 2), lantern(374, 10, '#E0393E', 3)] : [lantern(30, 6, '#F25C54', 0), lantern(80, 0, '#F6A04D', 1), lantern(320, 0, '#F6A04D', 2), lantern(370, 6, '#F25C54', 3)]
      return svg(
        60,
        <>
          {id === 'tet' && (
            <g>
              <path d="M150 2 q30 10 50 6 q30 -6 50 4" stroke="#7A4B2A" strokeWidth={2} fill="none" />
              {[160, 182, 204, 228, 246].map((x, i) => (
                <g key={x} transform={`translate(${x} ${6 + (i % 2) * 3})`}>
                  {[0, 72, 144, 216, 288].map((a) => (
                    <ellipse key={a} cx={0} cy={-3.6} rx={2.6} ry={3.6} fill="#FFD23F" transform={`rotate(${a})`} />
                  ))}
                  <circle r={1.8} fill="#F59E0B" />
                </g>
              ))}
            </g>
          )}
          {items}
        </>,
      )
    }
    case 'valentine': {
      return svg(
        44,
        <>
          <path d={wave(3, 8, 4)} stroke="#E2779F" strokeWidth={1.4} fill="none" />
          {Array.from({ length: 11 }, (_, i) => {
            const x = 18 + i * 36.4
            const len = 8 + ((i * 7) % 4) * 6
            return (
              <g key={i} className="sway" style={{ transformOrigin: `${x}px 4px`, animationDelay: `${i * 0.3}s` }}>
                <path d={`M${x} 5 V${len}`} stroke="#E2779F" strokeWidth={1} />
                <path d={heartPath(x, len + 7, 7)} fill={['#F25C8A', '#FF8FB1', '#FFC2D4'][i % 3]} />
              </g>
            )
          })}
        </>,
      )
    }
    case 'women':
    case 'vnwomen': {
      const fl = along(3, 12, 4, 14)
      return svg(
        32,
        <>
          <path d={wave(3, 12, 4)} stroke="#7CC58E" strokeWidth={2.4} fill="none" />
          {fl.map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y + 3}) rotate(${i * 25})`}>
              <path d="M-9 2 q4 -6 9 -2 q-4 6 -9 2z" fill="#8FD3B6" />
              {[0, 72, 144, 216, 288].map((a) => (
                <ellipse key={a} cx={0} cy={-4.4} rx={3.2} ry={4.4} fill={['#FFB5C8', '#C9B8F5', '#FF8FB1', '#FFD86B'][i % 4]} transform={`rotate(${a})`} />
              ))}
              <circle r={2.2} fill="#FFF3B0" />
            </g>
          ))}
        </>,
      )
    }
    case 'newyear':
    case 'birthday':
    case 'halloween': {
      const cols =
        id === 'halloween' ? ['#F6A04D', '#6B4BA8', '#3D2E52'] : id === 'newyear' ? ['#FFD86B', '#2E3A6E', '#F28DB2', '#C9B8F5'] : ['#FFB5C8', '#C9B8F5', '#FFD86B', '#9FC5F0', '#8FD3B6']
      const n = 13
      return svg(
        id === 'halloween' ? 64 : 34,
        <>
          <path d={wave(3, 10, 3)} stroke="#B9A3C8" strokeWidth={1.4} fill="none" />
          {Array.from({ length: n }, (_, i) => {
            const x0 = (i / n) * W + 3
            const x1 = ((i + 1) / n) * W - 3
            const yy = (x: number) => 3 + 10 * 0.75 * Math.sin(((x % (W / 3)) / (W / 3)) * Math.PI)
            return <path key={i} d={`M${x0} ${yy(x0)} L${x1} ${yy(x1)} L${(x0 + x1) / 2} ${yy((x0 + x1) / 2) + 20} Z`} fill={cols[i % cols.length]} opacity={0.95} />
          })}
          {id === 'newyear' &&
            Array.from({ length: n }, (_, i) => <circle key={`s${i}`} cx={((i + 0.5) / n) * W} cy={13} r={1.6} fill="#fff" opacity={0.8} />)}
          {id === 'halloween' && (
            <g>
              {/* mạng nhện góc phải */}
              <g stroke="#9D8BB8" strokeWidth={1} fill="none" opacity={0.85}>
                {[0, 22, 45, 67, 90].map((a) => (
                  <path key={a} d={`M400 0 L${400 - 62 * Math.cos((a * Math.PI) / 180)} ${62 * Math.sin((a * Math.PI) / 180)}`} />
                ))}
                {[18, 34, 50].map((r) => (
                  <path key={r} d={`M${400 - r} 0 Q${400 - r * 0.8} ${r * 0.45} ${400 - r * 0.7} ${r * 0.7} Q${400 - r * 0.45} ${r * 0.8} 400 ${r}`} />
                ))}
              </g>
              <g className="bob-soft" style={{ transformOrigin: '360px 0px' }}>
                <path d="M360 0 V36" stroke="#9D8BB8" strokeWidth={1} />
                <ellipse cx={360} cy={42} rx={6} ry={7} fill="#3D2E52" />
                <g stroke="#3D2E52" strokeWidth={1.4} fill="none">
                  <path d="M355 40 l-6 -4 M355 43 l-7 0 M355 46 l-6 4 M365 40 l6 -4 M365 43 l7 0 M365 46 l6 4" />
                </g>
                <circle cx={358} cy={41} r={1.2} fill="#fff" />
                <circle cx={362} cy={41} r={1.2} fill="#fff" />
              </g>
            </g>
          )}
        </>,
      )
    }
  }
}

export default function HolidayLayer() {
  const { h, fx: fxOn } = useCurrentHoliday()
  // đang chơi game thì tạm tắt tuyết/hoa rơi cho khỏi rối mắt (dây trang trí vẫn giữ)
  const playing = useLocation().pathname.startsWith('/tro-choi/')
  const fx = fxOn && !playing
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const ps = useMemo(() => (h && fx ? particles(h.id, !!reduce) : []), [h, fx, reduce])
  // chừa chỗ trên đầu cho dây trang trí khỏi đè chữ
  useEffect(() => {
    const el = document.documentElement
    if (h) el.dataset.garland = ['tet', 'midautumn', 'halloween'].includes(h.id) ? 'tall' : 'short'
    else delete el.dataset.garland
    return () => {
      delete el.dataset.garland
    }
  }, [h])
  if (!h) return null
  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[35] mx-auto max-w-[480px]" style={{ paddingTop: 'env(safe-area-inset-top)' }} aria-hidden>
        <Garland id={h.id} />
      </div>
      {fx && !reduce && (
        <div className="pointer-events-none fixed inset-0 z-[30] mx-auto max-w-[480px] overflow-hidden" aria-hidden>
          {ps.map((p, idx) => (
            <span key={idx} className={`fx ${p.cls}`} style={p.style}>
              {p.node}
            </span>
          ))}
          {h.id === 'newyear' && (
            <>
              <Firework x="8%" y="14%" c="#FFD86B" delay={0} />
              <Firework x="58%" y="8%" c="#F28DB2" delay={1.3} />
              <Firework x="32%" y="26%" c="#9FC5F0" delay={2.4} />
              <Firework x="70%" y="30%" c="#B9A3F0" delay={3.4} />
            </>
          )}
        </div>
      )}
    </>
  )
}
