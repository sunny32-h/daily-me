import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from 'date-fns'
import { db, type Period } from '../../db/db'
import { moodByPhase, PHASES, phaseOf, SYMPTOMS, type CycleStats } from '../../db/period'
import { monthTitle, prettyDate, shiftKey, toKey, todayKey, WEEK_OPTS, fromKey } from '../../lib/date'
import { moodInfo } from '../../lib/mood'
import { Confirm, MoodFace, Sheet, SubPage, toast } from '../../components/ui'
import { useVoice } from '../../lib/useVoice'
import { usePeriodStats } from './PeriodTodayCard'
import BongLive from '../bong/BongLive'

const dm = (k: string) => format(fromKey(k), 'd/M')

export default function PeriodPage() {
  const st = usePeriodStats()
  const logs = useLiveQuery(() => db.dayLogs.toArray(), [])
  const [startSheet, setStartSheet] = useState<'start' | 'end' | null>(null)
  const [edit, setEdit] = useState<Period | null>(null)
  const v = useVoice()
  const today = todayKey()
  if (!st) return null
  const ph = phaseOf(today, st)

  let line: string
  if (st.current) line = `${v.P} đang trong kỳ, ngày thứ ${ph?.day ?? 1} nè. Uống nước ấm, nghỉ nhiều nha, em ôm ${v.p} 🫂`
  else if (st.daysToNext !== undefined && st.daysToNext <= 3)
    line =
      st.daysToNext < 0
        ? `Kỳ đến muộn ${-st.daysToNext} ngày so với dự đoán. Lệch vài ngày là chuyện thường, cơ thể mỗi tháng mỗi khác mà ${v.p} ♡`
        : st.daysToNext === 0
          ? `Theo dự đoán thì kỳ có thể tới hôm nay đó ${v.p}. Mang theo đồ nha 🌸`
          : `Còn khoảng ${st.daysToNext} ngày nữa là tới kỳ (dự đoán). ${v.P} chuẩn bị sẵn đồ nha 🌸`
  else if (st.last) line = `Kỳ tiếp theo dự đoán vào ${dm(st.nextStart!)} — còn ${st.daysToNext} ngày.`
  else line = `Đánh dấu ngày bắt đầu kỳ gần nhất để em đoán kỳ sau cho ${v.p} nha 🌸`

  return (
    <SubPage title="Kinh nguyệt 🌸">
      <BongLive page="period" pose={st.current ? 'sad-hug' : 'flower'} size={76}>
        {line}
      </BongLive>

      <div className="mt-4 grid grid-cols-2 gap-3">
        {st.current && !st.current.endDate ? (
          <button className="btn btn-primary col-span-2" onClick={() => setStartSheet('end')}>
            🌙 Kỳ kết thúc rồi
          </button>
        ) : (
          <button className="btn btn-primary col-span-2" onClick={() => setStartSheet('start')}>
            🌸 Kỳ bắt đầu
          </button>
        )}
      </div>

      {st.last && (
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <Stat label="Chu kỳ TB" value={`${st.avgCycle} ngày`} />
          <Stat label="Hành kinh TB" value={`${st.avgLen} ngày`} />
          <Stat label="Kỳ sau (dự đoán)" value={dm(st.nextStart!)} />
        </div>
      )}
      {st.last && !st.enoughData && (
        <p className="mt-2 text-center text-xs text-ink-soft">Chưa đủ dữ liệu nên em tạm tính chu kỳ 28 ngày. Ghi thêm vài kỳ là đoán chuẩn hơn nha.</p>
      )}

      {ph && (
        <div className="card mt-4 flex items-center gap-3 p-4">
          <span className="text-3xl">{PHASES[ph.phase].icon}</span>
          <span>
            <span className="block font-extrabold">
              Hôm nay: {PHASES[ph.phase].label} · ngày {ph.day}
            </span>
            <span className="text-sm text-ink-soft">{PHASES[ph.phase].note}</span>
          </span>
        </div>
      )}

      <SymptomsToday st={st} />
      <PeriodCalendar st={st} />
      {logs && st.last && <MoodPhases st={st} logs={logs} />}

      {st.sorted.length > 0 && (
        <section className="mt-4">
          <h2 className="mb-2 px-1 text-lg font-extrabold">Các kỳ đã ghi</h2>
          <div className="card divide-y divide-line px-4">
            {[...st.sorted].reverse().map((p, i, arr) => {
              const prev = arr[i + 1]
              const len = p.endDate ? Math.round((fromKey(p.endDate).getTime() - fromKey(p.startDate).getTime()) / 864e5) + 1 : null
              const cyc = prev ? Math.round((fromKey(p.startDate).getTime() - fromKey(prev.startDate).getTime()) / 864e5) : null
              return (
                <button key={p.id} className="flex w-full items-center gap-3 py-3 text-left" onClick={() => setEdit(p)}>
                  <span className="text-xl">🌸</span>
                  <span className="flex-1">
                    <span className="block font-bold">
                      {dm(p.startDate)} → {p.endDate ? dm(p.endDate) : 'đang diễn ra'}
                    </span>
                    <span className="text-sm text-ink-soft">
                      {[len && `${len} ngày`, cyc && `chu kỳ ${cyc} ngày`, p.symptoms?.length && `${new Set(p.symptoms.flatMap((s) => s.items)).size} triệu chứng`]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <span className="text-ink-soft">›</span>
                </button>
              )
            })}
          </div>
        </section>
      )}
      <p className="mt-4 text-center text-xs text-ink-soft">
        Ngày kỳ sau, ngày rụng trứng đều là <b>dự đoán</b> từ dữ liệu {v.p} ghi, không dùng thay cho tư vấn y tế nha.
      </p>

      <MarkSheet mode={startSheet} st={st} onClose={() => setStartSheet(null)} />
      <EditPeriod period={edit} onClose={() => setEdit(null)} />
    </SubPage>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card px-2 py-3">
      <p className="text-[11px] font-bold text-ink-soft">{label}</p>
      <p className="font-extrabold">{value}</p>
    </div>
  )
}

function MarkSheet({ mode, st, onClose }: { mode: 'start' | 'end' | null; st: CycleStats; onClose: () => void }) {
  const [date, setDate] = useState(todayKey())
  const v = useVoice()
  return (
    <Sheet open={!!mode} onClose={onClose} title={mode === 'end' ? 'Kỳ kết thúc ngày nào?' : 'Kỳ bắt đầu ngày nào?'}>
      <form
        className="grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault()
          if (mode === 'end' && st.current) {
            if (date < st.current.startDate) return toast('Ngày kết thúc phải sau ngày bắt đầu nè')
            await db.periods.update(st.current.id!, { endDate: date })
            toast(`Xong kỳ này rồi, ${v.p} giỏi lắm ♡`)
          } else {
            if (st.sorted.some((p) => p.startDate === date)) return toast('Ngày này có rồi nè')
            await db.periods.add({ startDate: date })
            toast(`Em ghi lại rồi. Thương ${v.p} nhiều 🌸`)
          }
          onClose()
        }}
      >
        <div className="flex gap-2">
          {[0, -1, -2].map((d) => {
            const k = shiftKey(todayKey(), d)
            return (
              <button key={d} type="button" className="chip flex-1" aria-pressed={date === k} onClick={() => setDate(k)}>
                {d === 0 ? 'Hôm nay' : d === -1 ? 'Hôm qua' : dm(k)}
              </button>
            )
          })}
        </div>
        <input type="date" className="field" value={date} max={todayKey()} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <button className="btn btn-primary">Lưu</button>
      </form>
    </Sheet>
  )
}

