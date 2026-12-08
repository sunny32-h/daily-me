/**
 * Khung cảnh vẽ tay cho thiệp lễ trên màn Hôm nay (SVG 360×176).
 * Bông được đặt riêng bên ngoài (HTML) để dùng chung component Bong.
 */
import { useId, type ReactNode } from 'react'
import type { HolidayId } from './holidays'
import { heartPath } from '../../components/BongWear'

const W = 360
const H = 176

function rnd(seed: number) {
  return () => {
    seed = (seed * 9301 + 49297) % 233280
    return seed / 233280
  }
}

function starPts(cx: number, cy: number, r: number, inner = 0.45) {
  const p: string[] = []
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2
    const rr = i % 2 === 0 ? r : r * inner
    p.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`)
  }
  return p.join(' ')
}

function Flower({ x, y, r, c, center = '#FFD86B', rot = 0 }: { x: number; y: number; r: number; c: string; center?: string; rot?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx={0} cy={-r * 0.55} rx={r * 0.42} ry={r * 0.58} fill={c} transform={`rotate(${a})`} />
      ))}
      <circle r={r * 0.3} fill={center} />
    </g>
  )
}

/** Tuyết rơi bên trong thiệp */
function SceneSnow({ n = 26, seed = 7, color = '#fff' }: { n?: number; seed?: number; color?: string }) {
  const r = rnd(seed)
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const x = r() * W
        const s = 1 + r() * 2.4
        const d = 5 + r() * 7
        return <circle key={i} cx={x} cy={-6} r={s} fill={color} opacity={0.6 + r() * 0.4} className="scene-fall" style={{ animationDuration: `${d}s`, animationDelay: `${-r() * d}s` }} />
      })}
    </g>
  )
}

function Twinkles({ n, seed, color = '#FFF3C4', maxY = 90 }: { n: number; seed: number; color?: string; maxY?: number }) {
  const r = rnd(seed)
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const x = r() * W
        const y = 6 + r() * maxY
        const s = 1.6 + r() * 2.6
        return <polygon key={i} points={starPts(x, y, s * 1.6, 0.3)} fill={color} className="twinkle-slow" style={{ animationDelay: `${-r() * 3}s` }} />
      })}
    </g>
  )
}

/* ================= GIÁNG SINH ================= */
function ChristmasTree({ x, y, s = 1, id }: { x: number; y: number; s?: number; id: string }) {
  // gốc toạ độ: chân cây (giữa), cây cao ~150*s
  const tier = (top: number, bottom: number, half: number) => {
    const n = 5
    let d = `M0 ${top} L${half} ${bottom}`
    for (let i = n; i > 0; i--) {
      const x1 = half - ((n - i + 1) * 2 * half) / n
      const xm = half - ((n - i + 0.5) * 2 * half) / n
      d += ` Q${xm} ${bottom + 7} ${x1} ${bottom}`
    }
    return d + ' Z'
  }
  const balls: [number, number, string][] = [
    [-22, 100, '#F25C54'],
    [18, 104, '#FFD86B'],
    [-6, 80, '#6EA8FF'],
    [24, 70, '#F28DB2'],
    [-26, 64, '#FFD86B'],
    [4, 52, '#F25C54'],
    [-12, 36, '#B9A3F0'],
    [12, 30, '#6EA8FF'],
    [-34, 118, '#B9A3F0'],
    [36, 120, '#F25C54'],
    [2, 116, '#F28DB2'],
  ]
  const lights: [number, number][] = [
    [-30, 94],
    [-12, 98],
    [8, 92],
    [28, 86],
    [-20, 58],
    [0, 62],
    [20, 52],
    [-8, 26],
    [10, 40],
    [-40, 126],
    [-18, 130],
    [20, 128],
    [42, 124],
  ]
  return (
    <g transform={`translate(${x} ${y}) scale(${s}) translate(0 -150)`}>
      <defs>
        <linearGradient id={`${id}-tr`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3FA56C" />
          <stop offset="1" stopColor="#1F6B44" />
        </linearGradient>
        <radialGradient id={`${id}-st`}>
          <stop offset="0" stopColor="#FFF3B0" stopOpacity={0.95} />
          <stop offset="1" stopColor="#FFF3B0" stopOpacity={0} />
        </radialGradient>
      </defs>
      {/* thân cây + chậu */}
      <rect x={-7} y={134} width={14} height={14} fill="#8A5A3B" />
      <path d="M-18 144 h36 l-4 12 h-28z" fill="#C9304A" />
      <rect x={-20} y={142} width={40} height={5} rx={2} fill="#E84A5F" />
      {/* 4 tầng lá */}
      <path d={tier(78, 138, 52)} fill={`url(#${id}-tr)`} />
      <path d={tier(48, 108, 42)} fill={`url(#${id}-tr)`} />
      <path d={tier(22, 78, 32)} fill={`url(#${id}-tr)`} />
      <path d={tier(0, 48, 22)} fill={`url(#${id}-tr)`} />
      {/* tuyết đọng trên mép lá */}
      <g fill="#fff" opacity={0.9}>
        <path d="M-46 136 q8 -5 16 0 q8 -5 16 0 l-2 3 q-7 -3 -14 0 q-7 -3 -14 0z" />
        <path d="M14 136 q8 -5 16 0 q8 -5 16 0 l-2 3 q-7 -3 -14 0 q-7 -3 -14 0z" />
        <path d="M-36 106 q7 -4 14 0 q7 -4 14 0 l-2 3 q-6 -3 -12 0 q-6 -3 -12 0z" />
        <path d="M10 106 q7 -4 14 0 q7 -4 14 0 l-2 3 q-6 -3 -12 0 q-6 -3 -12 0z" />
        <path d="M-26 76 q6 -4 12 0 q6 -4 12 0 l-2 3 q-5 -3 -10 0 q-5 -3 -10 0z" />
        <path d="M6 76 q6 -4 12 0 q6 -4 12 0 l-2 3 q-5 -3 -10 0 q-5 -3 -10 0z" />
      </g>
      {/* dây kim tuyến vắt chéo */}
      <g fill="none" stroke="#FFD86B" strokeWidth={2.2} strokeDasharray="1 4" strokeLinecap="round">
        <path d="M-40 124 Q0 112 44 98" />
        <path d="M-32 92 Q0 80 34 68" />
        <path d="M-22 60 Q0 50 24 40" />
      </g>
      {/* quả châu */}
      {balls.map(([bx, by, c], i) => (
        <g key={i}>
          <circle cx={bx} cy={by} r={4.6} fill={c} />
          <circle cx={bx - 1.5} cy={by - 1.6} r={1.4} fill="#fff" opacity={0.7} />
        </g>
      ))}
      {/* đèn nháy */}
      {lights.map(([lx, ly], i) => (
        <circle key={`l${i}`} cx={lx} cy={ly} r={2} fill={['#FFF3B0', '#FFB5C8', '#B9E4F7'][i % 3]} className="blink" style={{ animationDelay: `${(i % 4) * 0.4}s`, color: '#FFF3B0' }} />
      ))}
      {/* ngôi sao trên đỉnh */}
      <circle cx={0} cy={-4} r={20} fill={`url(#${id}-st)`} className="glow-pulse" />
      <polygon points={starPts(0, -4, 11)} fill="#FFD86B" stroke="#F2B84B" strokeWidth={1.5} strokeLinejoin="round" />
    </g>
  )
}

