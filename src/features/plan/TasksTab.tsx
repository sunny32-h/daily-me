import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { endOfMonth, endOfWeek, format, startOfMonth, startOfWeek, addWeeks, addMonths } from 'date-fns'
import { db, type Task } from '../../db/db'
import { prettyDate, shiftKey, toKey, todayKey, WEEK_OPTS } from '../../lib/date'
import TaskList from '../today/TaskList'
import AddTaskSheet, { TASK_LABELS } from '../tasks/AddTaskSheet'
import { toast } from '../../components/ui'
import { useVoice } from '../../lib/useVoice'
import BongLive from '../bong/BongLive'

export default function TasksTab() {
  const [view, setView] = useState<'list' | 'done'>('list')
  return (
    <div className="grid gap-4">
      <div className="flex rounded-full bg-card p-1" role="tablist">
        <button
          role="tab"
          aria-selected={view === 'list'}
          className={`flex-1 rounded-full py-2 text-sm font-extrabold ${view === 'list' ? 'bg-pink-soft text-ink' : 'text-ink-soft'}`}
          onClick={() => setView('list')}
        >
          Danh sách việc
        </button>
        <button
          role="tab"
          aria-selected={view === 'done'}
          className={`flex-1 rounded-full py-2 text-sm font-extrabold ${view === 'done' ? 'bg-pink-soft text-ink' : 'text-ink-soft'}`}
          onClick={() => setView('done')}
        >
          ✨ Đã làm được
        </button>
      </div>
      {view === 'list' ? <TaskLists /> : <DoneHistory />}
    </div>
  )
}

function TaskLists() {
  const [label, setLabel] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const v = useVoice()
  const today = todayKey()
  const tomorrow = shiftKey(today, 1)
  const all = useLiveQuery(
    () =>
      db.tasks
        .where('date')
        .aboveOrEqual(shiftKey(today, -60))
        .filter((t) => t.source !== 'softmode' || t.date === today)
        .toArray(),
    [today],
  )
  const groups = useMemo(() => {
    const list = (all ?? []).filter((t) => !label || t.label === label)
    const sort = (a: Task, b: Task) =>
      a.done - b.done || a.date.localeCompare(b.date) || (a.time ?? '99').localeCompare(b.time ?? '99') || (b.priority ?? 2) - (a.priority ?? 2)
    return {
      before: list.filter((t) => t.date < today && !t.done).sort(sort),
      today: list.filter((t) => t.date === today).sort(sort),
      tomorrow: list.filter((t) => t.date === tomorrow).sort(sort),
      later: list.filter((t) => t.date > tomorrow).sort(sort),
    }
  }, [all, label, today, tomorrow])

  const labels = useMemo(() => [...new Set([...TASK_LABELS, ...(all ?? []).map((t) => t.label).filter(Boolean) as string[]])], [all])

  return (
    <>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        <button className="chip shrink-0" aria-pressed={!label} onClick={() => setLabel(null)}>
          Tất cả
        </button>
        {labels.map((l) => (
          <button key={l} className="chip shrink-0" aria-pressed={label === l} onClick={() => setLabel(label === l ? null : l)}>
            {l}
          </button>
        ))}
      </div>
      <button className="btn btn-primary w-full" onClick={() => setAdding(true)}>
        + Thêm việc
      </button>

      {groups.before.length > 0 && (
        <section className="card p-4">
          <div className="flex items-center gap-2">
            <h3 className="flex-1 font-extrabold">🌙 Còn chờ {v.p} từ mấy hôm trước</h3>
          </div>
          <p className="text-sm text-ink-soft">Không sao hết, mình chọn lại ngày cho tụi nó nha.</p>
          <TaskList tasks={groups.before} empty={null} showDate />
          <button
            className="btn btn-soft mt-1 w-full !py-2 text-sm"
            onClick={async () => {
              await db.tasks.bulkUpdate(groups.before.map((t) => ({ key: t.id!, changes: { date: today } })))
              toast(`Đem ${groups.before.length} việc về hôm nay rồi ♡`)
            }}
          >
            ☀️ Đem hết về hôm nay
          </button>
        </section>
      )}
      <Group title="☀️ Hôm nay" tasks={groups.today} empty={`Hôm nay chưa có việc gì nè`} />
      <Group title="🌤️ Ngày mai" tasks={groups.tomorrow} empty="Ngày mai còn trống trơn" />
      {groups.later.length > 0 && <Group title="🗓️ Sắp tới" tasks={groups.later} empty="" showDate />}
      <AddTaskSheet open={adding} onClose={() => setAdding(false)} />
    </>
  )
}

