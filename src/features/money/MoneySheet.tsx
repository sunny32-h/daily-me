import { useEffect, useState } from 'react'
import { db, type Transaction } from '../../db/db'
import { addTx, budgetFor, totals } from '../../db/money'
import { setSetting, useSettings } from '../../db/settings'
import { fmtMoney, monthKey, parseMoney } from '../../lib/money'
import { todayKey } from '../../lib/date'
import { Confirm, Sheet, toast } from '../../components/ui'
import { useVoice } from '../../lib/useVoice'

const CAT_ICON: Record<string, string> = {
  'Ăn uống': '🍜',
  Cafe: '🧋',
  'Đi lại': '🛵',
  'Mua sắm': '🛍️',
  'Học tập': '📚',
  'Giải trí': '🎮',
  'Hoá đơn': '🧾',
  Lương: '💼',
  Khác: '✨',
}
export const catIcon = (c: string) => CAT_ICON[c] ?? '🏷️'

/** Nhắc nhẹ 1 lần/tháng khi chi tiêu chạm 80% ngân sách. */
async function budgetNudge(date: string, you: string) {
  const mk = monthKey(date)
  if (localStorage.getItem(`dm-budget80-${mk}`)) return
  const budget = await budgetFor(mk)
  if (!budget) return
  const { out } = totals(await db.transactions.where('date').between(`${mk}-01`, `${mk}-31`, true, true).toArray())
  if (out >= budget * 0.8) {
    localStorage.setItem(`dm-budget80-${mk}`, '1')
    setTimeout(() => toast(`Tháng này tiêu ${Math.round((out / budget) * 100)}% ngân sách rồi nè ${you}, mình chậm lại xíu nha 🐷`), 2700)
  }
}

export default function MoneySheet({ open, onClose, tx }: { open: boolean; onClose: () => void; tx?: Transaction | null }) {
  const settings = useSettings()
  const v = useVoice()
  const [type, setType] = useState<'in' | 'out'>('out')
  const [raw, setRaw] = useState('')
  const [cat, setCat] = useState('Ăn uống')
  const [note, setNote] = useState('')
  const [date, setDate] = useState(todayKey())
  const [newCat, setNewCat] = useState('')
  const [del, setDel] = useState(false)
  const cats = settings?.moneyCategories ?? []

  useEffect(() => {
    if (!open) return
    setType(tx?.type ?? 'out')
    setRaw(tx ? String(tx.amount) : '')
    setCat(tx?.category ?? 'Ăn uống')
    setNote(tx?.note ?? '')
    setDate(tx?.date ?? todayKey())
    setNewCat('')
  }, [open, tx])

  const amount = parseMoney(raw)
  const shown = type === 'in' ? [...new Set(['Lương', ...cats])] : cats

  return (
    <>
      <Sheet open={open} onClose={onClose} title={tx ? 'Sửa khoản này' : 'Ghi tiền 💰'}>
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!amount) return
            const data = { type, amount, category: cat, note: note.trim() || undefined, date }
            if (tx) await db.transactions.update(tx.id!, data)
            else await addTx(data)
            toast(type === 'out' ? `Ghi rồi: −${fmtMoney(amount)}` : `Có thêm ${fmtMoney(amount)} nè 💰✨`)
            if (type === 'out') budgetNudge(date, v.p)
            onClose()
          }}
        >
          <div className="flex gap-2">
            <button type="button" className="chip flex-1" aria-pressed={type === 'out'} onClick={() => setType('out')}>
              💸 Chi ra
            </button>
            <button type="button" className="chip flex-1" aria-pressed={type === 'in'} onClick={() => setType('in')}>
              💰 Thu vào
            </button>
          </div>
          <div>
            <input
              className="field text-center text-3xl font-extrabold"
              inputMode="decimal"
              placeholder="45k, 1,5tr, 200000…"
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              autoFocus={!tx}
            />
            <p className="mt-1 h-5 text-center text-sm font-bold text-ink-soft">{amount ? fmtMoney(amount) : ''}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {shown.map((c) => (
              <button key={c} type="button" className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>
                {catIcon(c)} {c}
              </button>
            ))}
            <input
              className="chip w-28 !font-semibold"
              placeholder="+ danh mục"
              value={newCat}
              maxLength={20}
              onChange={(e) => setNewCat(e.target.value)}
              onKeyDown={async (e) => {
                if (e.key !== 'Enter') return
                e.preventDefault()
                const c = newCat.trim()
                if (!c) return
                if (!cats.includes(c)) await setSetting('moneyCategories', [...cats, c])
                setCat(c)
                setNewCat('')
              }}
            />
          </div>
          <input className="field" placeholder="Ghi chú (trà sữa với bạn…)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={100} />
          <input type="date" className="field" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          <button className="btn btn-primary" disabled={!amount}>
            Lưu
          </button>
          {tx && (
            <button type="button" className="btn btn-ghost" onClick={() => setDel(true)}>
              Xoá khoản này
            </button>
          )}
        </form>
      </Sheet>
      <Confirm
        open={del}
        title="Xoá khoản này nha?"
        okText="Xoá"
        danger
        onCancel={() => setDel(false)}
        onOk={async () => {
          setDel(false)
          await db.transactions.delete(tx!.id!)
          onClose()
        }}
      />
    </>
  )
}
