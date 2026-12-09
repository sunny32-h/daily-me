import type { Pronoun, Settings } from '../db/settings'
import type { BongMood } from './bongMood'
import type { BongPose } from '../components/Bong'

/** Giọng Bông: em gái nhỏ, xưng "em", gọi "chị + tên". */
export interface Voice {
  /** "chị Sunny" */
  you: string
  /** "Chị Sunny" (đầu câu) */
  You: string
  /** "chị" */
  p: Pronoun
  /** "Chị" */
  P: string
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function voiceOf(s: Pick<Settings, 'name' | 'pronoun'>): Voice {
  const you = s.name ? `${s.pronoun} ${s.name}` : s.pronoun
  return { you, You: cap(you), p: s.pronoun, P: cap(s.pronoun) }
}

export function pick<T>(arr: T[], seed?: number): T {
  const i = seed === undefined ? Math.floor(Math.random() * arr.length) : Math.abs(seed) % arr.length
  return arr[i]
}

/** Số dùng làm "hạt giống" để câu nói đổi theo ngày nhưng không nhảy liên tục. */
export function daySeed(key: string): number {
  let h = 0
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) | 0
  return h
}

export function greeting(v: Voice, now = new Date(), mood: BongMood = 'hien'): string {
  const h = now.getHours()
  if (mood === 'gian') return h < 5 || h >= 23 ? `${v.You}!! Mấy giờ rồi hả?! 💢` : `${v.You}!! Lại đây em nói chuyện 💢`
  if (mood === 'kho-chiu') return h < 5 || h >= 23 ? `Giờ này còn thức hả ${v.you} 😑` : `${v.You} à… em có chuyện muốn nói 😑`
  if (h < 5) return `Khuya rồi nè ${v.you} 🌙`
  if (h < 11) return `Chào buổi sáng ${v.you} ☀️`
  if (h < 13) return `Chào buổi trưa ${v.you} ♡`
  if (h < 18) return `Chào buổi chiều ${v.you} ✨`
  return `Chào buổi tối ${v.you} ♡`
}

export interface TodayContext {
  mood?: number
  energy?: number
  water: number
  tasksLeft: number
  tasksDone: number
  isRestDay?: boolean
  isSoftMode?: boolean
  hour: number
}