function SymptomsToday({ st }: { st: CycleStats }) {
  const today = todayKey()
  // gắn triệu chứng vào kỳ gần nhất đã bắt đầu
  const owner = [...st.sorted].reverse().find((p) => p.startDate <= today)
  const items = owner?.symptoms?.find((s) => s.date === today)?.items ?? []
  if (!owner) return null
  const toggle = async (t: string) => {
    const next = items.includes(t) ? items.filter((x) => x !== t) : [...items, t]
    const rest = (owner.symptoms ?? []).filter((s) => s.date !== today)
    await db.periods.update(owner.id!, { symptoms: next.length ? [...rest, { date: today, items: next }] : rest })
  }
  return (
    <section className="card mt-4 p-4">
      <h3 className="mb-2 font-extrabold">Hôm nay thấy trong người sao?</h3>
      <div className="flex flex-wrap gap-2">
        {SYMPTOMS.map((s) => (
          <button key={s} className="chip" aria-pressed={items.includes(s)} onClick={() => toggle(s)}>
            {s}
          </button>
        ))}
      </div>
    </section>
  )
}

function PeriodCalendar({ st }: { st: CycleStats }) {
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const days = eachDayOfInterval({ start: startOfWeek(month, WEEK_OPTS), end: endOfWeek(endOfMonth(month), WEEK_OPTS) })
  const actual = useMemo(() => {
    const s = new Set<string>()
    for (const p of st.sorted) {
      const end = p.endDate ?? (p === st.current ? todayKey() : shiftKey(p.startDate, st.avgLen - 1))
      for (let d = p.startDate; d <= end; d = shiftKey(d, 1)) s.add(d)
    }
    return s
  }, [st])
  const predicted = useMemo(() => {
    const s = new Set<string>()
    if (!st.nextStart) return s
    let start = st.nextStart
    for (let c = 0; c < 3; c++) {
      for (let i = 0; i < st.avgLen; i++) s.add(shiftKey(start, i))
      start = shiftKey(start, st.avgCycle)
    }
    return s
  }, [st])
  const today = todayKey()
  return (
    <section className="card mt-4 p-3">
      <div className="mb-2 flex items-center justify-between">
        <button className="rounded-full px-3 py-1 text-xl" aria-label="Tháng trước" onClick={() => setMonth((m) => addMonths(m, -1))}>
          ‹
        </button>
        <span className="font-extrabold">{monthTitle(month)}</span>
        <button className="rounded-full px-3 py-1 text-xl" aria-label="Tháng sau" onClick={() => setMonth((m) => addMonths(m, 1))}>
          ›
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-ink-soft">
        {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {days.map((d) => {
          const k = toKey(d)
          const isA = actual.has(k)
          const isP = !isA && predicted.has(k) && k >= today
          const ph = !isA && !isP ? phaseOf(k, st) : null
          return (
            <span
              key={k}
              className={`relative flex aspect-square items-center justify-center rounded-xl text-sm font-bold ${isSameMonth(d, month) ? '' : 'opacity-30'} ${
                isA ? 'bg-pink text-on-pink' : isP ? 'border-2 border-dashed border-pink' : ''
              } ${k === today ? 'ring-2 ring-lilac' : ''}`}
            >
              {format(d, 'd')}
              {ph?.phase === 'rung' && <span className="absolute bottom-1 h-1.5 w-1.5 rounded-full bg-lilac" />}
            </span>
          )
        })}
      </div>
      <p className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] font-bold text-ink-soft">
        <span>
          <span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-pink" />
          đã ghi
        </span>
        <span>
          <span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm border-2 border-dashed border-pink" />
          dự đoán
        </span>
        <span>
          <span className="mr-1 inline-block h-2 w-2 rounded-full bg-lilac" />
          rụng trứng (dự đoán)
        </span>
      </p>
    </section>
  )
}

