import { useEffect, useState, type ReactNode } from 'react'
import { hidesBow, WearMid, WearTop } from './BongWear'
import { useCurrentHoliday, type Wear } from '../features/holiday/holidays'
import { useBongMood, type BongMood } from '../lib/bongMood'
import { useLookNow } from '../lib/bongLook'

/**
 * Bé Bông — thỏ trắng tròn, tai có nơ hồng, má hồng.
 * Đợt 1 vẽ bằng SVG. Khi chủ app có ảnh PNG cho tư thế nào thì chỉ cần thả file
 * `src/assets/bong/<tư-thế>.png` vào, app sẽ tự dùng ảnh đó thay cho SVG.
 */
type BasePose =
  | 'hello'
  | 'sleep'
  | 'study'
  | 'eat'
  | 'drink-water'
  | 'gym'
  | 'sad-hug'
  | 'happy-jump'
  | 'crown'
  | 'piggy-bank'
  | 'flower'
  | 'reading'
  | 'thinking'
  | 'star-cloud'

/** Tư thế chỉ có ảnh vẽ tay; chưa có ảnh thì mượn tư thế vẽ code gần nhất. */
const EXTRA = {
  photo: 'hello',
  travel: 'hello',
  music: 'happy-jump',
  game: 'happy-jump',
  movie: 'eat',
  letter: 'flower',
  spa: 'flower',
  wish: 'star-cloud',
  cake: 'happy-jump',
  'stage-0': 'sleep',
  'stage-1': 'hello',
  'stage-2': 'happy-jump',
  'stage-3': 'crown',
} as const satisfies Record<string, BasePose>
export type BongPose = BasePose | keyof typeof EXTRA
/** Ảnh tư thế (nếu có) để dùng ngoài <Bong>. */
export const posePic = (p: BongPose) => pic(p)
const basePose = (p: BongPose): BasePose => (p in EXTRA ? EXTRA[p as keyof typeof EXTRA] : (p as BasePose))

const pngs = import.meta.glob('../assets/bong/*.png', { eager: true, import: 'default' }) as Record<
  string,
  string
>

const pic = (name: string) => pngs[`../assets/bong/${name}.png`]

/**
 * Chọn ảnh vẽ tay cho Bông (nếu có), theo thứ tự:
 * - đang khó chịu / giận: `<tư-thế>--<tính-khí>.png` → `hello--<tính-khí>.png` → (không có thì dùng hình vẽ code)
 * - đang dịp lễ (chỉ khi hiền, tư thế chào): `holiday-<đồ>.png`
 * - còn lại: `<tư-thế>.png`
 */
function pngFor(pose: BongPose, mood: BongMood, wear?: Wear | null): string | undefined {
  if (mood !== 'hien') return pic(`${pose}--${mood}`) ?? pic(`hello--${mood}`)
  if (wear && (pose === 'hello' || pose === 'happy-jump')) return pic(`holiday-${wear}`) ?? pic(pose)
  return pic(pose)
}

/** Khung hình để Bông chớp mắt + nhép miệng (chỉ tư thế chào, lúc hiền). */
const FRAMES = { open: pic('hello'), talk: pic('hello-talk'), blink: pic('hello-blink') }
type Frame = keyof typeof FRAMES
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

function useFrame(on: boolean, talking?: boolean): Frame {
  const [f, setF] = useState<Frame>('open')
  useEffect(() => {
    if (!on || reduced()) return setF('open')
    let t: ReturnType<typeof setTimeout>
    if (talking) {
      // nhép miệng: mở/khép không đều cho tự nhiên
      const step = (k: number) => {
        setF(k % 2 ? 'talk' : 'open')
        t = setTimeout(() => step(k + 1), 110 + Math.random() * 90)
      }
      step(1)
    } else {
      // thỉnh thoảng chớp mắt, có lúc chớp hai lần
      const wait = () => {
        t = setTimeout(blink, 2600 + Math.random() * 3200)
      }
      const blink = () => {
        setF('blink')
        t = setTimeout(() => {
          setF('open')
          if (Math.random() < 0.25) t = setTimeout(() => {
            setF('blink')
            t = setTimeout(() => { setF('open'); wait() }, 140)
          }, 160)
          else wait()
        }, 150)
      }
      setF('open')
      wait()
    }
    return () => clearTimeout(t)
  }, [on, talking])
  return f
}

/** Đồ lễ cài thêm cạnh ảnh khi chưa có ảnh lễ riêng. */
const WEAR_BADGE: Record<Wear, string> = { santa: '🎄', party: '🎉', tet: '🧧', hearts: '💕', flowers: '🌸', lantern: '🏮', witch: '🎃' }

