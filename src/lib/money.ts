/** 3200000 → "3.200.000 đ" */
export function fmtMoney(n: number): string {
  return `${Math.round(n).toLocaleString('vi-VN')} đ`
}

/** 3200000 → "3,2tr", 45000 → "45k" (dùng cho biểu đồ) */
export function shortMoney(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}tr`
  if (Math.abs(n) >= 1000) return `${Math.round(n / 1000)}k`
  return String(Math.round(n))
}

/** Đọc số tiền người dùng gõ: "45k", "1,5tr", "200.000" */
export function parseMoney(s: string): number {
  const t = s.trim().toLowerCase().replace(/\s/g, '')
  const m = t.match(/^(\d+(?:[.,]\d+)*)(k|nghìn|ngàn|tr|triệu|m)?$/)
  if (!m) return Number(t.replace(/\D/g, '')) || 0
  const unit = m[2]
  let num: number
  if (unit) num = Number(m[1].replace(',', '.').replace(/\.(?=\d{3}(\D|$))/g, ''))
  else num = Number(m[1].replace(/[.,]/g, ''))
  if (unit === 'k' || unit === 'nghìn' || unit === 'ngàn') num *= 1000
  if (unit === 'tr' || unit === 'triệu' || unit === 'm') num *= 1_000_000
  return Math.round(num) || 0
}

export const monthKey = (d: Date | string) => (typeof d === 'string' ? d.slice(0, 7) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
