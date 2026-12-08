/**
 * Phụ kiện theo mùa lễ cho Bông (vẽ chung hệ toạ độ 200×200 với BongSvg).
 * Thân Bông: elip tâm (100,124), rộng 64, cao 58 → đỉnh đầu y≈66, đáy y≈182.
 */
import { useId } from 'react'
import type { Wear } from '../features/holiday/holidays'

const LINE = '#EBD9E8'

/** Những phụ kiện che đầu → giấu nơ hồng trên tai */
export const hidesBow = (w?: Wear | null) => !!w && w !== 'lantern'

export function heartPath(x: number, y: number, s: number) {
  // trái tim tâm (x,y), rộng ~2s
  return `M${x} ${y + s * 0.9} C${x - s * 1.5} ${y - s * 0.1} ${x - s * 0.9} ${y - s * 1.2} ${x} ${y - s * 0.45} C${x + s * 0.9} ${y - s * 1.2} ${x + s * 1.5} ${y - s * 0.1} ${x} ${y + s * 0.9} Z`
}

function Flower5({ x, y, r, petal, center = '#FFD86B', rot = 0 }: { x: number; y: number; r: number; petal: string; center?: string; rot?: number }) {
  return (
    <g transform={`rotate(${rot} ${x} ${y})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse
          key={a}
          cx={x + r * 0.62 * Math.cos(((a - 90) * Math.PI) / 180)}
          cy={y + r * 0.62 * Math.sin(((a - 90) * Math.PI) / 180)}
          rx={r * 0.5}
          ry={r * 0.62}
          transform={`rotate(${a} ${x + r * 0.62 * Math.cos(((a - 90) * Math.PI) / 180)} ${y + r * 0.62 * Math.sin(((a - 90) * Math.PI) / 180)})`}
          fill={petal}
          stroke="rgba(0,0,0,0.06)"
          strokeWidth={0.8}
        />
      ))}
      <circle cx={x} cy={y} r={r * 0.32} fill={center} />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <circle key={a} cx={x + r * 0.2 * Math.cos((a * Math.PI) / 180)} cy={y + r * 0.2 * Math.sin((a * Math.PI) / 180)} r={0.9} fill="#E8A33C" />
      ))}
    </g>
  )
}

function Leaf({ x, y, rot, s = 1, fill = '#8FD3B6' }: { x: number; y: number; rot: number; s?: number; fill?: string }) {
  return <path d={`M${x} ${y} q${5 * s} ${-7 * s} ${12 * s} ${-2 * s} q${-5 * s} ${7 * s} ${-12 * s} ${2 * s}z`} fill={fill} transform={`rotate(${rot} ${x} ${y})`} />
}

/* ---------------- Khăn quàng cổ ---------------- */
function Scarf({ main, dark, stripe, id }: { main: string; dark: string; stripe: string; id: string }) {
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-sc`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={main} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
      </defs>
      {/* vòng khăn ôm quanh người */}
      <path d="M36 150 Q100 188 164 150 Q169 161 165 173 Q100 210 35 173 Q31 161 36 150 Z" fill={`url(#${id}-sc)`} stroke={dark} strokeWidth={1.5} />
      {/* vân len đan */}
      <path d="M40 158 Q100 194 160 158" fill="none" stroke={stripe} strokeOpacity={0.55} strokeWidth={2.2} strokeDasharray="3 5" strokeLinecap="round" />
      <path d="M39 166 Q100 202 161 166" fill="none" stroke={stripe} strokeOpacity={0.35} strokeWidth={2} strokeDasharray="3 5" strokeLinecap="round" />
      {/* đuôi khăn rủ xuống */}
      <g transform="rotate(-6 132 178)">
        <path d="M120 176 L144 174 L147 212 L123 214 Z" fill={`url(#${id}-sc)`} stroke={dark} strokeWidth={1.5} strokeLinejoin="round" />
        <rect x={121.5} y={186} width={24} height={5} fill={stripe} opacity={0.9} />
        <rect x={122.3} y={197} width={24} height={5} fill={stripe} opacity={0.9} />
        {/* tua rua */}
        <g stroke={dark} strokeWidth={2} strokeLinecap="round">
          {[125, 130, 135, 140, 145].map((x) => (
            <path key={x} d={`M${x - 0.4 * (x - 125) / 5} 213 l0 7`} />
          ))}
        </g>
      </g>
      {/* nút thắt */}
      <ellipse cx={130} cy={177} rx={11} ry={8.5} fill={main} stroke={dark} strokeWidth={1.5} />
      <path d="M124 175 q6 4 12 0" fill="none" stroke={dark} strokeOpacity={0.5} strokeWidth={1.4} />
    </g>
  )
}

/* ---------------- Mũ ông già Noel ---------------- */
function SantaHat({ id }: { id: string }) {
  return (
    <g transform="rotate(-12 100 72)">
      <defs>
        <linearGradient id={`${id}-sr`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F2677A" />
          <stop offset="1" stopColor="#C9304A" />
        </linearGradient>
      </defs>
      <path d="M58 84 C60 52 80 28 108 22 C134 17 154 30 162 52 C152 47 141 47 134 52 C141 62 144 72 144 82 Z" fill={`url(#${id}-sr)`} stroke="#B32842" strokeWidth={1.5} strokeLinejoin="round" />
      {/* bóng sáng trên mũ */}
      <path d="M76 66 C80 46 94 34 110 30" fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={5} strokeLinecap="round" />
      {/* viền lông trắng bông xù */}
      <path d="M50 82 Q100 63 150 77 Q155 88 150 99 Q100 84 52 101 Q45 91 50 82 Z" fill="#fff" stroke={LINE} strokeWidth={2} />
      {[56, 68, 80, 92, 104, 116, 128, 140].map((x, i) => (
        <circle key={x} cx={x} cy={80 - i * 0.6 + (i % 2) * 2} r={4.2} fill="#fff" stroke={LINE} strokeWidth={1} />
      ))}
      {/* quả bông ở chóp */}
      <circle cx={165} cy={56} r={10.5} fill="#fff" stroke={LINE} strokeWidth={2} />
      <circle cx={162} cy={53} r={3} fill="#F4EEF6" />
      <circle cx={168} cy={59} r={2.2} fill="#F4EEF6" />
    </g>
  )
}

/* ---------------- Mũ tiệc (năm mới, sinh nhật) ---------------- */
function PartyHat({ id, a, b, dot, pom }: { id: string; a: string; b: string; dot: string; pom: string }) {
  return (
    <g transform="rotate(12 102 70) translate(103 76) scale(1.35) translate(-103 -76)">
      <defs>
        <clipPath id={`${id}-pc`}>
          <path d="M78 74 L104 12 L128 72 Q103 82 78 74 Z" />
        </clipPath>
      </defs>
      <path d="M78 74 L104 12 L128 72 Q103 82 78 74 Z" fill={a} />
      <g clipPath={`url(#${id}-pc)`}>
        {[-30, -12, 6, 24, 42].map((o) => (
          <path key={o} d={`M${70 + o} 90 L${110 + o} 0`} stroke={b} strokeWidth={8} />
        ))}
        {[
          [96, 40],
          [110, 54],
          [92, 62],
          [114, 30],
        ].map(([x, y]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r={2.4} fill={dot} />
        ))}
      </g>
      <path d="M78 74 L104 12 L128 72 Q103 82 78 74 Z" fill="none" stroke="rgba(0,0,0,0.15)" strokeWidth={1.5} strokeLinejoin="round" />
      {/* viền kim tuyến */}
      <path d="M77 74 Q103 83 129 72" fill="none" stroke={pom} strokeWidth={5} strokeLinecap="round" strokeDasharray="1 5" />
      {/* tua chóp mũ */}
      <g transform="translate(104 12)">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((r) => (
          <path key={r} d="M0 0 l0 -9" stroke={pom} strokeWidth={3} strokeLinecap="round" transform={`rotate(${r})`} />
        ))}
        <circle r={4} fill={pom} />
      </g>
    </g>
  )
}

/* ---------------- Mũ phù thuỷ (Halloween) ---------------- */
function WitchHat({ id }: { id: string }) {
  return (
    <g transform="rotate(-8 100 74)">
      <defs>
        <linearGradient id={`${id}-wh`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8E6CCF" />
          <stop offset="1" stopColor="#5A3E99" />
        </linearGradient>
      </defs>
      <ellipse cx={100} cy={80} rx={58} ry={11} fill="#5A3E99" stroke="#47307C" strokeWidth={1.5} />
      <path d="M68 78 C76 54 86 34 96 20 C104 8 120 2 134 10 C122 13 114 20 111 31 C114 48 126 66 134 78 Q101 86 68 78 Z" fill={`url(#${id}-wh)`} stroke="#47307C" strokeWidth={1.5} strokeLinejoin="round" />
      <path d="M70 70 Q101 78 132 70 L134 78 Q101 86 68 78 Z" fill="#F6A04D" />
      <rect x={93} y={69} width={14} height={12} rx={2} fill="none" stroke="#FFD86B" strokeWidth={3} />
      {/* sao + trăng nhỏ trang trí */}
      <path d="M104 42 l2 5 l5 1 l-4 3 l1 5 l-4 -3 l-4 3 l1 -5 l-4 -3 l5 -1z" fill="#FFD86B" />
      <path d="M90 56 a6 6 0 1 0 6 -8 a5 5 0 1 1 -6 8z" fill="#FFE9A8" />
    </g>
  )
}

function Pumpkin({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 -14 q2 -6 6 -7" stroke="#6E8B3D" strokeWidth={3} fill="none" strokeLinecap="round" />
      <ellipse cx={-7} cy={0} rx={9} ry={12} fill="#F28C38" />
      <ellipse cx={7} cy={0} rx={9} ry={12} fill="#F28C38" />
      <ellipse cx={0} cy={0} rx={9} ry={13} fill="#F6A04D" />
      <path d="M-6 -3 l3 -3 l3 3z M3 -3 l3 -3 l3 3z" fill="#7A3E12" />
      <path d="M-6 4 q6 5 12 0 l-2 2 l-2 -2 l-2 2 l-2 -2 l-2 2z" fill="#7A3E12" />
    </g>
  )
}

/* ---------------- Tết: hoa mai trên tai ---------------- */
function MaiOnEar() {
  return (
    <g transform="translate(124 30) scale(1.3) translate(-124 -30)">
      <path d="M112 34 q10 -12 26 -14" stroke="#7A4B2A" strokeWidth={2.4} fill="none" strokeLinecap="round" />
      <Leaf x={118} y={28} rot={-40} s={0.9} fill="#7CC58E" />
      <Flower5 x={124} y={24} r={11} petal="#FFD23F" center="#F59E0B" rot={8} />
      <Flower5 x={140} y={20} r={8} petal="#FFDE59" center="#F59E0B" rot={-14} />
      <Flower5 x={110} y={34} r={7} petal="#FFE27A" center="#F59E0B" rot={20} />
      <circle cx={148} cy={14} r={3} fill="#FFE9A8" stroke="#F2C94C" strokeWidth={1} />
      <circle cx={133} cy={10} r={2.4} fill="#FFE9A8" stroke="#F2C94C" strokeWidth={1} />
    </g>
  )
}

/* ---------------- Valentine: bờm tim ---------------- */
function HeartBand() {
  return (
    <g>
      <path d="M42 100 Q100 38 158 100" fill="none" stroke="#F28DB2" strokeWidth={6} strokeLinecap="round" />
      <path d="M42 100 Q100 38 158 100" fill="none" stroke="#fff" strokeOpacity={0.4} strokeWidth={2} strokeLinecap="round" />
      {[
        [80, 64, 70, 28],
        [120, 64, 130, 28],
      ].map(([x1, y1, x2, y2], i) => (
        <g key={i} className="bob-soft" style={{ animationDelay: `${i * 0.4}s`, transformOrigin: `${x1}px ${y1}px` }}>
          <path d={`M${x1} ${y1} l${(x2 - x1) / 4 - 4} -9 l8 -9 l-8 -9 l${(x2 - x1) / 4 + 4} -9`} fill="none" stroke="#E2779F" strokeWidth={2} strokeLinejoin="round" />
          <path d={heartPath(x2, y2 - 2, 11)} fill="#F25C8A" stroke="#D9416F" strokeWidth={1.5} />
          <path d={`M${x2 - 6} ${y2 - 7} q2 -3 5 -2`} stroke="#fff" strokeWidth={2} strokeLinecap="round" fill="none" opacity={0.7} />
        </g>
      ))}
    </g>
  )
}

/* ---------------- Vòng hoa (8/3, 20/10) ---------------- */
function FlowerCrown() {
  const pts = [200, 222, 244, 266, 288, 310, 332].map((t) => {
    const r = (t * Math.PI) / 180
    return [100 + 62 * Math.cos(r), 124 + 56 * Math.sin(r)]
  })
  const cols = ['#FFB5C8', '#C9B8F5', '#FFD86B', '#FF8FB1', '#B9E4F7', '#FFB5C8', '#C9B8F5']
  return (
    <g>
      <path d={`M${pts[0][0]} ${pts[0][1]} Q100 50 ${pts[6][0]} ${pts[6][1]}`} fill="none" stroke="#7CC58E" strokeWidth={3} />
      {pts.slice(0, -1).map(([x, y], i) => (
        <Leaf key={`l${i}`} x={(x + pts[i + 1][0]) / 2} y={(y + pts[i + 1][1]) / 2 - 2} rot={-30 + i * 12} s={0.9} fill="#8FD3B6" />
      ))}
      {pts.map(([x, y], i) => (
        <Flower5 key={i} x={x} y={y} r={i % 3 === 1 ? 10 : 8.5} petal={cols[i]} center={i % 2 ? '#FFF3B0' : '#FFD86B'} rot={i * 17} />
      ))}
    </g>
  )
}

/* ---------------- Trung thu: lồng đèn ông sao ---------------- */
function StarLantern({ id }: { id: string }) {
  const star = (cx: number, cy: number, r: number) => {
    const p: string[] = []
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI / 5) * i - Math.PI / 2
      const rr = i % 2 === 0 ? r : r * 0.45
      p.push(`${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`)
    }
    return p.join(' ')
  }
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-glow`}>
          <stop offset="0" stopColor="#FFE08A" stopOpacity={0.9} />
          <stop offset="1" stopColor="#FFE08A" stopOpacity={0} />
        </radialGradient>
      </defs>
      {/* cán cầm */}
      <path d="M150 176 L182 84" stroke="#B07A4A" strokeWidth={4} strokeLinecap="round" />
      <path d="M182 84 q6 -2 8 4" stroke="#B07A4A" strokeWidth={3} fill="none" strokeLinecap="round" />
      <path d="M190 88 L190 98" stroke="#8A5A33" strokeWidth={1.5} />
      <circle cx={190} cy={118} r={30} fill={`url(#${id}-glow)`} className="glow-pulse" />
      <g className="sway" style={{ transformOrigin: '190px 98px' }}>
        <polygon points={star(190, 118, 21)} fill="#F25C54" stroke="#C93A35" strokeWidth={2} strokeLinejoin="round" />
        <polygon points={star(190, 118, 12)} fill="#FFD86B" opacity={0.85} />
        <circle cx={190} cy={118} r={3.5} fill="#FFF6D5" />
        {/* tua đèn */}
        <path d="M190 139 v12" stroke="#F2C94C" strokeWidth={2} />
        <path d="M186 150 q4 8 8 0" fill="#F2C94C" />
      </g>
    </g>
  )
}

