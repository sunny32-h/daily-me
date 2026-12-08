import { useEffect, useState } from 'react'
import { db, type Task } from '../../db/db'
import AddTaskSheet from '../tasks/AddTaskSheet'
import { prettyDate, shiftKey, todayKey } from '../../lib/date'
import { deleteTask, postponeTask, toggleTask } from '../../db/days'
import { burstHearts, Sheet, toast } from '../../components/ui'
import { IconCheck } from '../../components/icons'
import { useVoice } from '../../lib/useVoice'

export function TaskRow({ t, onMenu, showDate }: { t: Task; onMenu: (t: Task) => void; showDate?: boolean }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <button
        aria-label={t.done ? `Bỏ đánh dấu xong: ${t.title}` : `Đánh dấu xong: ${t.title}`}
        className={`bounce flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
          t.done ? 'border-ok bg-ok text-white' : 'border-pink/60'
        }`}
        onClick={async (e) => {
          const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
          const done = await toggleTask(t)
          if (done) burstHearts(r.left + r.width / 2, r.top)
        }}
      >
        {t.done ? <IconCheck width={16} height={16} /> : null}
      </button>
      <button className="min-w-0 flex-1 text-left" onClick={() => onMenu(t)}>
        <span className={`block truncate font-bold ${t.done ? 'text-ink-soft line-through decoration-pink/60' : ''}`}>
          {t.priority === 3 && !t.done ? '⭐ ' : ''}
          {t.title}
        </span>
        {(t.time || t.label || showDate || t.postponeCount > 0) && (
          <span className="text-[13px] text-ink-soft">
            {[showDate ? shortDate(t.date) : null, t.time, t.label, !t.done && t.postponeCount > 0 ? `🌙×${t.postponeCount}` : null]
              .filter(Boolean)
              .join(' · ')}
          </span>
        )}
      </button>
    </li>
  )
}

export function TaskMenu({ task, onClose }: { task: Task | null; onClose: () => void }) {
  const v = useVoice()
  const [editing, setEditing] = useState<Task | null>(null)
  const [splitting, setSplitting] = useState<Task | null>(null)
  const today = todayKey()
  return (
    <>
      <Sheet open={!!task} onClose={onClose} title={task?.title}>
        {task && (
          <div className="grid gap-3">
            <p className="text-center text-sm font-bold text-ink-soft">
              {task.date === today ? 'Hôm nay' : prettyDate(task.date)}
              {task.time ? ` · ${task.time}` : ''}
              {task.label ? ` · ${task.label}` : ''}
            </p>
            {task.notes && <p className="rounded-2xl bg-lilac-soft px-4 py-3 text-[15px]">{task.notes}</p>}
            {task.postponeCount >= 3 && !task.done && (
              <div className="rounded-2xl bg-warn-soft px-4 py-3 text-[15px] font-semibold">
                🐰 Việc này dời {task.postponeCount} lần rồi nè {v.p}, mình chia nhỏ ra hông?
                <button
                  className="btn btn-soft mt-2 w-full !py-2 text-sm"
                  onClick={() => {
                    setSplitting(task)
                    onClose()
                  }}
                >
                  ✂️ Chia nhỏ việc này
                </button>
              </div>
            )}
            {!task.done && task.date < today && (
              <button
                className="btn btn-primary"
                onClick={async () => {
                  await db.tasks.update(task.id!, { date: today })
                  toast('Đem về hôm nay rồi nha ♡')
                  onClose()
                }}
              >
                ☀️ Làm hôm nay
              </button>
            )}
            {!task.done && (
              <button
                className="btn btn-soft"
                onClick={async () => {
                  await postponeTask(task)
                  toast('Để mai nha, không sao hết ♡')
                  onClose()
                }}
              >
                🌙 Để mai nha
              </button>
            )}
            <div className="flex gap-3">
              <button
                className="btn btn-soft flex-1"
                onClick={() => {
                  setEditing(task)
                  onClose()
                }}
              >
                ✏️ Sửa
              </button>
              <label className="btn btn-soft relative flex-1">
                📅 Đổi ngày
                <input
                  type="date"
                  className="absolute inset-0 opacity-0"
                  value={task.date}
                  onChange={async (e) => {
                    const d = e.target.value
                    if (!d || d === task.date) return
                    // dời ra sau = 1 lần trì hoãn; kéo lên sớm hơn thì không tính
                    await db.tasks.update(task.id!, {
                      date: d,
                      postponeCount: d > task.date && !task.done ? (task.postponeCount ?? 0) + 1 : task.postponeCount,
                    })
                    toast(`Dời qua ${prettyDate(d)} rồi nha`)
                    onClose()
                  }}
                />
              </label>
            </div>
            <button
              className="btn btn-ghost"
              onClick={async () => {
                await deleteTask(task.id!)
                toast('Em bỏ việc này đi rồi nha')
                onClose()
              }}
            >
              Bỏ việc này
            </button>
          </div>
        )}
      </Sheet>
      <AddTaskSheet open={!!editing} task={editing} onClose={() => setEditing(null)} />
      <SplitSheet task={splitting} onClose={() => setSplitting(null)} />
    </>
  )
}