function Gift({ x, y, w, h, c, r }: { x: number; y: number; w: number; h: number; c: string; r: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={2} fill={c} />
      <rect x={x - 2} y={y - 5} width={w + 4} height={7} rx={2} fill={c} stroke="rgba(0,0,0,0.08)" />
      <rect x={x + w / 2 - 3} y={y - 5} width={6} height={h + 5} fill={r} />
      <path d={`M${x + w / 2} ${y - 5} q-10 -10 -12 -2 q2 5 12 2 q10 -10 12 -2 q-2 5 -12 2`} fill={r} />
    </g>
  )
}

function Noel({ id }: { id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#24305E" />
          <stop offset="1" stopColor="#4C5FA3" />
        </linearGradient>
        <radialGradient id={`${id}-moon`}>
          <stop offset="0" stopColor="#FFF8E1" />
          <stop offset="1" stopColor="#FFF8E1" stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      <Twinkles n={18} seed={3} maxY={80} />
      <circle cx={322} cy={30} r={30} fill={`url(#${id}-moon)`} />
      <circle cx={322} cy={30} r={13} fill="#FFF6D8" />
      {/* đồi tuyết */}
      <path d={`M0 140 Q80 118 170 136 T${W} 128 V${H} H0Z`} fill="#E8EEFF" />
      <path d={`M0 154 Q100 138 210 152 T${W} 146 V${H} H0Z`} fill="#fff" />
      {/* nhà nhỏ phía xa */}
      <g transform="translate(36 120)">
        <rect x={0} y={4} width={26} height={18} fill="#8B5E83" />
        <path d="M-4 6 L13 -8 L30 6Z" fill="#fff" />
        <rect x={10} y={10} width={7} height={7} fill="#FFD86B" className="glow-pulse" />
      </g>
      <ChristmasTree x={262} y={160} s={0.98} id={id} />
      <Gift x={210} y={146} w={22} h={16} c="#F28DB2" r="#FFF3B0" />
      <Gift x={300} y={150} w={20} h={13} c="#B9A3F0" r="#fff" />
      <Gift x={322} y={144} w={18} h={19} c="#E84A5F" r="#8FD3B6" />
      <SceneSnow n={30} seed={11} />
    </>
  )
}

