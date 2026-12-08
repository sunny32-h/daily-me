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
  fulfilled?: boolean
  fulfilledPhotoId?: number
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

export interface TextItem {
  id?: number
  text: string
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
  fixedBills!: Table<any, number>
  budgets!: Table<any, string>
  savingsGoals!: Table<any, number>
  periods!: Table<any, number>
  workouts!: Table<any, number>
  bodyEntries!: Table<any, number>
  courses!: Table<any, number>
  timetable!: Table<any, number>
  studySessions!: Table<any, number>
  media!: Table<any, number>
  goals!: EntityTable<Goal, 'id'>
  wishes!: EntityTable<Wish, 'id'>
  people!: Table<any, number>
  letters!: Table<any, number>
  badges!: Table<any, string>
  monthlyResets!: Table<any, string>
  aiChats!: Table<any, number>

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
