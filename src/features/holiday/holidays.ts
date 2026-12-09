/**
 * Các dịp lễ: khi nào bật, Bông đeo gì, màn hình trang trí ra sao.
 * Tết Nguyên Đán và Trung thu theo âm lịch nên ghi sẵn ngày dương lịch từng năm.
 */
import { useSyncExternalStore } from 'react'

export type HolidayId = 'noel' | 'newyear' | 'tet' | 'valentine' | 'women' | 'midautumn' | 'vnwomen' | 'halloween' | 'birthday'

/** Phụ kiện Bông đeo */
export type Wear = 'santa' | 'party' | 'tet' | 'hearts' | 'flowers' | 'lantern' | 'witch'

export interface Holiday {
  id: HolidayId
  name: string
  emoji: string
  /** mô tả ngắn trong Cài đặt */
  desc: string
  wear: Wear
  /** ngày chính (để đếm ngược), dạng Date */
  main: (now: Date) => Date
  /** có đang trong mùa lễ không */
  active: (now: Date, birthday?: string | null) => boolean
}

const TET: Record<number, string> = { 2026: '2026-02-17', 2027: '2027-02-06', 2028: '2028-01-26', 2029: '2029-02-13', 2030: '2030-02-03', 2031: '2031-01-23', 2032: '2032-02-11' }
const TRUNG_THU: Record<number, string> = { 2026: '2026-09-25', 2027: '2027-09-15', 2028: '2028-10-03', 2029: '2029-09-22', 2030: '2030-09-12', 2031: '2031-10-01', 2032: '2032-09-19' }

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d)
const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const diffDays = (a: Date, b: Date) => Math.round((startOf(a).getTime() - startOf(b).getTime()) / 86_400_000)
const fromIso = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return day(y, m, d)
}
/** now nằm trong [main - before, main + after] */
const around = (now: Date, main: Date, before: number, after: number) => {
  const k = diffDays(now, main)
  return k >= -before && k <= after
}
/** Ngày lễ cố định trong năm: lấy lần gần nhất (năm nay hoặc năm sau) */
const yearly = (m: number, d: number) => (now: Date) => {
  const t = day(now.getFullYear(), m, d)
  return diffDays(now, t) > 7 ? day(now.getFullYear() + 1, m, d) : t
}
const lunar = (table: Record<number, string>) => (now: Date) => {
  const y = now.getFullYear()
  const t = table[y] ? fromIso(table[y]) : null
  if (t && diffDays(now, t) <= 7) return t
  return table[y + 1] ? fromIso(table[y + 1]) : (t ?? now)
}

export const HOLIDAYS: Holiday[] = [
  {
    id: 'birthday',
    name: 'Sinh nhật mình',
    emoji: '🎂',
    desc: 'Bánh kem, bóng bay, hoa giấy',
    wear: 'party',
    main: (now) => now,
    active: (now, bd) => {
      if (!bd || !/^\d{2}-\d{2}$/.test(bd)) return false
      const [m, d] = bd.split('-').map(Number)
      return around(now, day(now.getFullYear(), m, d), 1, 0)
    },
  },
  {
    id: 'tet',
    name: 'Tết Nguyên Đán',
    emoji: '🧧',
    desc: 'Hoa mai, đèn lồng, lì xì, bánh chưng',
    wear: 'tet',
    main: lunar(TET),
    active: (now) => around(now, lunar(TET)(now), 14, 6),
  },
  {
    id: 'newyear',
    name: 'Năm mới',
    emoji: '🎆',
    desc: 'Pháo hoa, mũ tiệc, kim tuyến',
    wear: 'party',
    main: (now) => (now.getMonth() === 0 ? day(now.getFullYear(), 1, 1) : day(now.getFullYear() + 1, 1, 1)),
    active: (now) => (now.getMonth() === 11 && now.getDate() >= 29) || (now.getMonth() === 0 && now.getDate() <= 2),
  },
  {
    id: 'noel',
    name: 'Giáng sinh',
    emoji: '🎄',
    desc: 'Cây thông, tuyết rơi, mũ ông già Noel',
    wear: 'santa',
    main: yearly(12, 25),
    active: (now) => now.getMonth() === 11 && now.getDate() >= 1 && now.getDate() <= 28,
  },
  {
    id: 'valentine',
    name: 'Valentine',
    emoji: '💝',
    desc: 'Tim bay, thư tình, hoa hồng',
    wear: 'hearts',
    main: yearly(2, 14),
    active: (now) => now.getMonth() === 1 && now.getDate() >= 8 && now.getDate() <= 14,
  },
  {
    id: 'women',
    name: 'Quốc tế Phụ nữ 8/3',
    emoji: '💐',
    desc: 'Vòng hoa, cánh hoa rơi, bó hoa',
    wear: 'flowers',
    main: yearly(3, 8),
    active: (now) => now.getMonth() === 2 && now.getDate() >= 5 && now.getDate() <= 8,
  },
  {
    id: 'midautumn',
    name: 'Trung thu',
    emoji: '🏮',
    desc: 'Trăng rằm, lồng đèn ông sao, bánh trung thu',
    wear: 'lantern',
    main: lunar(TRUNG_THU),
    active: (now) => around(now, lunar(TRUNG_THU)(now), 10, 1),
  },
  {
    id: 'vnwomen',
    name: 'Phụ nữ Việt Nam 20/10',
    emoji: '🌷',
    desc: 'Tulip, vòng hoa, cánh hoa rơi',
    wear: 'flowers',
    main: yearly(10, 20),
    active: (now) => now.getMonth() === 9 && now.getDate() >= 17 && now.getDate() <= 20,
  },
  {
    id: 'halloween',
    name: 'Halloween',
    emoji: '🎃',
    desc: 'Bí ngô, dơi, mũ phù thuỷ (dễ thương thôi)',
    wear: 'witch',
    main: yearly(10, 31),
    active: (now) => now.getMonth() === 9 && now.getDate() >= 24,
  },
]

export const byId = (id: string) => HOLIDAYS.find((h) => h.id === id) ?? null

/** Dịp lễ đang diễn ra (theo thứ tự ưu tiên ở trên). */
export function holidayOn(now: Date, birthday?: string | null): Holiday | null {
  return HOLIDAYS.find((h) => h.active(now, birthday)) ?? null
}

/** Còn bao nhiêu ngày tới ngày chính (0 = hôm nay, âm = đã qua). */
export function daysTo(h: Holiday, now = new Date()) {
  return diffDays(h.main(now), now)
}

/* ---- Dịp lễ đang dùng (cả app đọc chung, Bông đọc để đeo phụ kiện) ---- */
let current: { h: Holiday | null; fx: boolean } = { h: null, fx: true }
const subs = new Set<() => void>()
export function setCurrentHoliday(h: Holiday | null, fx: boolean) {
  if (current.h?.id === h?.id && current.fx === fx) return
  current = { h, fx }
  subs.forEach((f) => f())
}
const sub = (cb: () => void) => {
  subs.add(cb)
  return () => subs.delete(cb)
}
export const useCurrentHoliday = () => useSyncExternalStore(sub, () => current)
export const holidayNow = () => current.h