/* ================= TẾT ================= */
function Tet({ id }: { id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#B5121B" />
          <stop offset="1" stopColor="#E2443A" />
        </linearGradient>
        <pattern id={`${id}-pt`} width={36} height={36} patternUnits="userSpaceOnUse">
          <circle cx={18} cy={18} r={9} fill="none" stroke="#FFD23F" strokeOpacity={0.12} strokeWidth={1.5} />
          <circle cx={0} cy={0} r={4} fill="#FFD23F" fillOpacity={0.08} />
          <circle cx={36} cy={36} r={4} fill="#FFD23F" fillOpacity={0.08} />
        </pattern>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-bg)`} />
      <rect width={W} height={H} fill={`url(#${id}-pt)`} />
      {/* cành mai từ góc phải trên */}
      <g>
        <path d="M360 0 C330 18 318 30 290 40 M318 28 C312 48 300 58 284 66 M330 18 C340 40 342 52 336 70" stroke="#6B3E22" strokeWidth={3} fill="none" strokeLinecap="round" />
        {[
          [292, 40, 9],
          [304, 32, 7],
          [284, 66, 8],
          [300, 56, 7],
          [336, 70, 8],
          [340, 50, 7],
          [326, 22, 6],
          [346, 10, 7],
        ].map(([x, y, r], i) => (
          <Flower key={i} x={x} y={y} r={r} c={i % 2 ? '#FFDE59' : '#FFD23F'} center="#F59E0B" rot={i * 23} />
        ))}
        {[
          [312, 44],
          [292, 52],
          [334, 38],
        ].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={2.6} fill="#FFE9A8" />
        ))}
      </g>
      {/* đèn lồng treo */}
      {[
        [232, 16],
        [262, 34],
      ].map(([x, len], i) => (
        <g key={x} className="sway" style={{ transformOrigin: `${x}px 0px`, animationDelay: `${i * 0.7}s` }}>
          <path d={`M${x} 0 V${len}`} stroke="#FFD23F" strokeWidth={1.4} />
          <rect x={x - 7} y={len} width={14} height={4} rx={1.5} fill="#F2B84B" />
          <ellipse cx={x} cy={len + 18} rx={17} ry={15} fill="#F43F3F" stroke="#FFD23F" strokeWidth={1.2} />
          <path d={`M${x - 17} ${len + 18} Q${x} ${len + 6} ${x + 17} ${len + 18} M${x - 17} ${len + 18} Q${x} ${len + 30} ${x + 17} ${len + 18}`} stroke="#FFD23F" strokeOpacity={0.6} fill="none" />
          <text x={x} y={len + 23} fontSize={13} textAnchor="middle" fill="#FFD23F" fontWeight={800} fontFamily="serif">
            福
          </text>
          <rect x={x - 7} y={len + 32} width={14} height={4} rx={1.5} fill="#F2B84B" />
          <path d={`M${x - 3} ${len + 36} v11 M${x} ${len + 36} v14 M${x + 3} ${len + 36} v11`} stroke="#FFD23F" strokeWidth={1.5} />
        </g>
      ))}
      {/* bánh chưng + lì xì + mâm */}
      <ellipse cx={262} cy={164} rx={78} ry={9} fill="#8E0E14" opacity={0.45} />
      <g transform="translate(214 128)">
        <rect width={36} height={34} rx={3} fill="#3E8E4E" />
        <rect width={36} height={34} rx={3} fill="none" stroke="#2C6B39" strokeWidth={1.5} />
        <path d="M12 0 V34 M24 0 V34 M0 12 H36 M0 23 H36" stroke="#E8D9A8" strokeWidth={2} />
      </g>
      <g transform="translate(258 136) rotate(-10)">
        <rect width={22} height={30} rx={2} fill="#F43F3F" stroke="#FFD23F" strokeWidth={1.2} />
        <circle cx={11} cy={12} r={6} fill="#FFD23F" />
        <text x={11} y={15.5} fontSize={8} textAnchor="middle" fill="#B5121B" fontWeight={900} fontFamily="serif">
          福
        </text>
      </g>
      <g transform="translate(282 140) rotate(12)">
        <rect width={20} height={27} rx={2} fill="#FF6B5B" stroke="#FFD23F" strokeWidth={1.2} />
        <path d="M3 8 h14" stroke="#FFD23F" strokeWidth={1.4} />
        <circle cx={10} cy={16} r={4} fill="#FFD23F" />
      </g>
      {/* quất / quả vàng */}
      {[
        [312, 156],
        [322, 150],
        [330, 158],
        [318, 162],
      ].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={6} fill="#FFA62B" />
          <circle cx={x - 2} cy={y - 2} r={1.6} fill="#fff" opacity={0.6} />
        </g>
      ))}
      <path d="M316 146 q4 -6 10 -4" stroke="#3E8E4E" strokeWidth={2} fill="none" />
    </>
  )
}

