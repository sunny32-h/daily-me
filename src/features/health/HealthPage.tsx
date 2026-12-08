import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { addWeeks, eachDayOfInterval, endOfWeek, format, startOfWeek } from 'date-fns'
import { Bar, BarChart, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { db } from '../../db/db'
import { updateDay, useDayLog } from '../../db/days'
import { setSetting, useSettings } from '../../db/settings'
import { fmtDuration, prettyDate, sleepMinutes, toKey, todayKey, WEEK_OPTS } from '../../lib/date'
import { Sheet, SubPage, toast } from '../../components/ui'
import { SleepSheet } from '../today/CheckInSheets'
import { useVoice } from '../../lib/useVoice'
import { axisStyle } from '../../lib/chart'
import StepsInput from './StepsInput'
import BongLive from '../bong/BongLive'

const DOW = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

export default function HealthPage() {
  const [offset, setOffset] = useState(0)
  const [sel, setSel] = useState(todayKey())
  const start = startOfWeek(addWeeks(new Date(), offset), WEEK_OPTS)
  const days = eachDayOfInterval({ start, end: endOfWeek(start, WEEK_OPTS) }).map(toKey)
  const logs = useLiveQuery(() => db.dayLogs.where('date').between(days[0], days[6], true, true).toArray(), [days[0]])
  const settings = useSettings()
  const goal = settings?.screenGoalMin ?? null

  const byDay = new Map((logs ?? []).map((l) => [l.date, l]))
  const rows = days.map((d, i) => {
    const l = byDay.get(d)
    const sl = sleepMinutes(l?.sleepStart, l?.sleepEnd)
    return {
      d,
      name: DOW[i],
      sleep: sl ? +(sl / 60).toFixed(1) : 0,
      water: l?.water ?? 0,
      steps: l?.steps ?? 0,
      screen: l?.screenTimeMin ? +(l.screenTimeMin / 60).toFixed(1) : 0,
      meals: !!l?.mealsOk,
    }
  })
  const avg = (k: 'sleep' | 'water' | 'steps' | 'screen') => {
    const v = rows.map((r) => r[k]).filter((x) => x > 0)
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0
  }

  return (
    <SubPage title="Sức khoẻ 🩺">
      <div className="mb-3">
        <BongLive page="health" pose="drink-water" size={64}>
          Ngủ đủ, uống nước, đi bộ xíu xiu là em vui lắm rồi nè ♡
        </BongLive>
      </div>
      <div className="mb-3 flex items-center justify-between">
        <button className="rounded-full px-3 py-1 text-xl" aria-label="Tuần trước" onClick={() => setOffset((o) => o - 1)}>
          ‹
        </button>
        <span className="font-extrabold">
          {offset === 0 ? 'Tuần này' : `${format(start, 'd/M')} – ${format(endOfWeek(start, WEEK_OPTS), 'd/M')}`}
        </span>
        <button className="rounded-full px-3 py-1 text-xl disabled:opacity-30" aria-label="Tuần sau" disabled={offset >= 0} onClick={() => setOffset((o) => o + 1)}>
          ›
        </button>
      </div>
      <div className="mb-4 grid grid-cols-7 gap-1">
        {days.map((d, i) => (
          <button
            key={d}
            aria-pressed={sel === d}
            disabled={d > todayKey()}
            onClick={() => setSel(d)}
            className={`rounded-xl py-2 text-center disabled:opacity-30 ${sel === d ? 'bg-pink text-on-pink' : 'bg-card'}`}
          >
            <span className="block text-[11px] font-bold">{DOW[i]}</span>
            <span className="text-sm font-extrabold">{d.slice(8).replace(/^0/, '')}</span>
          </button>
        ))}
      </div>

      <DayEditor date={sel} goal={goal} />

      <h2 className="mt-6 mb-2 px-1 text-lg font-extrabold">Biểu đồ tuần</h2>
      <div className="grid gap-3">
        <MiniChart title="😴 Giấc ngủ" unit="tiếng" data={rows} k="sleep" avg={avg('sleep')} color="#B9A3F0" line={8} />
        <MiniChart title="💧 Nước" unit="ly" data={rows} k="water" avg={avg('water')} color="#9FB7F0" line={8} />
        <MiniChart title="👟 Bước chân" unit="bước" data={rows} k="steps" avg={avg('steps')} color="#8FD3B6" />
        <MiniChart title="📱 Screen time" unit="tiếng" data={rows} k="screen" avg={avg('screen')} color="#FFB98A" line={goal ? goal / 60 : undefined} />
        <div className="card p-4">
          <h3 className="font-extrabold">🍚 Ăn đủ bữa</h3>
          <div className="mt-2 flex justify-between">
            {rows.map((r) => (
              <span key={r.d} className="flex flex-col items-center gap-1 text-xs font-bold text-ink-soft">
                <span className={`flex h-8 w-8 items-center justify-center rounded-full ${r.meals ? 'bg-ok/70 text-white' : 'bg-pink-soft'}`}>{r.meals ? '✓' : ''}</span>
                {r.name}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-3">
        <Link to="/buoc-chan" className="card bounce flex items-center gap-3 p-4">
          <span className="text-3xl">👟</span>
          <span className="flex-1">
            <span className="block font-extrabold">Kết nối bước chân</span>
            <span className="text-sm text-ink-soft">Lấy số bước từ app Sức khoẻ qua Phím tắt</span>
          </span>
          <span className="text-ink-soft">›</span>
        </Link>
        <ScreenGuide goal={goal} />
      </div>
    </SubPage>
  )
}

function MiniChart({
  title,
  unit,
  data,
  k,
  avg,
  color,
  line,
}: {
  title: string
  unit: string
  data: Record<string, unknown>[]
  k: string
  avg: number
  color: string
  line?: number
}) {
  const fmt = (n: number) => (k === 'steps' ? Math.round(n).toLocaleString('vi-VN') : n.toLocaleString('vi-VN', { maximumFractionDigits: 1 }))
  return (
    <div className="card p-4">
      <div className="flex items-baseline justify-between">
        <h3 className="font-extrabold">{title}</h3>
        <span className="text-sm text-ink-soft">
          TB {avg ? fmt(avg) : '—'} {unit}
        </span>
      </div>
      <div className="mt-2 h-28">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: -26 }}>
            <XAxis dataKey="name" tick={axisStyle} axisLine={false} tickLine={false} />
            <YAxis tick={axisStyle} axisLine={false} tickLine={false} width={50} tickFormatter={(n) => (k === 'steps' && n >= 1000 ? `${n / 1000}k` : n)} />
            {line !== undefined && <ReferenceLine y={line} stroke="var(--ink-soft)" strokeDasharray="4 4" />}
            <Bar dataKey={k} fill={color} radius={[8, 8, 8, 8]} maxBarSize={22} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

function DayEditor({ date, goal }: { date: string; goal: number | null }) {
  const log = useDayLog(date)
  const [sheet, setSheet] = useState<null | 'sleep' | 'steps' | 'screen'>(null)
  const v = useVoice()
  if (log === undefined) return null
  const sl = sleepMinutes(log?.sleepStart, log?.sleepEnd)
  const water = log?.water ?? 0
  const screen = log?.screenTimeMin
  const cell = 'flex items-center gap-3 rounded-2xl bg-pink-soft/60 px-3 py-3 text-left'
  return (
    <section className="card p-4">
      <h3 className="mb-3 font-extrabold">{date === todayKey() ? 'Hôm nay' : prettyDate(date)}</h3>
      <div className="grid grid-cols-2 gap-2">
        <button className={cell} onClick={() => setSheet('sleep')}>
          <span className="text-2xl">😴</span>
          <span>
            <span className="block text-xs font-bold text-ink-soft">Ngủ</span>
            <span className="font-extrabold">{sl ? fmtDuration(sl) : 'Chạm để ghi'}</span>
          </span>
        </button>
        <div className={cell}>
          <span className="text-2xl">💧</span>
          <span className="flex-1">
            <span className="block text-xs font-bold text-ink-soft">Nước</span>
            <span className="font-extrabold">{water}/8 ly</span>
          </span>
          <span className="flex flex-col gap-1">
            <button className="h-6 w-7 rounded-lg bg-card text-sm font-extrabold" aria-label="Thêm 1 ly" onClick={() => updateDay(date, { water: Math.min(20, water + 1) })}>
              +
            </button>
            <button className="h-6 w-7 rounded-lg bg-card text-sm font-extrabold" aria-label="Bớt 1 ly" onClick={() => updateDay(date, { water: Math.max(0, water - 1) })}>
              −
            </button>
          </span>
        </div>
        <button className={cell} onClick={() => setSheet('steps')}>
          <span className="text-2xl">👟</span>
          <span>
            <span className="block text-xs font-bold text-ink-soft">Bước chân</span>
            <span className="font-extrabold">{log?.steps ? log.steps.toLocaleString('vi-VN') : 'Chạm để ghi'}</span>
          </span>
        </button>
        <button className={cell} onClick={() => setSheet('screen')}>
          <span className="text-2xl">📱</span>
          <span>
            <span className="block text-xs font-bold text-ink-soft">Screen time</span>
            <span className={`font-extrabold ${goal && screen && screen > goal ? 'text-[#d9824e]' : ''}`}>
              {screen ? fmtDuration(screen) : 'Chạm để ghi'}
            </span>
          </span>
        </button>
      </div>
      <button
        className="chip mt-3 w-full justify-center"
        aria-pressed={!!log?.mealsOk}
        onClick={async () => {
          await updateDay(date, { mealsOk: !log?.mealsOk })
          if (!log?.mealsOk) toast(`Ăn đủ bữa là thương bản thân lắm đó ${v.p} 🍚`)
        }}
      >
        🍚 Hôm nay ăn đủ bữa
      </button>
      {goal && screen && screen > goal ? (
        <p className="mt-2 rounded-2xl bg-warn-soft px-3 py-2 text-sm font-semibold">
          Hơi quá mục tiêu xíu nè. Tối nay mình cất điện thoại sớm hơn chút hông {v.p}? 🌙
        </p>
      ) : null}
      <SleepSheet open={sheet === 'sleep'} date={date} onClose={() => setSheet(null)} />
      <StepsInput open={sheet === 'steps'} date={date} current={log?.steps} onClose={() => setSheet(null)} />
      <ScreenInput open={sheet === 'screen'} date={date} current={screen} onClose={() => setSheet(null)} />
    </section>
  )
}

function ScreenInput({ open, date, current, onClose }: { open: boolean; date: string; current?: number; onClose: () => void }) {
  const [h, setH] = useState('')
  const [m, setM] = useState('')
  useEffect(() => {
    if (open) {
      setH(current ? String(Math.floor(current / 60)) : '')
      setM(current ? String(current % 60) : '')
    }
  }, [open, current])
  return (
    <Sheet open={open} onClose={onClose} title="Screen time 📱">
      <form
        className="grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault()
          const total = (Number(h) || 0) * 60 + (Number(m) || 0)
          await updateDay(date, { screenTimeMin: total || undefined })
          toast('Em ghi lại rồi nè 📱')
          onClose()
        }}
      >
        <div className="flex items-center gap-2">
          <input className="field text-center text-2xl font-extrabold" inputMode="numeric" placeholder="0" value={h} onChange={(e) => setH(e.target.value.replace(/\D/g, '').slice(0, 2))} aria-label="Giờ" autoFocus />
          <span className="font-bold">giờ</span>
          <input className="field text-center text-2xl font-extrabold" inputMode="numeric" placeholder="0" value={m} onChange={(e) => setM(e.target.value.replace(/\D/g, '').slice(0, 2))} aria-label="Phút" />
          <span className="font-bold">phút</span>
        </div>
        <p className="text-center text-sm text-ink-soft">Xem trong Cài đặt iPhone → Thời gian sử dụng</p>
        <button className="btn btn-primary">Lưu</button>
      </form>
    </Sheet>
  )
}

function ScreenGuide({ goal }: { goal: number | null }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="card p-4">
      <button className="flex w-full items-center gap-3 text-left" onClick={() => setOpen((o) => !o)}>
        <span className="text-3xl">📱</span>
        <span className="flex-1">
          <span className="block font-extrabold">Screen time</span>
          <span className="text-sm text-ink-soft">Mục tiêu: {goal ? `${fmtDuration(goal)}/ngày` : 'chưa đặt'}</span>
        </span>
        <span className="text-ink-soft">{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <div className="mt-3 grid gap-3 text-[15px]">
          <ol className="list-decimal space-y-1 pl-5">
            <li>
              Mở <b>Cài đặt</b> trên iPhone → <b>Thời gian sử dụng</b>.
            </li>
            <li>
              Bấm <b>Xem tất cả hoạt động</b>, chọn <b>Ngày</b>.
            </li>
            <li>Nhìn số tổng ở trên cùng rồi ghi vào đây nha.</li>
          </ol>
          <label className="text-sm font-bold text-ink-soft">
            Mục tiêu mỗi ngày
            <select className="field mt-1 font-bold" value={goal ?? 0} onChange={(e) => setSetting('screenGoalMin', Number(e.target.value) || null)}>
              <option value={0}>Không đặt</option>
              {[60, 90, 120, 180, 240, 300, 360].map((n) => (
                <option key={n} value={n}>
                  {fmtDuration(n)}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
    </div>
  )
}