type Face = 'smile' | 'joy' | 'sad' | 'sleepy' | 'think' | 'calm' | 'annoyed' | 'angry'

const faceOf: Record<BasePose, Face> = {
  hello: 'smile',
  sleep: 'sleepy',
  study: 'calm',
  eat: 'joy',
  'drink-water': 'smile',
  gym: 'joy',
  'sad-hug': 'sad',
  'happy-jump': 'joy',
  crown: 'joy',
  'piggy-bank': 'smile',
  flower: 'smile',
  reading: 'calm',
  thinking: 'think',
  'star-cloud': 'joy',
}

const INK = '#5A4862'
const PINK = '#F7A8C4'
const PINK_DEEP = '#F28DB2'
const BODY_LINE = '#EBD9E8'

function Eyes({ face }: { face: Face }) {
  switch (face) {
    case 'annoyed':
      return (
        <g>
          <g stroke={INK} strokeWidth={4} strokeLinecap="round" fill="none">
            <path d="M68 101 l18 5" />
            <path d="M132 101 l-18 5" />
            <path d="M70 114 h19" />
            <path d="M111 114 h19" />
          </g>
          <path d="M72 114 a8 7 0 0 0 15 0z" fill={INK} />
          <path d="M113 114 a8 7 0 0 0 15 0z" fill={INK} />
        </g>
      )
    case 'angry':
      return (
        <g>
          <g stroke={INK} strokeWidth={5.5} strokeLinecap="round" fill="none">
            <path d="M64 95 l24 12" />
            <path d="M136 95 l-24 12" />
          </g>
          <circle cx={81} cy={118} r={6.5} fill={INK} />
          <circle cx={119} cy={118} r={6.5} fill={INK} />
          <circle cx={83} cy={116} r={2} fill="#fff" />
          <circle cx={121} cy={116} r={2} fill="#fff" />
        </g>
      )
    case 'joy':
      return (
        <g stroke={INK} strokeWidth={4.5} strokeLinecap="round" fill="none">
          <path d="M72 116 q8 -10 16 0" />
          <path d="M112 116 q8 -10 16 0" />
        </g>
      )
    case 'sleepy':
      return (
        <g stroke={INK} strokeWidth={4.5} strokeLinecap="round" fill="none">
          <path d="M72 114 q8 8 16 0" />
          <path d="M112 114 q8 8 16 0" />
        </g>
      )
    case 'sad':
      return (
        <g>
          <g stroke={INK} strokeWidth={3.5} strokeLinecap="round" fill="none">
            <path d="M70 102 l14 -5" />
            <path d="M130 102 l-14 -5" />
          </g>
          <circle cx={80} cy={116} r={7} fill={INK} />
          <circle cx={120} cy={116} r={7} fill={INK} />
          <circle cx={82.5} cy={113} r={2.4} fill="#fff" />
          <circle cx={122.5} cy={113} r={2.4} fill="#fff" />
          <path d="M74 126 q-3 7 0 10 q3 -3 0 -10z" fill="#9FC5F0" />
        </g>
      )
    case 'think':
      return (
        <g>
          <circle cx={82} cy={113} r={6.5} fill={INK} />
          <circle cx={122} cy={113} r={6.5} fill={INK} />
          <circle cx={84} cy={110} r={2.2} fill="#fff" />
          <circle cx={124} cy={110} r={2.2} fill="#fff" />
        </g>
      )
    case 'calm':
      return (
        <g>
          <circle cx={80} cy={116} r={6} fill={INK} />
          <circle cx={120} cy={116} r={6} fill={INK} />
          <circle cx={82} cy={114} r={2} fill="#fff" />
          <circle cx={122} cy={114} r={2} fill="#fff" />
        </g>
      )
    default:
      return (
        <g>
          <circle cx={80} cy={116} r={7} fill={INK} />
          <circle cx={120} cy={116} r={7} fill={INK} />
          <circle cx={82.5} cy={113} r={2.5} fill="#fff" />
          <circle cx={122.5} cy={113} r={2.5} fill="#fff" />
        </g>
      )
  }
}