/* ================= NĂM MỚI ================= */
function FireworkS({ x, y, r, c, delay }: { x: number; y: number; r: number; c: string; delay: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="scene-burst" style={{ animationDelay: `${delay}s`, color: c }}>
        {Array.from({ length: 16 }, (_, i) => (
          <g key={i} transform={`rotate(${(360 / 16) * i})`}>
            <path d={`M0 ${-r * 0.3} L0 ${-r}`} stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
            <circle cx={0} cy={-r - 3} r={1.8} fill="currentColor" />
          </g>
        ))}
      </g>
    </g>
  )
}

function NewYear({ id, year }: { id: string; year: number }) {
  const r = rnd(5)
  return (
    <>
      <defs>
        <linearGradient id={`${id}-ny`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#151B3D" />
          <stop offset="1" stopColor="#3B3570" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF0B3" />
          <stop offset="1" stopColor="#F2B84B" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-ny)`} />
      <Twinkles n={22} seed={9} maxY={110} color="#E8E4FF" />
      <FireworkS x={250} y={44} r={30} c="#FFD86B" delay={0} />
      <FireworkS x={318} y={70} r={22} c="#F28DB2" delay={1.2} />
      <FireworkS x={200} y={80} r={18} c="#9FC5F0" delay={2.1} />
      <FireworkS x={300} y={26} r={16} c="#B9A3F0" delay={2.9} />
      {/* thành phố */}
      <g fill="#0E1230">
        {Array.from({ length: 18 }, (_, i) => {
          const w = 14 + r() * 14
          const h = 18 + r() * 34
          const x = i * 21 - 4
          return <rect key={i} x={x} y={H - h} width={w} height={h} />
        })}
      </g>
      <g fill="#FFD86B" opacity={0.7}>
        {Array.from({ length: 40 }, (_, i) => (
          <rect key={i} x={r() * W} y={H - 6 - r() * 40} width={2} height={2.4} />
        ))}
      </g>
      <text x={262} y={140} fontSize={44} fontWeight={900} textAnchor="middle" fill={`url(#${id}-gold)`} fontFamily="Nunito, sans-serif" style={{ filter: 'drop-shadow(0 0 6px rgba(255,216,107,0.7))' }}>
        {year}
      </text>
    </>
  )
}

/* ================= VALENTINE ================= */
function Valentine({ id }: { id: string }) {
  const r = rnd(4)
  return (
    <>
      <defs>
        <linearGradient id={`${id}-vb`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFE1EC" />
          <stop offset="1" stopColor="#FFB5CC" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-vb)`} />
      {Array.from({ length: 14 }, (_, i) => (
        <path key={i} d={heartPath(r() * W, 20 + r() * 140, 4 + r() * 8)} fill={['#FF8FB1', '#F25C8A', '#fff'][i % 3]} opacity={0.35 + r() * 0.35} className="twinkle-slow" style={{ animationDelay: `${-r() * 3}s` }} />
      ))}
      {/* phong thư */}
      <g transform="translate(222 90) rotate(-8)">
        <rect width={92} height={60} rx={4} fill="#fff" stroke="#F2A7C0" strokeWidth={1.5} />
        <path d="M0 0 L46 34 L92 0" fill="#FFF0F5" stroke="#F2A7C0" strokeWidth={1.5} />
        <path d="M0 60 L34 30 M92 60 L58 30" stroke="#F2A7C0" strokeWidth={1.2} />
        <path d={heartPath(46, 34, 9)} fill="#E8436F" />
      </g>
      {/* hoa hồng */}
      {[
        [318, 70, 12],
        [334, 96, 9],
        [306, 96, 10],
      ].map(([x, y, s], i) => (
        <g key={i}>
          <path d={`M${x} ${y + s} q-4 30 -10 56`} stroke="#5FAE77" strokeWidth={2.4} fill="none" />
          <circle cx={x} cy={y} r={s} fill="#E8436F" />
          <path d={`M${x - s * 0.6} ${y} q${s * 0.6} ${-s * 0.9} ${s * 1.2} 0 q${-s * 0.6} ${s * 0.6} ${-s * 1.2} 0`} fill="none" stroke="#B82A52" strokeWidth={1.4} />
          <path d={`M${x - s * 0.3} ${y - s * 0.2} q${s * 0.3} ${-s * 0.4} ${s * 0.6} 0`} fill="none" stroke="#B82A52" strokeWidth={1.2} />
        </g>
      ))}
    </>
  )
}

/* ================= 8/3 & 20/10 ================= */
function Bouquet({ tulip }: { tulip: boolean }) {
  const stems: [number, number, string][] = [
    [-26, -66, '#FF8FB1'],
    [-8, -82, '#C9B8F5'],
    [10, -76, '#FFB5C8'],
    [26, -60, '#FFD86B'],
    [0, -58, '#F25C8A'],
    [-18, -48, '#FFD0DD'],
    [18, -44, '#C9B8F5'],
  ]
  return (
    <g>
      {stems.map(([x, y], i) => (
        <path key={`s${i}`} d={`M0 0 Q${x * 0.4} ${y * 0.5} ${x} ${y}`} stroke="#5FAE77" strokeWidth={2.2} fill="none" />
      ))}
      {[
        [-14, -34, -40],
        [16, -30, 40],
      ].map(([x, y, r], i) => (
        <path key={`lf${i}`} d={`M0 -6 q${x * 0.6} ${y * 0.4} ${x} ${y} q${-x * 0.2} ${-y * 0.5} ${-x} ${-y + 6}`} fill="#7CC58E" transform={`rotate(${r * 0.1})`} />
      ))}
      {stems.map(([x, y, c], i) =>
        tulip ? (
          <g key={i} transform={`translate(${x} ${y})`}>
            <path d="M-8 2 Q-9 -10 -4 -14 L0 -8 L4 -14 Q9 -10 8 2 Q0 8 -8 2Z" fill={c} />
            <path d="M0 -8 L0 4" stroke="rgba(0,0,0,0.1)" strokeWidth={1} />
          </g>
        ) : (
          <Flower key={i} x={x} y={y} r={10} c={c} center="#FFF3B0" rot={i * 20} />
        ),
      )}
      {/* giấy gói */}
      <path d="M-30 -30 L30 -30 L10 30 L-10 30 Z" fill="#FFF7FB" stroke="#F2C6D8" strokeWidth={1.5} />
      <path d="M-30 -30 L0 -10 L30 -30" fill="none" stroke="#F2C6D8" strokeWidth={1.2} />
      {/* nơ */}
      <path d="M0 6 q-14 -10 -16 0 q2 8 16 0 q14 -10 16 0 q-2 8 -16 0" fill="#F28DB2" />
      <path d="M-2 8 l-6 16 M2 8 l6 16" stroke="#F28DB2" strokeWidth={3} strokeLinecap="round" />
      <circle cx={0} cy={6} r={3} fill="#E2779F" />
    </g>
  )
}

function Women({ id, tulip }: { id: string; tulip: boolean }) {
  const r = rnd(tulip ? 8 : 6)
  return (
    <>
      <defs>
        <linearGradient id={`${id}-wb`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFF0F6" />
          <stop offset="1" stopColor="#E9DDFF" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-wb)`} />
      {Array.from({ length: 16 }, (_, i) => (
        <g key={i} transform={`translate(${r() * W} ${r() * H}) rotate(${r() * 360})`} opacity={0.5}>
          <path d="M0 -6 C4 -3 4 3 0 6 C-4 3 -4 -3 0 -6Z" fill={['#FFB5C8', '#C9B8F5', '#FFD86B'][i % 3]} />
        </g>
      ))}
      {/* bình hoa */}
      <g transform="translate(276 150)">
        <Bouquet tulip={tulip} />
      </g>
      <g transform="translate(222 150)">
        <path d="M-12 0 Q-14 -18 -6 -26 L6 -26 Q14 -18 12 0Z" fill="#B9E4F7" stroke="#8FC7E8" strokeWidth={1.5} />
        <path d="M-4 -26 Q-14 -50 -20 -58 M0 -26 Q0 -52 2 -62 M4 -26 Q14 -46 20 -54" stroke="#5FAE77" strokeWidth={2} fill="none" />
        <Flower x={-20} y={-60} r={7} c="#FFB5C8" />
        <Flower x={2} y={-64} r={7} c="#FFD86B" center="#F59E0B" />
        <Flower x={20} y={-56} r={7} c="#C9B8F5" />
      </g>
      <text x={330} y={44} fontSize={20} textAnchor="middle">
        {tulip ? '🌷' : '💐'}
      </text>
    </>
  )
}

