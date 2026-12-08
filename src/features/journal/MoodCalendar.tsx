import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, isSameMonth, startOfMonth, startOfWeek } from 'date-fns'
import { db } from '../../db/db'
import { monthTitle, toKey, todayKey, WEEK_OPTS } from '../../lib/date'
import { MOODS, moodInfo } from '../../lib/mood'
import { IconBack, IconChevron } from '../../components/icons'

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

/** Lịch mood: mỗi ô ngày tô màu theo mood. */
export default function MoodCalendar() {
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const from = startOfWeek(startOfMonth(month), WEEK_OPTS)
  const to = endOfWeek(endOfMonth(month), WEEK_OPTS)
  const days = eachDayOfInterval({ start: from, end: to })
  const logs = useLiveQuery(
    async () => {
      const rows = await db.dayLogs.where('date').between(toKey(from), toKey(to), true, true).toArray()
      return new Map(rows.map((r) => [r.date, r]))
    },
    [toKey(from), toKey(to)],
  )
  const today = todayKey()

  const counts = MOODS.map((m) => ({
    ...m,
    n: [...(logs?.values() ?? [])].filter((l) => l.mood === m.value && l.date.startsWith(toKey(month).slice(0, 7))).length,
  }))

  return (
    <section className="card p-4">
      <div className="mb-3 flex items-center justify-between">
        <button className="bounce rounded-full p-2 text-ink-soft" aria-label="Tháng trước" onClick={() => setMonth((m) => addMonths(m, -1))}>
          <IconBack width={20} height={20} />
        </button>
        <h2 className="text-lg font-extrabold">{monthTitle(month)}</h2>
        <button className="bounce rounded-full p-2 text-ink-soft" aria-label="Tháng sau" onClick={() => setMonth((m) => addMonths(m, 1))}>
          <IconChevron width={20} height={20} />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1.5 text-center">
        {WEEKDAYS.map((w) => (
          <span key={w} className="pb-1 text-[12px] font-bold text-ink-soft">
            {w}
          </span>
        ))}
        {days.map((d) => {
          const key = toKey(d)
          const log = logs?.get(key)
          const m = moodInfo(log?.mood)
          const inMonth = isSameMonth(d, month)
          const future = key > today
          const wrote = !!(log?.journal?.trim() || log?.happyThings?.some((h) => h.trim()))
          const cell = (
            <span
              className={`relative flex aspect-square items-center justify-center rounded-xl text-[14px] font-bold ${
                key === today ? 'ring-2 ring-pink' : ''
              } ${inMonth ? '' : 'opacity-35'}`}
              style={{ background: m ? m.color : 'var(--pink-soft)', color: m ? '#4A3B52' : undefined, opacity: future && inMonth ? 0.5 : undefined }}
            >
              {d.getDate()}
              {wrote && <span className="absolute right-1 bottom-0.5 text-[8px]">♡</span>}
            </span>
          )
          return future ? (
            <span key={key}>{cell}</span>
          ) : (
            <Link key={key} to={`/nhat-ky/${key}`} className="bounce" aria-label={`${key}${m ? ', ' + m.label : ''}`}>
              {cell}
            </Link>
          )
        })}
      </div>
      <div className="mt-4 flex flex-wrap justify-center gap-x-3 gap-y-1.5">
        {counts.map((m) => (
          <span key={m.value} className="flex items-center gap-1 text-[13px] text-ink-soft">
            <span className="h-3 w-3 rounded-full" style={{ background: m.color }} />
            {m.label}
            {m.n > 0 && <b className="text-ink">{m.n}</b>}
          </span>
        ))}
      </div>
    </section>
  )
}