function Mouth({ face }: { face: Face }) {
  if (face === 'annoyed') return <path d="M91 135 q5 -4 9 -1 q5 3 10 -1" stroke={INK} strokeWidth={3.5} strokeLinecap="round" fill="none" />
  if (face === 'angry')
    return <path d="M87 140 q13 -15 26 0 z" fill="#C9485E" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
  if (face === 'joy')
    return <path d="M92 130 q8 12 16 0 z" fill="#F27C9E" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
  if (face === 'sad')
    return <path d="M93 136 q7 -7 14 0" stroke={INK} strokeWidth={3.5} strokeLinecap="round" fill="none" />
  if (face === 'think') return <circle cx={104} cy={133} r={3.5} fill="none" stroke={INK} strokeWidth={3} />
  if (face === 'sleepy')
    return <ellipse cx={100} cy={133} rx={3.5} ry={4} fill="none" stroke={INK} strokeWidth={3} />
  return (
    <path
      d="M92 129 q4 5 8 0 q4 5 8 0"
      stroke={INK}
      strokeWidth={3.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  )
}

function Star({ x, y, r, fill = '#FFD86B' }: { x: number; y: number; r: number; fill?: string }) {
  const pts: string[] = []
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2
    const rr = i % 2 === 0 ? r : r * 0.48
    pts.push(`${x + rr * Math.cos(a)},${y + rr * Math.sin(a)}`)
  }
  return <polygon points={pts.join(' ')} fill={fill} stroke="#F2B84B" strokeWidth={2} strokeLinejoin="round" />
}

function Prop({ pose }: { pose: BasePose }): ReactNode {
  switch (pose) {
    case 'star-cloud':
      return (
        <g>
          <Star x={100} y={168} r={20} />
        </g>
      )
    case 'drink-water':
      return (
        <g>
          <path d="M124 150 h26 l-4 34 h-18 z" fill="#D8ECFF" stroke="#8FB8E8" strokeWidth={3} strokeLinejoin="round" />
          <path d="M127 162 h20 l-2 20 h-16 z" fill="#9FC5F0" />
        </g>
      )
    case 'sad-hug':
      return (
        <path
          d="M100 186 C78 170 76 152 90 150 C96 149 100 154 100 158 C100 154 104 149 110 150 C124 152 122 170 100 186Z"
          fill={PINK_DEEP}
          stroke="#E2779F"
          strokeWidth={2}
        />
      )
    case 'crown':
      return (
        <path
          d="M76 60 l8 -22 l16 14 l16 -14 l8 22 z"
          fill="#FFD86B"
          stroke="#F2B84B"
          strokeWidth={3}
          strokeLinejoin="round"
        />
      )
    case 'sleep':
      return (
        <g fill={INK} fontFamily="Nunito, sans-serif" fontWeight={800}>
          <text x={150} y={80} fontSize={20}>z</text>
          <text x={164} y={62} fontSize={15}>z</text>
        </g>
      )
    case 'thinking':
      return (
        <text x={150} y={78} fontSize={30} fill="#B9A3F0" fontFamily="Nunito, sans-serif" fontWeight={800}>
          ?
        </text>
      )
    case 'study':
    case 'reading':
      return (
        <g>
          <path d="M70 160 q15 -8 30 0 v26 q-15 -8 -30 0z" fill="#EEE7FF" stroke="#B9A3F0" strokeWidth={3} strokeLinejoin="round" />
          <path d="M130 160 q-15 -8 -30 0 v26 q15 -8 30 0z" fill="#fff" stroke="#B9A3F0" strokeWidth={3} strokeLinejoin="round" />
        </g>
      )
    case 'flower':
      return (
        <g>
          <path d="M140 186 v-28" stroke="#8FD3B6" strokeWidth={4} strokeLinecap="round" />
          {[0, 72, 144, 216, 288].map((a) => (
            <circle
              key={a}
              cx={140 + 8 * Math.cos((a * Math.PI) / 180)}
              cy={152 + 8 * Math.sin((a * Math.PI) / 180)}
              r={6}
              fill="#FFB5C8"
            />
          ))}
          <circle cx={140} cy={152} r={4.5} fill="#FFD86B" />
        </g>
      )
    case 'gym':
      return (
        <g stroke="#B9A3F0" strokeLinecap="round">
          <path d="M64 172 h72" strokeWidth={5} />
          <path d="M66 162 v20 M136 162 v20" strokeWidth={10} />
        </g>
      )
    case 'piggy-bank':
      return (
        <g>
          <ellipse cx={142} cy={170} rx={20} ry={15} fill="#FFC6D8" stroke="#F28DB2" strokeWidth={3} />
          <rect x={136} y={154} width={10} height={3} rx={1.5} fill="#E2779F" />
          <circle cx={150} cy={166} r={2} fill={INK} />
        </g>
      )
    case 'eat':
      return (
        <g>
          <ellipse cx={100} cy={176} rx={26} ry={9} fill="#fff" stroke="#F6E3EE" strokeWidth={3} />
          <circle cx={92} cy={170} r={7} fill="#FFB98A" />
          <circle cx={106} cy={169} r={7} fill="#8FD3B6" />
        </g>
      )
    default:
      return null
  }
}

