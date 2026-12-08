import { useEffect, useState } from 'react'
import { Sheet, toast } from '../../components/ui'
import { addTask } from '../../db/days'
import { db, type Task } from '../../db/db'
import { shiftKey, todayKey } from '../../lib/date'
import { useVoice } from '../../lib/useVoice'

export const TASK_LABELS = ['Cá nhân', 'Học tập', 'Công việc', 'Nhà cửa', 'Sức khoẻ']

export default function AddTaskSheet({
  open,
  onClose,
  date: initialDate,
  task,
  initialTitle,
  withTime,
  onSaved,
  source,
  defaultLabel,
  title: sheetTitle,
}: {
  open: boolean
  onClose: () => void
  date?: string
  /** Có task = đang sửa việc cũ */
  task?: Task | null
  initialTitle?: string
  /** Mở sẵn phần giờ (dùng khi thêm lịch hẹn) */
  withTime?: boolean
  onSaved?: () => void
  source?: Task['source']
  defaultLabel?: string
  title?: string
}) {
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(todayKey())
  const [time, setTime] = useState('')
  const [label, setLabel] = useState('Cá nhân')
  const [priority, setPriority] = useState<1 | 2 | 3>(2)
  const [notes, setNotes] = useState('')
  const [more, setMore] = useState(false)
  const v = useVoice()

  useEffect(() => {
    if (!open) return
    if (task) {
      setTitle(task.title)
      setDate(task.date)
      setTime(task.time ?? '')
      setLabel(task.label ?? 'Cá nhân')
      setNotes(task.notes ?? '')
      setPriority(task.priority ?? 2)
      setMore(true)
    } else {
      setTitle(initialTitle ?? '')
      setLabel(defaultLabel ?? 'Cá nhân')
      setDate(initialDate ?? todayKey())
      setTime('')
      setNotes('')
      setPriority(2)
      setMore(!!withTime)
    }
  }, [open, initialDate, task, initialTitle, withTime, defaultLabel])

  const today = todayKey()
  const tomorrow = shiftKey(today, 1)

  return (
    <Sheet open={open} onClose={onClose} title={task ? 'Sửa việc' : (sheetTitle ?? (withTime ? 'Thêm lịch hẹn' : 'Thêm việc'))}>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          if (!title.trim()) return
          const data = {
            title: title.trim(),
            date,
            time: time || undefined,
            label,
            priority,
            notes: notes.trim() || undefined,
          }
          if (task) {
            await db.tasks.update(task.id!, data)
            toast('Sửa rồi nè ✨')
          } else {
            await addTask(source ? { ...data, source } : data)
            toast('Thêm rồi nè ✨')
          }
          onSaved?.()
          onClose()
        }}
      >
        <input
          className="field text-lg font-bold"
          placeholder={`Việc gì nè ${v.p}?`}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          autoFocus
          maxLength={120}
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="chip" aria-pressed={date === today} onClick={() => setDate(today)}>
            Hôm nay
          </button>
          <button type="button" className="chip" aria-pressed={date === tomorrow} onClick={() => setDate(tomorrow)}>
            Ngày mai
          </button>
          <input
            type="date"
            className="chip !font-semibold"
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            aria-label="Chọn ngày"
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {TASK_LABELS.map((l) => (
            <button type="button" key={l} className="chip" aria-pressed={label === l} onClick={() => setLabel(l)}>
              {l}
            </button>
          ))}
        </div>
        {more ? (
          <div className="mt-4 grid gap-3">
            <label className="text-sm font-bold text-ink-soft">
              Giờ
              <input type="time" className="field mt-1" value={time} onChange={(e) => setTime(e.target.value)} />
            </label>
            <div>
              <p className="mb-1 text-sm font-bold text-ink-soft">Mức quan trọng</p>
              <div className="flex gap-2">
                {(
                  [
                    [1, 'Thong thả'],
                    [2, 'Bình thường'],
                    [3, 'Quan trọng ⭐'],
                  ] as [1 | 2 | 3, string][]
                ).map(([p, l]) => (
                  <button type="button" key={p} className="chip" aria-pressed={priority === p} onClick={() => setPriority(p)}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              className="field min-h-20"
              placeholder="Ghi chú"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        ) : (
          <button type="button" className="btn btn-ghost mt-2 !px-0 text-sm" onClick={() => setMore(true)}>
            + Giờ, mức quan trọng, ghi chú
          </button>
        )}
        <button className="btn btn-primary mt-4 w-full" disabled={!title.trim()}>
          {task ? 'Lưu' : 'Thêm việc'}
        </button>
      </form>
    </Sheet>
  )
}
