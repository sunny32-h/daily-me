import Dexie, { type EntityTable, type Table } from 'dexie'

/** Ngày luôn lưu dạng chuỗi 'YYYY-MM-DD' theo giờ máy. Giờ dạng 'HH:mm'. */

export interface SettingRow {
  key: string
  value: unknown
}

export interface DayLog {
  date: string
  mood?: number // 1 tệ … 5 rất vui
  moodTags?: string[]
  energy?: number // 1–5
  sleepStart?: string
  sleepEnd?: string
  water?: number
  steps?: number
  screenTimeMin?: number
  mealsOk?: boolean
  isRestDay?: boolean
  isSoftMode?: boolean
  softModeAsked?: boolean
  journal?: string
  happyThings?: string[]
  randomDate?: string
  /** Lời nhận xét của Bông AI về nhật ký ngày này */
  bongComment?: string
  updatedAt?: number
}

export interface Task {
  id?: number
  title: string
  date: string
  time?: string
  label?: string
  notes?: string
  priority?: 1 | 2 | 3
  done: 0 | 1
  doneAt?: number
  postponeCount: number
  source: 'manual' | 'inbox' | 'softmode'
  createdAt: number
}

export interface Photo {
  id?: number
  date: string
  blob: Blob
  thumbBlob: Blob
  caption?: string
  mood?: number
  tags?: string[]
  lat?: number
  lng?: number
  placeName?: string
  /** Bông AI xem ảnh: thấy gì + chữ đọc được trong ảnh */
  aiNote?: string
  createdAt: number
}

/** Một bữa ăn / món uống trong ngày */
export interface Meal {
  id?: number
  date: string
  time: string // HH:MM
  items: string
  photoBlob?: Blob
  /** calo ước tính (Bông AI đoán, chỉ để tham khảo) */
  kcal?: number
  kcalNote?: string
  createdAt: number
}

export interface Habit {
  id?: number
  name: string
  icon: string
  /** 1 = Thứ Hai … 7 = Chủ nhật */
  daysOfWeek: number[]
  reminderTime?: string
  createdAt: number
  archived?: boolean
}

export interface HabitCheck {
  habitId: number
  date: string
  done: 0 | 1
}

export type InboxType = 'task' | 'event' | 'money' | 'goal' | 'wish' | 'note'

export interface InboxItem {
  id?: number
  text: string
  createdAt: number
  suggestedType?: InboxType
  processed: 0 | 1
  processedAs?: InboxType
}

export interface Wish {
  id?: number
  text: string
  createdAt: number
  /** 'wish' = điều ước trong lọ, 'bucket' = bucket list */
  kind?: 'wish' | 'bucket'
  fulfilled?: boolean
  fulfilledAt?: number
  fulfilledNote?: string
  fulfilledPhotoId?: number
}

export interface Media {
  id?: number
  type: 'book' | 'movie' | 'series'
  title: string
  status: 'want' | 'doing' | 'done'
  rating?: number
  review?: string
  coverBlob?: Blob
  doneAt?: string
  createdAt: number
}

export interface Person {
  id?: number
  name: string
  relation?: string
  /** 'MM-DD' hoặc 'YYYY-MM-DD' */
  birthday?: string
  importantDates?: { label: string; date: string }[]
  giftIdeas?: string
}

export interface Letter {
  id?: number
  content: string
  openDate: string
  createdAt: number
  opened?: boolean
  occasion?: string
}

export interface Place {
  id?: number
  lat: number
  lng: number
  title: string
  note?: string
  date: string
  createdAt: number
}

export interface BadgeRow {
  id: string
  unlockedAt: number
}

export interface Goal {
  id?: number
  title: string
  year: number
  month?: number
  milestones: { text: string; done: boolean }[]
}

export interface Transaction {
  id?: number
  date: string
  amount: number
  type: 'in' | 'out'
  category: string
  note?: string
  moodAtTime?: number
}

export interface FixedBill {
  id?: number
  name: string
  amount: number
  dayOfMonth: number
  /** 'YYYY-MM' của tháng đã trả gần nhất */
  lastPaidMonth?: string
}

export interface Budget {
  month: string // 'YYYY-MM'
  amount: number
}

export interface SavingsGoal {
  id?: number
  name: string
  icon?: string
  target: number
  saved: number
  deposits?: { date: string; amount: number }[]
}

export interface Period {
  id?: number
  startDate: string
  endDate?: string
  symptoms?: { date: string; items: string[] }[]
}

export interface Exercise {
  name: string
  sets: number
  reps: number
  weight?: number
}

export interface Workout {
  id?: number
  date: string
  exercises: Exercise[]
  note?: string
}

export interface BodyEntry {
  id?: number
  date: string
  photoBlob?: Blob
  feeling?: string
  measurements?: Record<string, number>
  weight?: number
}

export interface Course {
  id?: number
  name: string
  credits: number
  score10?: number
  semester: string
}

export interface TimetableRow {
  id?: number
  dayOfWeek: number // 1 = T2 … 7 = CN
  start: string
  end: string
  subject: string
  room?: string
}

export interface StudySession {
  id?: number
  date: string
  minutes: number
  /** học môn gì (tuỳ chọn) */
  subject?: string
  /** lúc xong phiên (ms) */
  at?: number
}

export interface TextItem {
  id?: number
  text: string
}

