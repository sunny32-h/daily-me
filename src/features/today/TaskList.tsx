import { useState } from 'react'
import type { Task } from '../../db/db'
import { deleteTask, postponeTask, toggleTask } from '../../db/days'
import { burstHearts, Sheet, toast } from '../../components/ui'
import { IconCheck } from '../../components/icons'
import { useVoice } from '../../lib/useVoice'

export function TaskRow({ t, onMenu }: { t: Task; onMenu: (t: Task) => void }) {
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
        {(t.time || t.label) && (
          <span className="text-[13px] text-ink-soft">
            {[t.time, t.label].filter(Boolean).join(' · ')}
          </span>
        )}
      </button>
    </li>
  )
}

export function TaskMenu({ task, onClose }: { task: Task | null; onClose: () => void }) {
  const v = useVoice()
  return (
    <Sheet open={!!task} onClose={onClose} title={task?.title}>
      {task && (
        <div className="grid gap-3">
          {task.notes && <p className="rounded-2xl bg-lilac-soft px-4 py-3 text-[15px]">{task.notes}</p>}
          {task.postponeCount >= 3 && !task.done && (
            <p className="rounded-2xl bg-warn-soft px-4 py-3 text-[15px] font-semibold">
              🐰 Việc này dời {task.postponeCount} lần rồi nè {v.p}, mình chia nhỏ ra hông?
            </p>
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
  )
}

export default function TaskList({ tasks, empty }: { tasks: Task[]; empty: React.ReactNode }) {
  const [menu, setMenu] = useState<Task | null>(null)
  if (tasks.length === 0) return <>{empty}</>
  return (
    <>
      <ul className="divide-y divide-line">
        {tasks.map((t) => (
          <TaskRow key={t.id} t={t} onMenu={setMenu} />
        ))}
      </ul>
      <TaskMenu task={menu} onClose={() => setMenu(null)} />
    </>
  )
}
