import { useState } from 'react'
/**
 * Icon vẽ tay (src/assets/icons/<tên>.png). Đưa vào emoji quen thuộc → có ảnh thì hiện ảnh, chưa có thì hiện emoji.
 * Thêm icon mới: thả file PNG vào thư mục, rồi thêm emoji ↔ tên vào bảng dưới.
 */
const files = import.meta.glob('../assets/icons/*.png', { eager: true, import: 'default' }) as Record<string, string>
export const iconPic = (name: string): string | undefined => files[`../assets/icons/${name}.png`]

const BY_EMOJI: Record<string, string> = {
  '🏠': 'home', '🗓': 'plan', '🖼': 'memory', '🔲': 'more',
  '📅': 'calendar', '✅': 'tasks', '🔥': 'streak', '📥': 'inbox', '📚': 'study', '📸': 'camera', '📔': 'journal',
  '🗺': 'map', '💌': 'letter', '🌈': 'mood', '⚡': 'energy', '🌙': 'sleep',
  '💧': 'water', '🩺': 'health', '🏋': 'gym', '🍽': 'meal', '🌸': 'period', '👗': 'body', '🛁': 'selfcare', '💰': 'money',
  '🎴': 'g-cards', '🧮': 'g-math', '🎨': 'g-color', '🎵': 'g-music', '🔢': 'g-numbers', '🧩': 'g-slide', '🔍': 'g-spot', '⭐': 'g-star',
  '🌠': 'g-catch', '🍓': 'g-berry', '🍬': 'g-candy', '🎈': 'g-bubble', '🏅': 'trophy', '🎞': 'recap', '⚙': 'settings', '⏰': 'alarm',
  '📖': 'media', '🎬': 'media', '🫙': 'wishjar', '🎂': 'people', '📰': 'news', '🍿': 'picks', '💬': 'chat', '🙋': 'ask', '🎮': 'games',
}
const clean = (e: string) => e.replace(/️/g, '').trim()
export const picFor = (emoji: string) => {
  const n = BY_EMOJI[clean(emoji)]
  return n ? iconPic(n) : undefined
}

const failed = new Set<string>()
export default function Emo({ e, size = 30, className = '' }: { e: string; size?: number; className?: string }) {
  const [, redraw] = useState(0)
  const src = picFor(e)
  if (!src || failed.has(src)) return <span className={`leading-none ${className}`} style={{ fontSize: size * 0.9 }}>{e}</span>
  return <img src={src} alt="" aria-hidden width={size} height={size} draggable={false} className={`inline-block shrink-0 object-contain select-none ${className}`} style={{ width: size, height: size }}
      onError={() => {
        failed.add(src)
        redraw((n) => n + 1)
      }}
    />
}

/** Nhãn kiểu "📸 Ảnh" → icon + chữ. */
const LEAD = /^(\p{Extended_Pictographic}️?)\s*/u
export function EmoLabel({ label, size = 20 }: { label: string; size?: number }) {
  const m = label.match(LEAD)
  if (!m || !picFor(m[1])) return <>{label}</>
  return (
    <span className="inline-flex items-center gap-1.5">
      <Emo e={m[1]} size={size} />
      {label.slice(m[0].length)}
    </span>
  )
}