function sparkles(pose: BasePose) {
  if (pose === 'happy-jump' || pose === 'star-cloud' || pose === 'crown' || pose === 'hello')
    return (
      <g fill="#FFD86B">
        <path d="M30 60 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 l8 -3z" />
        <path d="M172 104 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 l6 -2z" fill="#F7A8C4" />
      </g>
    )
  return null
}

/** Dấu hiệu tính khí: giọt mồ hôi + hơi "hừ" (khó chịu), dấu 💢 + khói trên đầu (giận). */
function MoodMarks({ mood }: { mood: BongMood }) {
  if (mood === 'kho-chiu')
    return (
      <g>
        <path d="M156 92 q-7 10 0 13 q7 -3 0 -13z" fill="#9FC5F0" stroke="#7FAEE0" strokeWidth={1.5} />
        <g fill="#E5DDEA">
          <circle cx={44} cy={148} r={5} />
          <circle cx={34} cy={142} r={3.5} />
        </g>
      </g>
    )
  if (mood === 'gian')
    return (
      <g>
        <g transform="translate(156 74)" stroke="#E8505B" strokeWidth={5} strokeLinecap="round" fill="none">
          <path d="M-13 -4 q9 0 9 -9" />
          <path d="M4 -13 q0 9 9 9" />
          <path d="M13 4 q-9 0 -9 9" />
          <path d="M-4 13 q0 -9 -9 -9" />
        </g>
        <g fill="#D9D0DE" opacity={0.9}>
          <circle cx={40} cy={76} r={7} className="steam" />
          <circle cx={30} cy={62} r={5} className="steam" />
          <circle cx={24} cy={50} r={3.5} className="steam" />
        </g>
      </g>
    )
  return null
}

export function BongSvg({ pose, wear, mood = 'hien' }: { pose: BongPose; wear?: Wear | null; mood?: BongMood }) {
  pose = basePose(pose)
  const base = faceOf[pose]
  const face: Face = mood === 'hien' ? base : mood === 'gian' ? 'angry' : 'annoyed'
  const lift = pose === 'happy-jump' ? -8 : 0
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label="Bé Bông" className="h-full w-full overflow-visible">
      {pose === 'star-cloud' && (
        <g fill="#fff" stroke="#EEE7FF" strokeWidth={3}>
          <ellipse cx={100} cy={186} rx={78} ry={16} />
          <circle cx={62} cy={178} r={18} />
          <circle cx={138} cy={178} r={20} />
        </g>
      )}
      {sparkles(pose)}
      <g transform={`translate(0 ${lift})`}>
        {/* tai */}
        <g transform={pose === 'sad-hug' || pose === 'sleep' ? 'rotate(-18 76 70)' : 'rotate(-10 76 70)'}>
          <ellipse cx={76} cy={44} rx={16} ry={38} fill="#fff" stroke={BODY_LINE} strokeWidth={3} />
          <ellipse cx={76} cy={48} rx={8} ry={27} fill={PINK} opacity={0.7} />
        </g>
        <g transform={pose === 'sad-hug' || pose === 'sleep' ? 'rotate(22 124 70)' : 'rotate(12 124 70)'}>
          <ellipse cx={124} cy={44} rx={16} ry={38} fill="#fff" stroke={BODY_LINE} strokeWidth={3} />
          <ellipse cx={124} cy={48} rx={8} ry={27} fill={PINK} opacity={0.7} />
          {/* nơ hồng (giấu khi đội mũ / cài hoa) */}
          <g transform="translate(124 26)" display={hidesBow(wear) ? 'none' : undefined}>
            <path d="M0 0 L-17 -10 Q-21 0 -17 10 Z" fill={PINK_DEEP} stroke="#E2779F" strokeWidth={2} strokeLinejoin="round" />
            <path d="M0 0 L17 -10 Q21 0 17 10 Z" fill={PINK_DEEP} stroke="#E2779F" strokeWidth={2} strokeLinejoin="round" />
            <circle r={5} fill="#FFC6D8" stroke="#E2779F" strokeWidth={2} />
          </g>
        </g>
        {/* thân tròn */}
        <ellipse cx={100} cy={124} rx={64} ry={58} fill="#fff" stroke={BODY_LINE} strokeWidth={3} />
        {/* má hồng */}
        <ellipse cx={64} cy={132} rx={11} ry={7} fill={PINK} opacity={0.75} />
        <ellipse cx={136} cy={132} rx={11} ry={7} fill={PINK} opacity={0.75} />
        {mood === 'gian' && (
          <g fill="#FF5A6E" opacity={0.55}>
            <ellipse cx={64} cy={132} rx={14} ry={9} />
            <ellipse cx={136} cy={132} rx={14} ry={9} />
          </g>
        )}
        <Eyes face={face} />
        <Mouth face={face} />
        <WearMid wear={wear} />
        <Prop pose={pose} />
        <WearTop wear={wear} noHat={pose === 'crown'} />
      </g>
      <MoodMarks mood={face === 'angry' ? 'gian' : face === 'annoyed' ? 'kho-chiu' : 'hien'} />
    </svg>
  )
}