function Group({ title, tasks, empty, showDate }: { title: string; tasks: Task[]; empty: string; showDate?: boolean }) {
  const done = tasks.filter((t) => t.done).length
  return (
    <section className="card p-4">
      <h3 className="font-extrabold">
        {title}
        {tasks.length > 0 && (
          <span className="ml-2 text-sm font-bold text-ink-soft">
            {done}/{tasks.length}
          </span>
        )}
      </h3>
      <TaskList tasks={tasks} empty={<p className="py-2 text-[15px] text-ink-soft">{empty}</p>} showDate={showDate} />
    </section>
  )
}

/** "Những gì chị đã làm được" — lịch sử việc đã xong theo tuần / tháng. */
function DoneHistory() {
  const [span, setSpan] = useState<'tuan' | 'thang'>('tuan')
  const [offset, setOffset] = useState(0)
  const v = useVoice()
  const base = new Date()
  const start = span === 'tuan' ? startOfWeek(addWeeks(base, offset), WEEK_OPTS) : startOfMonth(addMonths(base, offset))
  const end = span === 'tuan' ? endOfWeek(start, WEEK_OPTS) : endOfMonth(start)
  const a = toKey(start)
  const b = toKey(end)
  const data = useLiveQuery(async () => {
    const [tasks, checks, habits] = await Promise.all([
      db.tasks.where('date').between(a, b, true, true).filter((t) => !!t.done).toArray(),
      db.habitChecks.where('date').between(a, b, true, true).filter((c) => !!c.done).toArray(),
      db.habits.toArray(),
    ])
    const byDay = new Map<string, string[]>()
    for (const t of tasks) byDay.set(t.date, [...(byDay.get(t.date) ?? []), t.title])
    const hName = new Map(habits.map((h) => [h.id!, `${h.icon} ${h.name}`]))
    for (const c of checks) {
      const n = hName.get(c.habitId)
      if (n) byDay.set(c.date, [...(byDay.get(c.date) ?? []), n])
    }
    return { total: tasks.length, habits: checks.length, days: [...byDay.entries()].sort((x, y) => y[0].localeCompare(x[0])) }
  }, [a, b])

  const label =
    span === 'tuan'
      ? offset === 0
        ? 'Tuần này'
        : `${format(start, 'd/M')} – ${format(end, 'd/M')}`
      : offset === 0
        ? 'Tháng này'
        : `Tháng ${format(start, 'M/yyyy')}`
  const n = (data?.total ?? 0) + (data?.habits ?? 0)

  return (
    <>
      <div className="flex gap-2">
        <button className="chip" aria-pressed={span === 'tuan'} onClick={() => (setSpan('tuan'), setOffset(0))}>
          Theo tuần
        </button>
        <button className="chip" aria-pressed={span === 'thang'} onClick={() => (setSpan('thang'), setOffset(0))}>
          Theo tháng
        </button>
      </div>
      <div className="flex items-center justify-between">
        <button className="rounded-full px-3 py-1 text-xl" aria-label="Trước" onClick={() => setOffset((o) => o - 1)}>
          ‹
        </button>
        <span className="font-extrabold">{label}</span>
        <button className="rounded-full px-3 py-1 text-xl disabled:opacity-30" aria-label="Sau" disabled={offset >= 0} onClick={() => setOffset((o) => o + 1)}>
          ›
        </button>
      </div>
      <BongLive page="week" pose={n > 0 ? 'crown' : 'hello'} size={72}>
        {n > 0 ? (
          <>
            {label} {v.p} đã xong <b>{data?.total}</b> việc và giữ <b>{data?.habits}</b> lần thói quen. Giỏi quá trời luôn ✨
          </>
        ) : (
          <>Chưa có gì ở đây hết. Một việc nhỏ xíu thôi cũng đáng được ghi lại nha {v.p} ♡</>
        )}
      </BongLive>
      {data?.days.map(([d, items]) => (
        <section key={d} className="card p-4">
          <h3 className="mb-1 text-sm font-extrabold text-ink-soft">{prettyDate(d)}</h3>
          <ul className="grid gap-1">
            {items.map((t, i) => (
              <li key={i} className="flex gap-2 text-[15px]">
                <span className="text-ok">✓</span>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