/** Chia 1 việc to thành vài bước nhỏ — bước đầu tiên đặt vào hôm nay. */
function SplitSheet({ task, onClose }: { task: Task | null; onClose: () => void }) {
  const [steps, setSteps] = useState(['', '', ''])
  const v = useVoice()
  useEffect(() => {
    if (task) setSteps(['', '', ''])
  }, [task])
  return (
    <Sheet open={!!task} onClose={onClose} title="Chia nhỏ ra nè ✂️">
      {task && (
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            const list = steps.map((s) => s.trim()).filter(Boolean)
            if (!list.length) return
            const today = todayKey()
            await db.transaction('rw', db.tasks, async () => {
              const now = Date.now()
              await db.tasks.bulkAdd(
                list.map((title, i) => ({
                  title,
                  date: i === 0 ? today : shiftKey(today, i),
                  label: task.label,
                  done: 0 as const,
                  postponeCount: 0,
                  source: 'manual' as const,
                  createdAt: now + i,
                })),
              )
              await db.tasks.delete(task.id!)
            })
            toast(`Bước nhỏ đầu tiên nằm ở hôm nay rồi, ${v.p} làm được mà ♡`)
            onClose()
          }}
        >
          <p className="text-center text-[15px] text-ink-soft">
            “{task.title}” — bước nhỏ nhất {v.p} làm được trong 10 phút là gì?
          </p>
          {steps.map((s, i) => (
            <input
              key={i}
              className="field"
              placeholder={`Bước ${i + 1}${i === 0 ? ' (làm hôm nay)' : ''}`}
              value={s}
              onChange={(e) => setSteps((arr) => arr.map((x, k) => (k === i ? e.target.value : x)))}
              autoFocus={i === 0}
              maxLength={120}
            />
          ))}
          <button type="button" className="btn btn-ghost !py-1 text-sm" onClick={() => setSteps((a) => [...a, ''])}>
            + Thêm bước
          </button>
          <button className="btn btn-primary" disabled={!steps.some((s) => s.trim())}>
            Chia xong rồi
          </button>
        </form>
      )}
    </Sheet>
  )
}

function shortDate(k: string) {
  const [, m, d] = k.split('-')
  return `${Number(d)}/${Number(m)}`
}

export default function TaskList({ tasks, empty, showDate }: { tasks: Task[]; empty: React.ReactNode; showDate?: boolean }) {
  const [menu, setMenu] = useState<Task | null>(null)
  if (tasks.length === 0) return <>{empty}</>
  return (
    <>
      <ul className="divide-y divide-line">
        {tasks.map((t) => (
          <TaskRow key={t.id} t={t} onMenu={setMenu} showDate={showDate} />
        ))}
      </ul>
      <TaskMenu task={menu} onClose={() => setMenu(null)} />
    </>
  )
}