/* ================= TRUNG THU ================= */
function MidAutumn({ id }: { id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-ma`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1C2350" />
          <stop offset="1" stopColor="#3E3F84" />
        </linearGradient>
        <radialGradient id={`${id}-mg`}>
          <stop offset="0.55" stopColor="#FFE9A8" stopOpacity={0.55} />
          <stop offset="1" stopColor="#FFE9A8" stopOpacity={0} />
        </radialGradient>
        <radialGradient id={`${id}-mf`} cx="0.4" cy="0.4">
          <stop offset="0" stopColor="#FFF8DA" />
          <stop offset="1" stopColor="#FFD97A" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-ma)`} />
      <Twinkles n={20} seed={13} maxY={120} />
      {/* trăng rằm + cây đa chú Cuội */}
      <circle cx={276} cy={62} r={62} fill={`url(#${id}-mg)`} className="glow-pulse" />
      <circle cx={276} cy={62} r={40} fill={`url(#${id}-mf)`} />
      <g fill="#E8BE5E" opacity={0.55}>
        <circle cx={262} cy={52} r={5} />
        <circle cx={290} cy={74} r={4} />
        <circle cx={284} cy={46} r={2.6} />
      </g>
      <g fill="#C79A3E" opacity={0.6}>
        <path d="M276 92 v-18 M276 76 q-10 -8 -16 -4 M276 80 q10 -10 16 -6" stroke="#C79A3E" strokeWidth={2} fill="none" />
        <circle cx={266} cy={70} r={8} />
        <circle cx={280} cy={66} r={9} />
        <circle cx={290} cy={74} r={6} />
      </g>
      {/* mây */}
      <g fill="#5A5FA8" opacity={0.85}>
        <path d="M206 92 q8 -12 22 -6 q10 -10 22 0 q14 -2 14 10 h-58z" />
        <path d="M300 112 q8 -10 18 -4 q10 -8 20 2 q12 0 12 8 h-50z" />
      </g>
      {/* lồng đèn tròn treo */}
      {[
        [196, 18, '#F25C54'],
        [340, 26, '#F6A04D'],
      ].map(([x, len, c], i) => (
        <g key={i} className="sway" style={{ transformOrigin: `${x}px 0px`, animationDelay: `${i * 0.8}s` }}>
          <path d={`M${x} 0 V${len}`} stroke="#E0A93B" strokeWidth={1.3} />
          <ellipse cx={Number(x)} cy={Number(len) + 15} rx={13} ry={12} fill={String(c)} />
          <ellipse cx={Number(x)} cy={Number(len) + 15} rx={6} ry={8} fill="#FFE08A" opacity={0.6} />
          <path d={`M${x} ${Number(len) + 27} v9`} stroke="#F2C94C" strokeWidth={1.6} />
        </g>
      ))}
      {/* mâm bánh trung thu */}
      <ellipse cx={262} cy={164} rx={60} ry={8} fill="#1A1E44" opacity={0.6} />
      <ellipse cx={262} cy={156} rx={50} ry={9} fill="#E6D3B3" />
      {[
        [242, 146],
        [276, 146],
      ].map(([x, y], i) => (
        <g key={i}>
          <ellipse cx={x} cy={y} rx={15} ry={8} fill="#C98A45" />
          <ellipse cx={x} cy={y - 3} rx={15} ry={8} fill="#E0A55B" />
          <ellipse cx={x} cy={y - 3} rx={9} ry={4.6} fill="none" stroke="#B87631" strokeWidth={1.4} />
          <circle cx={x} cy={y - 3} r={2} fill="#B87631" />
        </g>
      ))}
      <g transform="translate(300 150)">
        <path d="M0 0 q-4 -16 6 -20 q10 4 6 20z" fill="#F2E3C6" />
        <circle cx={6} cy={-16} r={3} fill="#C9B8F5" />
      </g>
    </>
  )
}

