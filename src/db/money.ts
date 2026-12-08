import { useLiveQuery } from 'dexie-react-hooks'
import { db, type FixedBill, type Transaction } from './db'
import { monthKey } from '../lib/money'
import { todayKey } from '../lib/date'

export function useMonthTx(month: string): Transaction[] | undefined {
  return useLiveQuery(
    async () =>
      (await db.transactions.where('date').between(`${month}-01`, `${month}-31`, true, true).toArray()).sort(
        (a, b) => b.date.localeCompare(a.date) || (b.id ?? 0) - (a.id ?? 0),
      ),
    [month],
  )
}

/** Ngân sách của tháng — chưa đặt riêng thì dùng tháng gần nhất trước đó. */
export async function budgetFor(month: string): Promise<number | null> {
  const exact = await db.budgets.get(month)
  if (exact) return exact.amount
  const prev = (await db.budgets.where('month').below(month).toArray()).sort((a, b) => b.month.localeCompare(a.month))[0]
  return prev?.amount ?? null
}

export function useBudget(month: string) {
  return useLiveQuery(() => budgetFor(month), [month])
}

export async function addTx(t: Omit<Transaction, 'id' | 'moodAtTime'>) {
  const log = await db.dayLogs.get(t.date)
  return db.transactions.add({ ...t, moodAtTime: log?.mood })
}

export const totals = (txs: Transaction[]) => {
  let inc = 0
  let out = 0
  for (const t of txs) t.type === 'in' ? (inc += t.amount) : (out += t.amount)
  return { inc, out }
}

/** Ngày hạn tháng này của 1 khoản cố định (ngày 31 ở tháng ngắn → ngày cuối tháng). */
export function dueDate(b: FixedBill, now = new Date()): string {
  const y = now.getFullYear()
  const m = now.getMonth()
  const last = new Date(y, m + 1, 0).getDate()
  const d = Math.min(b.dayOfMonth, last)
  return `${monthKey(now)}-${String(d).padStart(2, '0')}`
}

/** Khoản cố định chưa trả tháng này & tới hạn trong vòng `days` ngày (kể cả đã qua hạn). */
export function useBillsDueSoon(days = 3) {
  return useLiveQuery(async () => {
    const bills = await db.fixedBills.toArray()
    const today = todayKey()
    const mk = monthKey(today)
    const lim = new Date()
    lim.setDate(lim.getDate() + days)
    const limKey = `${lim.getFullYear()}-${String(lim.getMonth() + 1).padStart(2, '0')}-${String(lim.getDate()).padStart(2, '0')}`
    return bills.filter((b) => b.lastPaidMonth !== mk && dueDate(b) <= limKey)
  }, [days])
}
