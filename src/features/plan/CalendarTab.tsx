import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { db, type Task } from '../../db/db'
import { useTasks } from '../../db/days'
import { isScheduled, useHabitDone, useHabits } from '../../db/habits'
import { fromKey, monthTitle, prettyDate, toKey, todayKey, WEEK_OPTS } from '../../lib/date'
import { moodInfo } from '../../lib/mood'
import { MoodFace } from '../../components/ui'
import TaskList from '../today/TaskList'
import AddTaskSheet from '../tasks/AddTaskSheet'
import { IconPlus } from '../../components/icons'

type Mode = 'ngay' | 'tuan' | 'thang'
const DOW = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

export default function CalendarTab() {
  const [mode, setMode] = useState<Mode>('thang')
  const [sel, setSel] = useState(todayKey())
  const selDate = fromKey(sel)

  const range = useMemo(() => {
    if (mode === 'thang')
      return eachDayOfInterval({
        start: startOfWeek(startOfMonth(selDate), WEEK_OPTS),
        end: endOfWeek(endOfMonth(selDate), WEEK_OPTS),
      })
    return eachDayOfInterval({ start: startOfWeek(selDate, WEEK_OPTS), end: endOfWeek(selDate, WEEK_OPTS) })
  }, [mode, sel]) // eslint-disable-line react-hooks/exhaustive-deps

  const first = toKey(range[0])
  const last = toKey(range[range.length - 1])
  const info = useLiveQuery(async () => {
    const [tasks, logs] = await Promise.all([
      db.tasks.where('date').between(first, last, true, true).toArray(),
      db.dayLogs.where('date').between(first, last, true, true).toArray(),
    ])
    const byDay = new Map<string, Task[]>()
    for (const t of tasks) byDay.set(t.date, [...(byDay.get(t.date) ?? []), t])
    const mood = new Map(logs.filter((l) => l.mood).map((l) => [l.date, l.mood!]))
    return { byDay, mood }
  }, [first, last])

  const step = (dir: 1 | -1) => {
    if (mode === 'thang') setSel(toKey(addMonths(selDate, dir)))
    else if (mode === 'tuan') setSel(toKey(addWeeks(selDate, dir)))
    else setSel(toKey(addDays(selDate, dir)))
  }
  const title =
    mode === 'thang'
      ? monthTitle(selDate)
      : mode === 'tuan'
        ? `${format(range[0], 'd/M')} – ${format(range[6], 'd/M')}`
        : prettyDate(sel)

  return (
    <div className="grid gap-4">
      <div className="flex rounded-full bg-card p-1" role="tablist">
        {(
          [
            ['ngay', 'Ngày'],
            ['tuan', 'Tuần'],
            ['thang', 'Tháng'],
          ] as [Mode, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={mode === id}
            className={`flex-1 rounded-full py-2 text-sm font-extrabold ${mode === id ? 'bg-pink-soft text-ink' : 'text-ink-soft'}`}
            onClick={() => setMode(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="card p-3">
        <div className="mb-2 flex items-center justify-between">
          <button className="rounded-full px-3 py-1 text-xl" aria-label="Trước" onClick={() => step(-1)}>
            ‹
          </button>
          <button className="font-extrabold" onClick={() => setSel(todayKey())}>
            {title}
          </button>
          <button className="rounded-full px-3 py-1 text-xl" aria-label="Sau" onClick={() => step(1)}>
            ›
          </button>
        </div>
        {mode !== 'ngay' && (
          <>
            <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-ink-soft">
              {DOW.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-1">
              {range.map((d) => {
                const k = toKey(d)
                const tasks = info?.byDay.get(k) ?? []
                const left = tasks.filter((t) => !t.done && t.source !== 'softmode').length
                const mood = info?.mood.get(k)
                const isSel = k === sel
                const isToday = k === todayKey()
                const dim = mode === 'thang' && !isSameMonth(d, selDate)
                return (
                  <button
                    key={k}
                    onClick={() => setSel(k)}
                    aria-label={`${prettyDate(k)}${tasks.length ? `, ${tasks.length} việc` : ''}`}
                    aria-pressed={isSel}
                    className={`flex flex-col items-center rounded-xl py-1.5 ${isSel ? 'bg-pink text-on-pink' : isToday ? 'bg-pink-soft' : ''} ${dim ? 'opacity-35' : ''} ${mode === 'tuan' ? 'py-3' : ''}`}
                  >
                    <span className="text-sm font-extrabold">{format(d, 'd')}</span>
                    <span className="mt-0.5 flex h-2 items-center gap-0.5">
                      {mood && <span className="h-1.5 w-1.5 rounded-full" style={{ background: moodInfo(mood)!.color }} />}
                      {tasks.length > 0 && (
                        <span className={`h-1.5 w-1.5 rounded-full ${left ? 'bg-lilac' : 'bg-ok'}`} />
                      )}
                    </span>
                  </button>
                )
              })}
            </div>
            <p className="mt-2 flex justify-center gap-4 text-[11px] font-bold text-ink-soft">
              <span>
                <span className="mr-1 inline-block h-2 w-2 rounded-full bg-lilac" />
                còn việc
              </span>
              <span>
                <span className="mr-1 inline-block h-2 w-2 rounded-full bg-ok" />
                xong hết
              </span>
              <span>
                <span className="mr-1 inline-block h-2 w-2 rounded-full bg-[#FFB5C8]" />
                mood
              </span>
            </p>
          </>
        )}
      </div>

      <DayDetail date={sel} />
    </div>
  )
}

function DayDetail({ date }: { date: string }) {
  const tasks = useTasks(date)
  const habits = useHabits()
  const done = useHabitDone(date)
  const log = useLiveQuery(() => db.dayLogs.get(date), [date])
  const [adding, setAdding] = useState(false)
  const todays = habits?.filter((h) => isScheduled(h, date)) ?? []
  return (
    <section className="card p-4">
      <div className="mb-1 flex items-center gap-2">
        <h3 className="flex-1 font-extrabold">{date === todayKey() ? 'Hôm nay' : prettyDate(date)}</h3>
        {log?.mood && <MoodFace mood={log.mood} size={28} />}
        <button className="flex h-9 w-9 items-center justify-center rounded-full bg-pink-soft" aria-label="Thêm việc cho ngày này" onClick={() => setAdding(true)}>
          <IconPlus width={18} height={18} />
        </button>
      </div>
      {log?.isRestDay && <p className="text-sm font-bold text-ok">🌿 Ngày nghỉ</p>}
      {tasks && (
        <TaskList
          tasks={tasks}
          empty={<p className="py-3 text-center text-[15px] text-ink-soft">Ngày này chưa có việc gì, thảnh thơi ghê ♡</p>}
        />
      )}
      {todays.length > 0 && (
        <p className="mt-2 border-t border-line pt-2 text-sm text-ink-soft">
          🔥 Thói quen: {todays.map((h) => `${h.icon} ${h.name}${done?.has(h.id!) ? ' ✓' : ''}`).join(' · ')}
        </p>
      )}
      <AddTaskSheet open={adding} date={date} onClose={() => setAdding(false)} />
    </section>
  )
}
