import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type InboxItem, type InboxType } from '../../db/db'
import { Sheet, toast } from '../../components/ui'
import Bong from '../../components/Bong'
import AddTaskSheet from '../tasks/AddTaskSheet'
import { todayKey } from '../../lib/date'
import { useVoice } from '../../lib/useVoice'
import { InboxSortButton } from '../bong/AiBits'
import { autoFile } from '../ask/ask'

export async function addInbox(text: string) {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  const now = Date.now()
  await db.inboxItems.bulkAdd(lines.map((t, i) => ({ text: t, createdAt: now + i, processed: 0 as const })))
  void autoFile(lines.join('\n'), 'note')
  return lines.length
}

const TYPES: { id: InboxType; icon: string; label: string }[] = [
  { id: 'task', icon: '✅', label: 'Việc' },
  { id: 'event', icon: '📅', label: 'Lịch hẹn' },
  { id: 'money', icon: '💰', label: 'Tiền' },
  { id: 'goal', icon: '🎯', label: 'Mục tiêu' },
  { id: 'wish', icon: '⭐', label: 'Wish' },
  { id: 'note', icon: '🗒️', label: 'Chỉ là ghi chú' },
]
const typeInfo = (t?: InboxType) => TYPES.find((x) => x.id === t)

async function markDone(item: InboxItem, as: InboxType) {
  await db.inboxItems.update(item.id!, { processed: 1, processedAs: as })
}

