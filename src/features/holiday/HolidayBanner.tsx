import { useState } from 'react'
import Bong, { type BongPose } from '../../components/Bong'
import { useVoice } from '../../lib/useVoice'
import { daysTo, useCurrentHoliday, type HolidayId } from './holidays'
import { darkScene, Scene } from './scenes'
import { useBongMood, type BongMood } from '../../lib/bongMood'
import { usePlanSnap } from '../today/homePlan'

const SHORT: Record<HolidayId, string> = {
  noel: 'Noel',
  tet: 'Tết',
  newyear: 'năm mới',
  valentine: 'Valentine',
  women: 'ngày 8/3',
  midautumn: 'Trung thu',
  vnwomen: 'ngày 20/10',
  halloween: 'Halloween',
  birthday: 'sinh nhật',
}

const POSE: Record<HolidayId, BongPose> = {
  noel: 'happy-jump',
  tet: 'hello',
  newyear: 'star-cloud',
  valentine: 'hello',
  women: 'flower',
  midautumn: 'hello',
  vnwomen: 'flower',
  halloween: 'happy-jump',
  birthday: 'happy-jump',
}

function greet(id: HolidayId, you: string) {
  switch (id) {
    case 'noel':
      return `Giáng sinh an lành nha ${you}! 🎄`
    case 'tet':
      return `Chúc ${you} năm mới an khang 🧧`
    case 'newyear':
      return `Năm mới rực rỡ nha ${you}! 🎆`
    case 'valentine':
      return `Valentine ngọt ngào nha ${you} 💝`
    case 'women':
      return `8/3 thật xinh, thật vui nha ${you} 💐`
    case 'vnwomen':
      return `20/10 dịu dàng, bình yên nha ${you} 🌷`
    case 'midautumn':
      return `Trung thu đoàn viên nha ${you} 🏮`
    case 'halloween':
      return `Halloween vui nha ${you}, có em nè 🎃`
    case 'birthday':
      return `Chúc mừng sinh nhật ${you}! 🎂`
  }
}

function sub(id: HolidayId, n: number) {
  if (id === 'birthday') return n === 0 ? 'Hôm nay là ngày của mình đó ✨' : 'Mai là sinh nhật rồi nè 🎈'
  if (id === 'valentine' && n > 0) return `Còn ${n} ngày nữa là Valentine 💗`
  if (id === 'tet' && n === 1) return 'Tối nay giao thừa rồi đó 🎇'
  if (n > 0) return `Còn ${n} ngày nữa là ${SHORT[id]}`
  if (n === 0) return `Hôm nay là ${SHORT[id]} rồi nè! ✨`
  return `${SHORT[id][0].toUpperCase()}${SHORT[id].slice(1)} vẫn còn vui nè ✨`
}

/** Khó chịu / giận: lấy dịp lễ ra răn đe. */
function moodGreet(m: BongMood, id: HolidayId, you: string) {
  if (m === 'gian') return `${you.charAt(0).toUpperCase() + you.slice(1)}!! ${SHORT[id][0].toUpperCase() + SHORT[id].slice(1)} tới nơi rồi đó 💢`
  return `${SHORT[id][0].toUpperCase() + SHORT[id].slice(1)} sắp tới rồi đó ${you} 😑`
}
function moodSub(m: BongMood, id: HolidayId, n: number) {
  const when = n > 0 ? `Còn ${n} ngày nữa là ${SHORT[id]}` : `Hôm nay là ${SHORT[id]} rồi`
  if (m === 'gian') return n > 0 ? `${when}, cứ đà này tới đó chị khỏi đi chơi luôn!` : `${when} mà chị sống vậy đó hả?!`
  return n > 0 ? `${when}. Lo sống cho đàng hoàng đi rồi hẵng tính chơi 🙄` : `${when}, mà nhìn chị kìa 🙄`
}

/** Tranh vẽ tay cho từng dịp (src/assets/holiday/<id>.jpg); chưa có thì dùng cảnh vẽ code. */
const ART = import.meta.glob('../../assets/holiday/*.jpg', { eager: true, import: 'default' }) as Record<string, string>
const ART_DARK = new Set<HolidayId>(['newyear', 'midautumn', 'halloween'])

/** Thiệp trang trí lễ trên màn Hôm nay (bấm ✕ để ẩn trong hôm nay). */
export default function HolidayBanner() {
  const { h } = useCurrentHoliday()
  const v = useVoice()
  const mood = useBongMood().mood
  const plan = usePlanSnap()
  const aiLine = plan?.mood === mood ? plan.holiday : undefined
  const key = `dm-holiday-hide-${new Date().toLocaleDateString('sv-SE')}-${h?.id}`
  const [hidden, setHidden] = useState(() => !!localStorage.getItem(key))
  if (!h || hidden) return null
  const n = daysTo(h)
  const art = ART[`../../assets/holiday/${h.id}.jpg`]
  const dark = art ? ART_DARK.has(h.id) : darkScene(h.id)
  return (
    <section className="pop-in relative mt-4 min-h-[176px] overflow-hidden rounded-[24px] shadow-sm">
      {art ? (
        <img src={art} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover object-right" />
      ) : (
        <Scene id={h.id} year={h.main(new Date()).getFullYear()} />
      )}
      <div className={`relative z-[1] max-w-[60%] p-4 pb-5 ${dark ? 'text-white' : 'text-[#5A3550]'}`} style={dark ? { textShadow: '0 1px 6px rgba(0,0,0,0.35)' } : undefined}>
        <p className={`text-[12px] font-extrabold tracking-wide uppercase ${dark ? 'text-[#FFE08A]' : 'text-[#D9578A]'}`}>
          {h.emoji} {h.name}
        </p>
        <p className="mt-1 text-[16px] leading-snug font-extrabold">{mood === 'hien' ? greet(h.id, v.you) : moodGreet(mood, h.id, v.you)}</p>
        <p className="mt-1 line-clamp-4 text-[13px] leading-snug font-semibold opacity-90">{aiLine || (mood === 'hien' ? sub(h.id, n) : moodSub(mood, h.id, n))}</p>
      </div>
      <Bong pose={POSE[h.id]} size={72} className="absolute right-2 bottom-[-4px] z-[1]" />
      <button
        className={`absolute top-2 right-2 z-[2] grid h-7 w-7 place-items-center rounded-full text-sm ${dark ? 'bg-black/25 text-white' : 'bg-white/60 text-[#5A3550]'}`}
        aria-label="Ẩn thiệp hôm nay"
        onClick={() => {
          localStorage.setItem(key, '1')
          setHidden(true)
        }}
      >
        ✕
      </button>
    </section>
  )
}