export function bongLine(v: Voice, c: TodayContext, seed: number, mood: BongMood = 'hien'): { text: string; pose: BongPose } {
  if (mood === 'gian' && !c.isSoftMode && !(c.mood !== undefined && c.mood <= 2))
    return {
      pose: 'hello',
      text: pick(
        [
          `Em hết chịu nổi rồi đó ${v.p}! ${c.tasksLeft ? `Còn ${c.tasksLeft} việc chưa làm kìa! ` : ''}Bỏ điện thoại xuống, làm cho xong rồi ĐI NGỦ SỚM!`,
          `${v.You}! Nói bao nhiêu lần rồi?! Hôm nay mà còn thức khuya nữa là em giận luôn đó!`,
        ],
        seed,
      ),
    }
  if (mood === 'kho-chiu' && !c.isSoftMode && !(c.mood !== undefined && c.mood <= 2))
    return {
      pose: 'thinking',
      text: pick(
        [
          `Thật à ${v.p}? ${c.tasksLeft ? `Còn ${c.tasksLeft} việc để đó` : 'Cứ sống kiểu này'} hoài sao được. Làm đi rồi nghỉ 😑`,
          `${v.P} định để em nhắc tới chừng nào nữa? Uống nước, ăn uống, ngủ cho đàng hoàng giùm em 🙄`,
        ],
        seed,
      ),
    }
  if (c.isRestDay)
    return {
      pose: 'sleep',
      text: pick(
        [
          `Hôm nay là ngày nghỉ của ${v.p} nè. Nghỉ ngơi cũng là một việc quan trọng đó ♡`,
          `Ngày nghỉ không tội lỗi nha ${v.p}! Chuỗi 🔥 của ${v.p} em giữ giùm rồi.`,
        ],
        seed,
      ),
    }
  if (c.isSoftMode)
    return {
      pose: 'sad-hug',
      text: pick(
        [
          `Hôm nay mình làm mấy việc nhỏ thôi, em ở đây nè.`,
          `${v.P} chỉ cần lo cho mình là đủ rồi. Từ từ thôi nha ♡`,
        ],
        seed,
      ),
    }
  if (c.mood !== undefined && c.mood <= 2)
    return {
      pose: 'sad-hug',
      text: pick(
        [
          `Hôm nay ${v.p} mệt hả? Em ôm ${v.p} một cái nè 🫂`,
          `Ngày nào cũng được phép không ổn mà ${v.p}. Em vẫn ở đây.`,
        ],
        seed,
      ),
    }
  if (c.water < 3 && c.hour >= 14)
    return { pose: 'drink-water', text: `${v.P} ơi uống nước chưaaa? Mới ${c.water}/8 ly à nha 💧` }
  if (c.tasksLeft === 0 && c.tasksDone > 0)
    return { pose: 'happy-jump', text: `Xong hết việc hôm nay rồi! ${v.P} giỏi quá trời luôn ✨` }
  if (c.mood !== undefined && c.mood >= 4)
    return {
      pose: 'happy-jump',
      text: pick([`Thấy ${v.p} vui là em cũng vui lây nè ♡`, `Hôm nay có chuyện gì vui kể em nghe với ✨`], seed),
    }
  if (c.hour >= 21)
    return {
      pose: 'sleep',
      text: pick(
        [
          `Hôm nay ${v.p} cũng đã làm rất tốt rồi đó! Ngủ sớm nha ♡`,
          `Trước khi ngủ, ${v.p} ghi vài dòng nhật ký hông?`,
        ],
        seed,
      ),
    }
  return {
    pose: 'hello',
    text: pick(
      [
        `Little steps, big changes nha ${v.p} ♡`,
        `Hôm nay mình đi từng bước nhỏ thôi, em đi cùng ${v.p} nè.`,
        `${v.P} nhớ uống nước, nhớ thở sâu, nhớ là ${v.p} giỏi lắm đó ✨`,
        `Em ở đây cổ vũ ${v.p} nè! Bắt đầu từ việc nhỏ nhất nha.`,
      ],
      seed,
    ),
  }
}

/** Số lần nhắc tối đa theo tính khí: Hiền 2 lần, Khó chịu / Giận 3 lần. */
export const nagMax = (mood: BongMood): 1 | 2 | 3 => (mood === 'hien' ? 2 : 3)

/** Câu nhắc tăng dần, giọng theo tính khí hiện tại của Bông. */
export function nagLine(v: Voice, what: string, attempt: 1 | 2 | 3, mood: BongMood): string {
  if (mood === 'gian') {
    if (attempt === 1) return `${v.You}!! Tới giờ ${what} rồi đó, đừng có để em nói lần hai 💢`
    if (attempt === 2) return `Em nói rồi mà! ${v.P} còn chưa ${what} nữa hả?! Đi NGAY cho em 😠`
    return `Lần thứ BA rồi đó ${v.p}! ${v.P} tính sao đây?! ${what.charAt(0).toUpperCase() + what.slice(1)} liền, không cãi! 💢💢`
  }
  if (mood === 'kho-chiu') {
    if (attempt === 1) return `Ủa ${v.p}, tới giờ ${what} rồi đó. Đừng nói là quên nha 😑`
    if (attempt === 2) return `Thật à ${v.p}? Vẫn chưa ${what} hả? Em nhắc lần hai rồi đó 😤`
    return `${v.You}! Lần ba rồi nha. ${v.P} có định ${what} không vậy 🙄`
  }
  if (attempt === 1) return `${v.P} ơi, tới giờ ${what} rồi nè 🐰`
  if (attempt === 2) return `${v.You}! Em thấy ${v.p} chưa ${what} đó nha 🥺`
  return `Em đứng đây chờ ${v.p} ${what} nãy giờ rồi đó, ${v.p} biết hông 🥲`
}

export const SOFT_TASKS = ['Uống một ly nước', 'Đi tắm', 'Ăn một bữa tử tế', 'Dọn giường']