/* ================= HALLOWEEN ================= */
function JackO({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 -15 q2 -7 7 -8" stroke="#6E8B3D" strokeWidth={3} fill="none" strokeLinecap="round" />
      <ellipse cx={-9} cy={0} rx={11} ry={14} fill="#E8792B" />
      <ellipse cx={9} cy={0} rx={11} ry={14} fill="#E8792B" />
      <ellipse cx={0} cy={0} rx={11} ry={15} fill="#F6A04D" />
      <g fill="#FFE08A" className="glow-pulse">
        <path d="M-9 -4 l4 -5 l4 5z M3 -4 l4 -5 l4 5z" />
        <path d="M-9 4 q9 7 18 0 l-3 3 l-3 -3 l-3 3 l-3 -3 l-3 3z" />
      </g>
    </g>
  )
}

function Halloween({ id }: { id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-hw`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2A1D4A" />
          <stop offset="1" stopColor="#5B3E8C" />
        </linearGradient>
        <radialGradient id={`${id}-hm`}>
          <stop offset="0.6" stopColor="#FFB561" stopOpacity={0.5} />
          <stop offset="1" stopColor="#FFB561" stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-hw)`} />
      <Twinkles n={16} seed={21} maxY={90} color="#F3E8FF" />
      <circle cx={286} cy={48} r={48} fill={`url(#${id}-hm)`} />
      <circle cx={286} cy={48} r={28} fill="#FFC678" />
      {/* lâu đài nhỏ dễ thương */}
      <g fill="#24183F">
        <path d="M206 140 V96 l10 -14 l10 14 V112 h18 V86 l12 -18 l12 18 V112 h14 V100 l8 -10 l8 10 V140z" />
      </g>
      <g fill="#FFD86B" className="glow-pulse">
        <rect x={213} y={104} width={6} height={8} rx={3} />
        <rect x={253} y={92} width={7} height={10} rx={3.5} />
        <rect x={290} y={110} width={5} height={7} rx={2.5} />
      </g>
      {/* dơi */}
      {[
        [228, 40, 1],
        [320, 92, 0.8],
        [190, 64, 0.7],
      ].map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
          <path d="M0 0 C-4 -6 -10 -6 -18 -2 C-13 0 -12 4 -10 6 C-8 3 -5 3 -3 5 Q0 2 3 5 C5 3 8 3 10 6 C12 4 13 0 18 -2 C10 -6 4 -6 0 0Z" fill="#1A1030" className="bat-flap" />
        </g>
      ))}
      <path d={`M0 152 Q120 138 240 150 T${W} 146 V${H} H0Z`} fill="#24183F" />
      <JackO x={246} y={152} s={1} />
      <JackO x={330} y={156} s={0.8} />
      <JackO x={296} y={160} s={0.6} />
    </>
  )
}