function MoodPhases({ st, logs }: { st: CycleStats; logs: import('../../db/db').DayLog[] }) {
  const rows = moodByPhase(logs, st)
  if (!rows.some((r) => r.n > 0)) return null
  return (
    <section className="card mt-4 p-4">
      <h3 className="mb-1 font-extrabold">Mood theo từng giai đoạn</h3>
      <p className="mb-3 text-sm text-ink-soft">Từ những ngày có ghi mood</p>
      <div className="grid gap-2">
        {rows.map((r) => (
          <div key={r.phase} className="flex items-center gap-3">
            <span className="w-6 text-xl">{PHASES[r.phase].icon}</span>
            <span className="flex-1 text-[15px] font-bold">{PHASES[r.phase].label.replace(' (dự đoán)', '')}</span>
            {r.avg ? (
              <>
                <span className="text-sm text-ink-soft">{moodInfo(Math.round(r.avg))?.label}</span>
                <MoodFace mood={Math.round(r.avg)} size={28} />
              </>
            ) : (
              <span className="text-sm text-ink-soft">chưa có</span>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}

function EditPeriod({ period, onClose }: { period: Period | null; onClose: () => void }) {
  const [del, setDel] = useState(false)
  return (
    <>
      <Sheet open={!!period} onClose={onClose} title="Sửa kỳ này">
        {period && (
          <div className="grid gap-3">
            <label className="text-sm font-bold text-ink-soft">
              Bắt đầu
              <input type="date" className="field mt-1" defaultValue={period.startDate} max={todayKey()} onChange={(e) => e.target.value && db.periods.update(period.id!, { startDate: e.target.value })} />
            </label>
            <label className="text-sm font-bold text-ink-soft">
              Kết thúc
              <input
                type="date"
                className="field mt-1"
                defaultValue={period.endDate}
                min={period.startDate}
                max={todayKey()}
                onChange={(e) => db.periods.update(period.id!, { endDate: e.target.value || undefined })}
              />
            </label>
            {period.symptoms?.length ? (
              <div className="rounded-2xl bg-lilac-soft px-4 py-3 text-sm">
                {period.symptoms
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .map((s) => (
                    <p key={s.date}>
                      <b>{prettyDate(s.date)}:</b> {s.items.join(', ')}
                    </p>
                  ))}
              </div>
            ) : null}
            <button className="btn btn-primary" onClick={onClose}>
              Xong
            </button>
            <button className="btn btn-ghost" onClick={() => setDel(true)}>
              Xoá kỳ này
            </button>
          </div>
        )}
      </Sheet>
      <Confirm
        open={del}
        title="Xoá kỳ này nha?"
        okText="Xoá"
        danger
        onCancel={() => setDel(false)}
        onOk={async () => {
          setDel(false)
          await db.periods.delete(period!.id!)
          onClose()
        }}
      />
    </>
  )
}

