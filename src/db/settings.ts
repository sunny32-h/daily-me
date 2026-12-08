import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'

export type Pronoun = 'chị' | 'anh' | 'bạn'
export type ThemeMode = 'light' | 'dark' | 'system'
export type NagLevel = 'hien' | 'vua' | 'lay'

export interface Settings {
  onboarded: boolean
  name: string
  pronoun: Pronoun
  theme: ThemeMode
  nagLevel: NagLevel
  firstUseDate: string | null
  lastBackupAt: number | null
  backupNudgeDismissedAt: number | null
  moodTags: string[]
  /** Mục tiêu screen time mỗi ngày (phút) */
  screenGoalMin: number | null
  moneyCategories: string[]
  /** Sinh nhật của chủ app 'MM-DD' (dùng cho thư gửi tương lai) */
  birthday: string | null
  /** Bông AI được xem những loại dữ liệu nào (kinh nguyệt & ảnh mặc định tắt) */
  aiShare: AiShare
  /** Các mảng tin của Bản tin sáng */
  newsTopics: string[]
  /** Mã cổ phiếu theo dõi (FPT, VNM…) */
  stockWatch: string[]
  /** Những điều Bông biết thêm về mình (từ mục Bông hỏi) */
  aboutMe: string[]
  /** Trang trí lễ: 'auto' theo ngày, 'off' tắt, hoặc id 1 dịp lễ để xem thử */
  holiday: string
  /** Hiệu ứng rơi (tuyết, cánh hoa…) */
  holidayFx: boolean
}

export interface AiShare {
  mood: boolean
  journal: boolean
  health: boolean
  tasks: boolean
  money: boolean
  study: boolean
  period: boolean
  photos: boolean
}

export const DEFAULT_AI_SHARE: AiShare = {
  mood: true,
  journal: true,
  health: true,
  tasks: true,
  money: true,
  study: true,
  period: false,
  photos: false,
}

export const DEFAULT_MOOD_TAGS = ['Học tập', 'Công việc', 'Tình cảm', 'Sức khoẻ', 'Tiền bạc']

export const NEWS_TOPICS = ['Thời sự Việt Nam', 'Kinh tế & thị trường', 'Thế giới', 'Du lịch', 'Công nghệ & giải trí']

export const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  name: '',
  pronoun: 'chị',
  theme: 'system',
  nagLevel: 'vua',
  firstUseDate: null,
  lastBackupAt: null,
  backupNudgeDismissedAt: null,
  moodTags: DEFAULT_MOOD_TAGS,
  screenGoalMin: null,
  moneyCategories: ['Ăn uống', 'Cafe', 'Đi lại', 'Mua sắm', 'Học tập', 'Giải trí', 'Khác'],
  birthday: null,
  aiShare: DEFAULT_AI_SHARE,
  newsTopics: NEWS_TOPICS,
  stockWatch: [],
  aboutMe: [],
  holiday: 'auto',
  holidayFx: true,
}

export async function loadSettings(): Promise<Settings> {
  const rows = await db.settings.toArray()
  const s: Record<string, unknown> = { ...DEFAULT_SETTINGS }
  for (const r of rows) s[r.key] = r.value
  s.aiShare = { ...DEFAULT_AI_SHARE, ...(s.aiShare as object) }
  return s as unknown as Settings
}

/** Trả về undefined khi đang tải lần đầu. */
export function useSettings(): Settings | undefined {
  return useLiveQuery(loadSettings, [])
}

export async function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  await db.settings.put({ key, value })
}

export async function setSettings(patch: Partial<Settings>) {
  await db.settings.bulkPut(Object.entries(patch).map(([key, value]) => ({ key, value })))
}
