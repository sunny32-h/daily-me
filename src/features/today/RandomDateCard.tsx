import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import { updateDay } from '../../db/days'
import { Sheet } from '../../components/ui'
import { useVoice } from '../../lib/useVoice'

/** 🎲 Random date: bốc ngẫu nhiên một hoạt động nhỏ cho hôm nay. */
export default function RandomDateCard({ date, chosen }: { date: string; chosen?: string }) {
  const list = useLiveQuery(() => db.randomDates.toArray(), [])
  const [rolling, setRolling] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const v = useVoice()

  const roll = () => {
    if (!list?.length) return setEditing(true)
    const pool = list.length > 1 ? list.filter((x) => x.text !== chosen) : list
    let n = 0
    const tick = setInterval(() => {
      setRolling(pool[Math.floor(Math.random() * pool.length)].text)
      if (++n >= 9) {
        clearInterval(tick)
        const pick = pool[Math.floor(Math.random() * pool.length)].text
        setRolling(null)
        updateDay(date, { randomDate: pick })
      }
    }, 70)
  }

  const shown = rolling ?? chosen

  return (
    <section className="card mt-4 overflow-hidden p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-extrabold">🎲 Random date</h2>
        <button className="text-sm font-bold text-ink-soft" onClick={() => setEditing(true)}>
          Sửa danh sách
        </button>
      </div>
      {shown ? (
        <p className={`mt-2 rounded-2xl bg-lilac-soft px-4 py-3 text-center font-hand text-2xl ${rolling ? 'opacity-70' : 'pop-in'}`}>
          {shown}
        </p>
      ) : (
        <p className="mt-1 text-[15px] text-ink-soft">Bốc thử một buổi hẹn nhỏ với chính mình hông {v.p}?</p>
      )}
      <button className="btn btn-soft mt-3 w-full" onClick={roll} disabled={!!rolling}>
        {chosen ? 'Bốc cái khác' : 'Bốc thăm nè'}
      </button>
      <ListEditor open={editing} onClose={() => setEditing(false)} />
    </section>
  )
}

function ListEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const list = useLiveQuery(() => db.randomDates.toArray(), [])
  const [text, setText] = useState('')
  return (
    <Sheet open={open} onClose={onClose} title="Danh sách Random date">
      <form
        className="mb-3 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!text.trim()) return
          await db.randomDates.add({ text: text.trim() })
          setText('')
        }}
      >
        <input className="field" placeholder="Thêm hoạt động mới…" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn btn-primary !px-4" disabled={!text.trim()}>
          Thêm
        </button>
      </form>
      <ul className="divide-y divide-line">
        {list?.map((it) => (
          <li key={it.id} className="flex items-center gap-2 py-2">
            <input
              className="min-w-0 flex-1 bg-transparent py-1 font-semibold outline-none"
              defaultValue={it.text}
              onBlur={(e) => {
                const t = e.target.value.trim()
                if (t && t !== it.text) db.randomDates.update(it.id!, { text: t })
              }}
              aria-label="Sửa hoạt động"
            />
            <button
              className="rounded-full px-3 py-1 text-sm font-bold text-ink-soft"
              onClick={() => db.randomDates.delete(it.id!)}
              aria-label={`Xoá ${it.text}`}
            >
              Xoá
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  )
}