/* ================= SINH NHẬT ================= */
function Birthday({ id }: { id: string }) {
  const r = rnd(17)
  return (
    <>
      <defs>
        <linearGradient id={`${id}-bd`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFF3F8" />
          <stop offset="1" stopColor="#E6DEFF" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-bd)`} />
      {Array.from({ length: 30 }, (_, i) => (
        <rect key={i} x={r() * W} y={r() * H} width={3} height={7} rx={1} fill={['#FFD86B', '#F28DB2', '#9FC5F0', '#B9A3F0', '#8FD3B6'][i % 5]} transform={`rotate(${r() * 180})`} opacity={0.75} />
      ))}
      {/* bóng bay */}
      {[
        [214, 40, '#FFB5C8'],
        [236, 26, '#C9B8F5'],
        [332, 34, '#FFD86B'],
        [350, 58, '#9FC5F0'],
      ].map(([x, y, c], i) => (
        <g key={i} className="bob-soft" style={{ animationDelay: `${i * 0.5}s` }}>
          <path d={`M${x} ${Number(y) + 18} q-6 30 4 60`} stroke="#C9B8D8" strokeWidth={1} fill="none" />
          <ellipse cx={Number(x)} cy={Number(y)} rx={13} ry={16} fill={String(c)} />
          <ellipse cx={Number(x) - 4} cy={Number(y) - 6} rx={3} ry={5} fill="#fff" opacity={0.5} />
        </g>
      ))}
      {/* bánh kem 2 tầng */}
      <g transform="translate(280 162)">
        <ellipse cx={0} cy={2} rx={52} ry={7} fill="#D9C8EE" />
        <rect x={-44} y={-34} width={88} height={34} rx={8} fill="#FFE1EC" />
        <path d="M-44 -26 q11 10 22 0 q11 10 22 0 q11 10 22 0 q11 10 22 0 V-34 H-44z" fill="#fff" />
        <rect x={-30} y={-60} width={60} height={28} rx={7} fill="#E9DDFF" />
        <path d="M-30 -52 q7.5 8 15 0 q7.5 8 15 0 q7.5 8 15 0 q7.5 8 15 0 V-60 H-30z" fill="#fff" />
        {[-28, -12, 4, 20, 34].map((x, i) => (
          <circle key={i} cx={x} cy={-14} r={3} fill={['#F25C8A', '#FFD86B', '#8FD3B6'][i % 3]} />
        ))}
        {[-16, 0, 16].map((x, i) => (
          <g key={i}>
            <rect x={x - 2.5} y={-76} width={5} height={16} rx={1.5} fill={['#9FC5F0', '#F28DB2', '#FFD86B'][i]} />
            <path d={`M${x} -78 q-5 -6 0 -13 q5 7 0 13z`} fill="#FFB347" className="flicker" style={{ animationDelay: `${i * 0.2}s` }} />
            <path d={`M${x} -79 q-2 -3 0 -6 q2 3 0 6z`} fill="#FFF3B0" />
          </g>
        ))}
      </g>
    </>
  )
}

/** Vẽ khung cảnh theo dịp lễ. */
export function Scene({ id, year }: { id: HolidayId; year: number }) {
  const uid = useId().replace(/:/g, '')
  let body: ReactNode = null
  switch (id) {
    case 'noel':
      body = <Noel id={uid} />
      break
    case 'tet':
      body = <Tet id={uid} />
      break
    case 'newyear':
      body = <NewYear id={uid} year={year} />
      break
    case 'valentine':
      body = <Valentine id={uid} />
      break
    case 'women':
      body = <Women id={uid} tulip={false} />
      break
    case 'vnwomen':
      body = <Women id={uid} tulip />
      break
    case 'midautumn':
      body = <MidAutumn id={uid} />
      break
    case 'halloween':
      body = <Halloween id={uid} />
      break
    case 'birthday':
      body = <Birthday id={uid} />
      break
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMaxYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
      {body}
    </svg>
  )
}

/** Thiệp tối (chữ trắng) hay sáng (chữ đậm) */
export const darkScene = (id: HolidayId) => ['noel', 'tet', 'newyear', 'midautumn', 'halloween'].includes(id)