/** Lớp giữa: khăn quàng, má tim (vẽ sau mặt, trước đồ cầm tay) */
export function WearMid({ wear }: { wear?: Wear | null }) {
  const id = useId().replace(/:/g, '')
  if (wear === 'santa') return <Scarf id={id} main="#E84A5F" dark="#B32842" stripe="#fff" />
  if (wear === 'tet') return <Scarf id={id} main="#E0393E" dark="#A61E24" stripe="#FFD23F" />
  if (wear === 'hearts')
    return (
      <g opacity={0.9}>
        <path d={heartPath(64, 132, 8)} fill="#FF8FB1" />
        <path d={heartPath(136, 132, 8)} fill="#FF8FB1" />
      </g>
    )
  return null
}

/** Lớp trên cùng: mũ, vòng hoa, lồng đèn… */
export function WearTop({ wear, noHat }: { wear?: Wear | null; noHat?: boolean }) {
  const id = useId().replace(/:/g, '')
  switch (wear) {
    case 'santa':
      return noHat ? null : <SantaHat id={id} />
    case 'party':
      return noHat ? null : <PartyHat id={id} a="#FFB5C8" b="#C9B8F5" dot="#FFF3B0" pom="#FFD86B" />
    case 'witch':
      return (
        <g>
          {!noHat && <WitchHat id={id} />}
          <Pumpkin x={34} y={176} s={1.05} />
        </g>
      )
    case 'tet':
      return <MaiOnEar />
    case 'hearts':
      return noHat ? null : <HeartBand />
    case 'flowers':
      return noHat ? null : <FlowerCrown />
    case 'lantern':
      return <StarLantern id={id} />
    default:
      return null
  }
}
