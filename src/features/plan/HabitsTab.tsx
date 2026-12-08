import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Habit } from '../../db/db'
import { deleteHabit, DOW_SHORT, isScheduled, toggleHabit, useHabitDone, useHabits, useHabitStreaks } from '../../db/habits'
import { shiftKey, todayKey } from '../../lib/date'
import { burstHearts, Confirm, Sheet, toast } from '../../components/ui'
import Bong from '../../components/Bong'
import { useVoice } from '../../lib/useVoice'
import BongLive from '../bong/BongLive'

const ICONS = ['💧', '🏃‍♀️', '🧘‍♀️', '📖', '🦷', '💊', '🥗', '😴', '✍️', '🎧', '🧹', '🏋️‍♀️', '🌱', '📵', '🙏', '🎨']

export default function HabitsTab() {
  const habits = useHabits()
  const streaks = useHabitStreaks()
  const today = todayKey()
  const done = useHabitDone(today)
  const [edit, setEdit] = useState<Habit | 'new' | null>(null)
  const v = useVoice()

  if (!habits) return null
  const todays = habits.filter((h) => isScheduled(h, today))
  const others = habits.filter((h) => !isScheduled(h, today))

  return (
    <div className="grid gap-4">
      {habits.length > 0 && (
        <BongLive page="habits" pose="flower" size={64}>
          Mỗi ngày một chút thôi, thói quen sẽ tự bén rễ nha {v.p} 🌱
        </BongLive>
      )}
      {habits.length === 0 ? (
        <div className="card flex flex-col items-center px-6 py-8 text-center">
          <Bong pose="flower" size={96} />
          <p className="mt-3 font-extrabold">Mình trồng thói quen đầu tiên nha?</p>
          <p className="mt-1 text-sm text-ink-soft">Uống nước, đọc 5 trang sách, đi bộ 10 phút… nhỏ thôi là được {v.p} ♡</p>
        </div>
      ) : (
        <>
          <section className="card p-4">
            <h3 className="mb-2 font-extrabold">Hôm nay</h3>
            {todays.length === 0 && <p className="text-[15px] text-ink-soft">Hôm nay không có thói quen nào, nghỉ xíu nha ♡</p>}
            <ul className="grid gap-2">
              {todays.map((h) => (
                <HabitRow key={h.id} h={h} done={!!done?.has(h.id!)} streak={streaks?.get(h.id!) ?? 0} onEdit={() => setEdit(h)} />
              ))}
            </ul>
          </section>
          {others.length > 0 && (
            <section className="card p-4">
              <h3 className="mb-2 font-extrabold">Không có lịch hôm nay</h3>
              <ul className="grid gap-2">
                {others.map((h) => (
                  <HabitRow key={h.id} h={h} streak={streaks?.get(h.id!) ?? 0} onEdit={() => setEdit(h)} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      <button className="btn btn-primary w-full" onClick={() => setEdit('new')}>
        + Thêm thói quen
      </button>
      <HabitSheet habit={edit} onClose={() => setEdit(null)} />
    </div>
  )
}

export function HabitRow({
  h,
  done,
  streak,
  onEdit,
}: {
  h: Habit
  done?: boolean
  streak: number
  onEdit?: () => void
}) {
  const scheduled = done !== undefined
  return (
    <li className="flex items-center gap-3">
      <button
        disabled={!scheduled}
        aria-label={done ? `Bỏ đánh dấu: ${h.name}` : `Xong: ${h.name}`}
        aria-pressed={done}
        className={`bounce flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl transition-colors ${
          done ? 'bg-ok/70' : scheduled ? 'bg-pink-soft' : 'bg-line/50'
        }`}
        onClick={async (e) => {
          const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
          const d = await toggleHabit(h.id!, todayKey())
          if (d) burstHearts(r.left + r.width / 2, r.top)
        }}
      >
        {done ? '✓' : h.icon}
      </button>
      <button className="min-w-0 flex-1 text-left" onClick={onEdit}>
        <span className={`block truncate font-bold ${done ? 'text-ink-soft' : ''}`}>{h.name}</span>
        <span className="text-[13px] text-ink-soft">
          {h.daysOfWeek.length === 7 ? 'Mỗi ngày' : h.daysOfWeek.map((d) => DOW_SHORT[d]).join(' ')}
          {h.reminderTime ? ` · ⏰ ${h.reminderTime}` : ''}
        </span>
      </button>
      {streak > 0 && <span className="shrink-0 rounded-full bg-warn-soft px-2.5 py-1 text-sm font-extrabold">🔥 {streak}</span>}
    </li>
  )
}

function HabitSheet({ habit, onClose }: { habit: Habit | 'new' | null; onClose: () => void }) {
  const [name, setName] = useState('')
  const [icon, setIcon] = useState('🌱')
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5, 6, 7])
  const [time, setTime] = useState('')
  const [confirmDel, setConfirmDel] = useState(false)
  const isNew = habit === 'new'
  const h = habit && habit !== 'new' ? habit : null
  const history = useLiveQuery(async () => {
    if (!h) return []
    const checks = await db.habitChecks.where('habitId').equals(h.id!).toArray()
    return checks.filter((c) => c.done).map((c) => c.date)
  }, [h?.id])

  useEffect(() => {
    if (!habit) return
    if (h) {
      setName(h.name)
      setIcon(h.icon)
      setDays(h.daysOfWeek)
      setTime(h.reminderTime ?? '')
    } else {
      setName('')
      setIcon('🌱')
      setDays([1, 2, 3, 4, 5, 6, 7])
      setTime('')
    }
  }, [habit]) // eslint-disable-line react-hooks/exhaustive-deps

  const toggleDay = (d: number) => setDays((s) => (s.includes(d) ? s.filter((x) => x !== d) : [...s, d].sort()))

  // 4 tuần gần nhất
  const today = todayKey()
  const last28 = Array.from({ length: 28 }, (_, i) => shiftKey(today, i - 27))
  const doneSet = new Set(history ?? [])

  return (
    <>
      <Sheet open={!!habit} onClose={onClose} title={isNew ? 'Thói quen mới 🌱' : 'Sửa thói quen'}>
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!name.trim() || !days.length) return
            const data = { name: name.trim(), icon, daysOfWeek: days, reminderTime: time || undefined }
            if (h) await db.habits.update(h.id!, data)
            else await db.habits.add({ ...data, createdAt: Date.now() })
            toast(isNew ? 'Gieo hạt rồi nè 🌱' : 'Lưu rồi nha ✨')
            onClose()
          }}
        >
          <input className="field text-lg font-bold" placeholder="Thói quen gì nè? (vd: Uống nước)" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus={isNew} />
          <div className="flex flex-wrap gap-2">
            {ICONS.map((i) => (
              <button
                key={i}
                type="button"
                aria-pressed={icon === i}
                className={`h-11 w-11 rounded-2xl text-2xl ${icon === i ? 'bg-pink ring-2 ring-pink' : 'bg-pink-soft'}`}
                onClick={() => setIcon(i)}
              >
                {i}
              </button>
            ))}
          </div>
          <div>
            <p className="mb-2 text-sm font-bold text-ink-soft">Lặp lại vào</p>
            <div className="flex justify-between gap-1">
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <button key={d} type="button" className="chip flex-1 !px-0" aria-pressed={days.includes(d)} onClick={() => toggleDay(d)}>
                  {DOW_SHORT[d]}
                </button>
              ))}
            </div>
          </div>
          <label className="text-sm font-bold text-ink-soft">
            Giờ nhắc (Bông nhắc khi {`mở app`})
            <input type="time" className="field mt-1" value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
          {h && (
            <div>
              <p className="mb-2 text-sm font-bold text-ink-soft">4 tuần gần đây</p>
              <div className="grid grid-cols-7 gap-1.5">
                {last28.map((d) => {
                  const sch = isScheduled(h, d)
                  return (
                    <span
                      key={d}
                      title={d}
                      className={`aspect-square rounded-lg ${doneSet.has(d) ? 'bg-ok' : sch ? 'bg-pink-soft' : 'bg-line/40'} ${d === today ? 'ring-2 ring-pink' : ''}`}
                    />
                  )
                })}
              </div>
            </div>
          )}
          <button className="btn btn-primary" disabled={!name.trim() || !days.length}>
            {isNew ? 'Thêm thói quen' : 'Lưu'}
          </button>
          {h && (
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmDel(true)}>
              Xoá thói quen này
            </button>
          )}
        </form>
      </Sheet>
      <Confirm
        open={confirmDel}
        title="Xoá thói quen này nha?"
        message="Lịch sử đánh dấu của thói quen này cũng mất luôn đó."
        okText="Xoá"
        danger
        onCancel={() => setConfirmDel(false)}
        onOk={async () => {
          setConfirmDel(false)
          if (h) await deleteHabit(h.id!)
          onClose()
          toast('Em xoá rồi nha')
        }}
      />
    </>
  )
}