export default function InboxTab() {
  const [text, setText] = useState('')
  const [sorting, setSorting] = useState<InboxItem | null>(null)
  const [taskFor, setTaskFor] = useState<{ item: InboxItem; event: boolean } | null>(null)
  const [moneyFor, setMoneyFor] = useState<InboxItem | null>(null)
  const [showDone, setShowDone] = useState(false)
  const v = useVoice()
  const items = useLiveQuery(() => db.inboxItems.orderBy('createdAt').toArray(), [])
  const open = items?.filter((i) => !i.processed) ?? []
  const done = items?.filter((i) => i.processed) ?? []

  async function choose(item: InboxItem, t: InboxType) {
    setSorting(null)
    if (t === 'task' || t === 'event') return setTaskFor({ item, event: t === 'event' })
    if (t === 'money') return setMoneyFor(item)
    if (t === 'goal') {
      await db.goals.add({ title: item.text, year: new Date().getFullYear(), milestones: [] })
      toast('Cất vào Mục tiêu rồi nè 🎯')
    } else if (t === 'wish') {
      await db.wishes.add({ text: item.text, createdAt: Date.now() })
      toast('Bỏ vào hũ điều ước rồi ⭐')
    } else toast('Giữ lại làm ghi chú nha 🗒️')
    await markDone(item, t)
  }

  return (
    <div className="grid gap-4">
      <form
        className="card p-4"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!text.trim()) return
          const n = await addInbox(text)
          setText('')
          toast(n > 1 ? `Quăng ${n} dòng vào Inbox rồi 📥` : 'Quăng vào rồi 📥')
        }}
      >
        <textarea
          className="field min-h-24"
          placeholder={`Nghĩ gì quăng hết vô đây nè ${v.p}: ý tưởng, việc cần làm, khoản phải trả, chỗ muốn đi… (mỗi dòng một món)`}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button className="btn btn-primary mt-3 w-full" disabled={!text.trim()}>
          📥 Quăng vào
        </button>
      </form>

      {open.length === 0 ? (
        <div className="card flex flex-col items-center px-6 py-6 text-center">
          <Bong pose="thinking" size={84} />
          <p className="mt-2 font-extrabold">Inbox trống trơn, đầu óc nhẹ tênh ✨</p>
        </div>
      ) : (
        <section className="card p-4">
          <h3 className="font-extrabold">
            Chờ phân loại <span className="text-sm font-bold text-ink-soft">· {open.length}</span>
          </h3>
          <p className="mb-2 text-sm text-ink-soft">Bấm vào từng dòng để chọn nó là gì nha.</p>
          <InboxSortButton items={open} />
          <ul className="divide-y divide-line">
            {open.map((i) => (
              <li key={i.id}>
                <div className="flex w-full items-center gap-2 py-3">
                  <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setSorting(i)}>
                    <span className="text-xl">📝</span>
                    <span className="min-w-0 flex-1 text-[15px] font-semibold">{i.text}</span>
                  </button>
                  {i.suggestedType ? (
                    <button
                      className="bounce shrink-0 rounded-full bg-pink-soft px-3 py-1 text-xs font-extrabold"
                      title="Bông đoán vậy, bấm để đồng ý"
                      onClick={() => choose(i, i.suggestedType!)}
                    >
                      {typeInfo(i.suggestedType)?.icon} {typeInfo(i.suggestedType)?.label}?
                    </button>
                  ) : (
                    <button className="shrink-0 rounded-full bg-lilac-soft px-3 py-1 text-xs font-extrabold" onClick={() => setSorting(i)}>
                      Phân loại
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {done.length > 0 && (
        <section>
          <button className="btn btn-ghost w-full text-sm" onClick={() => setShowDone((s) => !s)}>
            {showDone ? 'Ẩn' : 'Xem'} {done.length} mục đã phân loại
          </button>
          {showDone && (
            <div className="card mt-2 p-4">
              <ul className="grid gap-2">
                {done.map((i) => (
                  <li key={i.id} className="flex items-center gap-2 text-[15px] text-ink-soft">
                    <span>{typeInfo(i.processedAs)?.icon ?? '✓'}</span>
                    <span className="flex-1">{i.text}</span>
                  </li>
                ))}
              </ul>
              <button
                className="btn btn-soft mt-3 w-full !py-2 text-sm"
                onClick={async () => {
                  await db.inboxItems.bulkDelete(done.map((i) => i.id!))
                  toast('Dọn sạch rồi nè ✨')
                }}
              >
                🧹 Dọn mấy mục này
              </button>
            </div>
          )}
        </section>
      )}

      <Sheet open={!!sorting} onClose={() => setSorting(null)} title="Cái này là…">
        {sorting && (
          <div className="grid gap-3">
            <p className="rounded-2xl bg-lilac-soft px-4 py-3 text-center font-semibold">“{sorting.text}”</p>
            <div className="grid grid-cols-3 gap-2">
              {TYPES.map((t) => (
                <button key={t.id} className={`bounce flex flex-col items-center gap-1 rounded-2xl px-2 py-3 ${sorting.suggestedType === t.id ? 'bg-pink text-[var(--on-pink)]' : 'bg-pink-soft'}`} onClick={() => choose(sorting, t.id)}>
                  <span className="text-2xl">{t.icon}</span>
                  <span className="text-center text-xs leading-tight font-extrabold">{t.label}</span>
                </button>
              ))}
            </div>
            <button
              className="btn btn-ghost"
              onClick={async () => {
                await db.inboxItems.delete(sorting.id!)
                setSorting(null)
                toast('Bỏ đi rồi nha')
              }}
            >
              Bỏ dòng này
            </button>
          </div>
        )}
      </Sheet>

      <AddTaskSheet
        open={!!taskFor}
        initialTitle={taskFor?.item.text}
        withTime={taskFor?.event}
        source="inbox"
        onSaved={() => taskFor && markDone(taskFor.item, taskFor.event ? 'event' : 'task')}
        onClose={() => setTaskFor(null)}
      />
      <MoneySheet item={moneyFor} onClose={() => setMoneyFor(null)} />
    </div>
  )
}

/** Ghi nhanh 1 khoản tiền từ Inbox (sổ tiền đầy đủ có ở đợt 3). */
function MoneySheet({ item, onClose }: { item: InboxItem | null; onClose: () => void }) {
  const [amount, setAmount] = useState('')
  const [type, setType] = useState<'in' | 'out'>('out')
  const [note, setNote] = useState('')
  useEffect(() => {
    if (item) {
      const m = item.text.match(/(\d[\d.,]*)\s*(k|nghìn|ngàn|tr|triệu)?/i)
      let n = m ? Number(m[1].replace(/[.,]/g, '')) : 0
      const unit = m?.[2]?.toLowerCase()
      if (unit === 'k' || unit === 'nghìn' || unit === 'ngàn') n *= 1000
      if (unit === 'tr' || unit === 'triệu') n *= 1_000_000
      setAmount(n ? String(n) : '')
      setType('out')
      setNote(item.text)
    }
  }, [item])
  const value = Number(amount.replace(/\D/g, ''))
  return (
    <Sheet open={!!item} onClose={onClose} title="Ghi tiền 💰">
      <form
        className="grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!item || !value) return
          await db.transactions.add({ date: todayKey(), amount: value, type, category: 'Khác', note: note.trim() || undefined })
          await markDone(item, 'money')
          toast('Ghi vào sổ rồi nè 💰')
          onClose()
        }}
      >
        <div className="flex gap-2">
          <button type="button" className="chip flex-1" aria-pressed={type === 'out'} onClick={() => setType('out')}>
            Chi ra
          </button>
          <button type="button" className="chip flex-1" aria-pressed={type === 'in'} onClick={() => setType('in')}>
            Thu vào
          </button>
        </div>
        <input
          className="field text-2xl font-extrabold"
          inputMode="numeric"
          placeholder="Số tiền (đ)"
          value={value ? value.toLocaleString('vi-VN') : ''}
          onChange={(e) => setAmount(e.target.value)}
          autoFocus
        />
        <input className="field" placeholder="Ghi chú" value={note} onChange={(e) => setNote(e.target.value)} maxLength={100} />
        <button className="btn btn-primary" disabled={!value}>
          Lưu
        </button>
      </form>
    </Sheet>
  )
}

/** Bảng "Quăng vào Inbox" mở từ nút ➕. */
export function InboxQuickSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [text, setText] = useState('')
  const v = useVoice()
  useEffect(() => {
    if (open) setText('')
  }, [open])
  return (
    <Sheet open={open} onClose={onClose} title="Quăng vào Inbox 📥">
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          if (!text.trim()) return
          const n = await addInbox(text)
          toast(n > 1 ? `Quăng ${n} dòng vào rồi, lúc rảnh mình phân loại nha 📥` : 'Quăng vào rồi, lúc rảnh mình phân loại nha 📥')
          onClose()
        }}
      >
        <textarea
          className="field min-h-28"
          placeholder={`Có gì trong đầu cứ quăng vô đây ${v.p}, mỗi dòng một món`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoFocus
        />
        <button className="btn btn-primary mt-3 w-full" disabled={!text.trim()}>
          Quăng vào
        </button>
      </form>
    </Sheet>
  )
}