export type ChatMode = 'tam-su' | 'loi-khuyen' | 'ke-hoach'

export interface AiChat {
  id?: number
  mode: ChatMode
  role: 'user' | 'bong'
  text: string
  createdAt: number
}

export interface MonthlyReset {
  month: string // 'YYYY-MM'
  best?: string
  letGo?: string
  next?: string
  savedAt: number
}

let lastId = 0
/** Mã số duy nhất: mili-giây × 1000 + số ngẫu nhiên (vẫn nằm trong giới hạn số nguyên an toàn của JS). */
export function newId(): number {
  let id = Date.now() * 1000 + Math.floor(Math.random() * 1000)
  if (id <= lastId) id = lastId + 1
  lastId = id
  return id
}

export class DailyMeDB extends Dexie {
  settings!: Table<SettingRow, string>
  dayLogs!: Table<DayLog, string>
  tasks!: EntityTable<Task, 'id'>
  photos!: EntityTable<Photo, 'id'>
  selfCare!: EntityTable<TextItem, 'id'>
  randomDates!: EntityTable<TextItem, 'id'>
  // Các bảng của những đợt sau — khai báo sẵn để không phải đổi cấu trúc về sau.
  habits!: EntityTable<Habit, 'id'>
  habitChecks!: Table<HabitCheck, [number, string]>
  inboxItems!: EntityTable<InboxItem, 'id'>
  transactions!: EntityTable<Transaction, 'id'>
  fixedBills!: EntityTable<FixedBill, 'id'>
  budgets!: Table<Budget, string>
  savingsGoals!: EntityTable<SavingsGoal, 'id'>
  periods!: EntityTable<Period, 'id'>
  workouts!: EntityTable<Workout, 'id'>
  bodyEntries!: EntityTable<BodyEntry, 'id'>
  courses!: EntityTable<Course, 'id'>
  timetable!: EntityTable<TimetableRow, 'id'>
  studySessions!: EntityTable<StudySession, 'id'>
  media!: EntityTable<Media, 'id'>
  goals!: EntityTable<Goal, 'id'>
  wishes!: EntityTable<Wish, 'id'>
  people!: EntityTable<Person, 'id'>
  letters!: EntityTable<Letter, 'id'>
  badges!: Table<BadgeRow, string>
  places!: EntityTable<Place, 'id'>
  monthlyResets!: Table<MonthlyReset, string>
  aiChats!: EntityTable<AiChat, 'id'>
  meals!: EntityTable<Meal, 'id'>

  constructor() {
    super('daily-me')
    this.version(1).stores({
      settings: 'key',
      dayLogs: 'date',
      tasks: '++id, date, done, source',
      photos: '++id, date, createdAt',
      selfCare: '++id',
      randomDates: '++id',
      habits: '++id',
      habitChecks: '[habitId+date], habitId, date',
      inboxItems: '++id, createdAt, processed',
      transactions: '++id, date, type, category',
      fixedBills: '++id',
      budgets: 'month',
      savingsGoals: '++id',
      periods: '++id, startDate',
      workouts: '++id, date',
      bodyEntries: '++id, date',
      courses: '++id, semester',
      timetable: '++id, dayOfWeek',
      studySessions: '++id, date',
      media: '++id, type, status',
      goals: '++id, year',
      wishes: '++id, createdAt',
      people: '++id',
      letters: '++id, openDate',
      badges: 'id',
      monthlyResets: 'month',
      aiChats: '++id, createdAt',
    })
    // v2 (đợt 4): ghim tay trên bản đồ ký ức
    this.version(2).stores({ places: '++id, date' })
    // v3: nhật ký ăn uống
    this.version(3).stores({ meals: '++id, date' })

    // Mã số mới dạng "thời gian + ngẫu nhiên" thay vì 1, 2, 3… để nhiều máy cùng đồng bộ không bị trùng
    for (const t of this.tables)
      if (t.schema.primKey.auto)
        t.hook('creating', (pk, obj: { id?: number }) => {
          if (pk === undefined && obj.id === undefined) {
            obj.id = newId()
            return obj.id
          }
        })
  }
}

export const db = new DailyMeDB()

export const DEFAULT_SELF_CARE = [
  'Đắp mặt nạ',
  'Đọc vài trang sách',
  'Đi dạo 15 phút',
  'Nghe một album yêu thích',
  'Tắm nước ấm thật lâu',
  'Pha một ly trà',
  'Ngủ trưa 20 phút',
  'Cắm hoa',
]

export const DEFAULT_RANDOM_DATES = [
  'Đi uống trà đào',
  'Ghé nhà sách',
  'Xem một bộ phim',
  'Đi dạo công viên',
  'Ăn một món chưa thử bao giờ',
  'Ngồi cafe đọc sách',
  'Chụp 5 tấm ảnh đẹp quanh nhà',
  'Mua một bó hoa nhỏ',
  'Nấu một món mới',
  'Gọi điện cho người thân',
]

export async function seedDefaults() {
  await db.transaction('rw', db.selfCare, db.randomDates, async () => {
    if ((await db.selfCare.count()) === 0) await db.selfCare.bulkAdd(DEFAULT_SELF_CARE.map((text) => ({ text })))
    if ((await db.randomDates.count()) === 0)
      await db.randomDates.bulkAdd(DEFAULT_RANDOM_DATES.map((text) => ({ text })))
  })
}