export default function Bong({
  pose = 'hello',
  size = 96,
  className = '',
  wear,
  mood,
  talking,
  live: liveLook,
}: {
  pose?: BongPose
  size?: number
  className?: string
  /** phụ kiện; bỏ trống = theo dịp lễ đang diễn ra, null = không đeo */
  wear?: Wear | null
  /** tính khí; bỏ trống = theo tính khí hiện tại của Bông */
  mood?: BongMood
  /** đang nói: nhún nhún theo lời */
  talking?: boolean
  /** Bông "chính" của trang: mặc đồ theo buổi + đổi tình trạng theo chị (đói, mệt, nghèo…) */
  live?: boolean
}) {
  const [hop, setHop] = useState(0)
  const live = useBongMood().mood
  const m = mood ?? live
  const { h } = useCurrentHoliday()
  const w = wear === undefined ? h?.wear : wear
  const look = useLookNow()
  const lookPic = liveLook && m === 'hien' && look ? pic(look.pic) : undefined
  const png = lookPic ?? pngFor(pose, m, w)
  // Bông "sống": đang nói thì quay sang chào + nhép miệng; Bông trong ô thoại (talking có truyền) ở tư thế chào thì chớp mắt, kể cả dịp lễ
  const hasFrames = !!FRAMES.open && !!FRAMES.talk && !!FRAMES.blink
  const animated = hasFrames && m === 'hien' && !lookPic && (!!talking || (pose === 'hello' && (talking !== undefined || png === FRAMES.open)))
  const frame = useFrame(animated, talking)
  const badge = png && w && m === 'hien' && (animated || !png.includes(`holiday-${w}`)) && look?.kind !== 'state' ? WEAR_BADGE[w] : null
  return (
    <div
      className={`${/\b(absolute|fixed|sticky)\b/.test(className) ? '' : 'relative'} shrink-0 ${m === 'gian' ? 'bong-fume' : ''} ${className}`}
      style={{ width: size, height: size }}
      onPointerDown={() => setHop((h) => h + 1)}
    >
      {/* chạm vào Bông → Bông nhảy lên + thả tim */}
      <div key={hop} className={`h-full w-full ${hop ? 'bong-hop' : ''}`}>
        <div className={`h-full w-full ${talking ? 'bong-talk' : 'bong-idle'}`}>
          {animated ? (
            <div className="relative h-full w-full" role="img" aria-label="Bé Bông">
              {(Object.keys(FRAMES) as Frame[]).map((k) => (
                <img
                  key={k}
                  src={FRAMES[k]}
                  alt=""
                  draggable={false}
                  className="absolute inset-0 h-full w-full object-contain select-none"
                  style={{ opacity: frame === k ? 1 : 0 }}
                />
              ))}
            </div>
          ) : png ? (
            <img src={png} alt="Bé Bông" className="h-full w-full object-contain select-none" draggable={false} />
          ) : (
            <BongSvg pose={pose} wear={w} mood={m} />
          )}
        </div>
      </div>
      {badge && (
        <span aria-hidden className="pointer-events-none absolute right-[2%] bottom-[2%] leading-none" style={{ fontSize: size * 0.24 }}>
          {badge}
        </span>
      )}
      {hop > 0 && (
        <span key={`h${hop}`} aria-hidden className="float-up pointer-events-none absolute -top-1 right-0 text-lg text-pink">
          {m === 'gian' ? '💢' : m === 'kho-chiu' ? '💧' : '♡'}
        </span>
      )}
    </div>
  )
}
