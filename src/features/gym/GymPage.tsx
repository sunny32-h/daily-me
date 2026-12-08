import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { db, type Exercise, type Workout } from '../../db/db'
import { prettyDate, todayKey } from '../../lib/date'
import { Confirm, Empty, Segmented, Sheet, SubPage, toast } from '../../components/ui'
import { axisStyle } from '../../lib/chart'
import { useVoice } from '../../lib/useVoice'
import BongLive from '../bong/BongLive'

const blank = (): Exercise => ({ name: '', sets: 3, reps: 10, weight: undefined })

export default function GymPage() {
  const [tab, setTab] = useState<'nhat-ky' | 'tien-bo'>('nhat-ky')
  const [edit, setEdit] = useState<Workout | 'new' | null>(null)
  const workouts = useLiveQuery(async () => (await db.workouts.toArray()).sort((a, b) => b.date.localeCompare(a.date) || (b.id ?? 0) - (a.id ?? 0)), [])
  const v = useVoice()
  return (
    <SubPage title="Gym 🏋️">
      <div className="mb-3">
        <BongLive page="gym" pose="gym" size={64}>
          Tập vừa sức thôi, nghỉ ngơi cũng là một phần của tiến bộ nha {v.p} 💪
        </BongLive>
      </div>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          ['nhat-ky', 'Nhật ký tập'],
          ['tien-bo', 'Tiến bộ'],
        ]}
      />
      <div className="mt-4 grid gap-3">
        {tab === 'nhat-ky' ? (
          <>
            <button className="btn btn-primary" onClick={() => setEdit('new')}>
              + Ghi buổi tập
            </button>
            {workouts?.length === 0 && <Empty pose="gym" title="Chưa có buổi tập nào" sub={`Tập 10 phút thôi cũng là tập đó ${v.p} 💪`} />}
            {workouts?.map((w) => (
              <button key={w.id} className="card bounce p-4 text-left" onClick={() => setEdit(w)}>
                <p className="text-sm font-extrabold text-ink-soft">{w.date === todayKey() ? 'Hôm nay' : prettyDate(w.date)}</p>
                <ul className="mt-1 grid gap-0.5">
                  {w.exercises.map((e, i) => (
                    <li key={i} className="flex justify-between gap-2 text-[15px]">
                      <span className="font-bold">{e.name}</span>
                      <span className="text-ink-soft">
                        {e.sets}×{e.reps}
                        {e.weight ? ` · ${e.weight}kg` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
                {w.note && <p className="mt-1 text-sm text-ink-soft">“{w.note}”</p>}
              </button>
            ))}
          </>
        ) : (
          <Progress workouts={workouts ?? []} />
        )}
      </div>
      <WorkoutSheet workout={edit} names={useMemo(() => names(workouts ?? []), [workouts])} onClose={() => setEdit(null)} />
    </SubPage>
  )
}

function names(ws: Workout[]) {
  return [...new Set(ws.flatMap((w) => w.exercises.map((e) => e.name)))]
}

function Progress({ workouts }: { workouts: Workout[] }) {
  const list = names(workouts)
  const [ex, setEx] = useState<string>('')
  const cur = ex || list[0]
  const data = useMemo(
    () =>
      workouts
        .filter((w) => w.exercises.some((e) => e.name === cur))
        .map((w) => {
          const es = w.exercises.filter((e) => e.name === cur)
          return {
            date: w.date.slice(5).split('-').reverse().join('/'),
            key: w.date,
            weight: Math.max(...es.map((e) => e.weight ?? 0)),
            volume: es.reduce((a, e) => a + e.sets * e.reps * (e.weight || 1), 0),
          }
        })
        .sort((a, b) => a.key.localeCompare(b.key)),
    [workouts, cur],
  )
  if (!list.length) return <Empty pose="gym" title="Ghi vài buổi tập là em vẽ biểu đồ tiến bộ cho nha" />
  const hasWeight = data.some((d) => d.weight > 0)
  const first = data[0]
  const last = data[data.length - 1]
  return (
    <>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {list.map((n) => (
          <button key={n} className="chip shrink-0" aria-pressed={n === cur} onClick={() => setEx(n)}>
            {n}
          </button>
        ))}
      </div>
      <div className="card p-4">
        <h3 className="font-extrabold">{hasWeight ? 'Mức tạ cao nhất (kg)' : 'Khối lượng tập (set × rep)'}</h3>
        {data.length > 1 && hasWeight && last.weight > first.weight && (
          <p className="text-sm font-bold text-ok">Tăng {+(last.weight - first.weight).toFixed(1)}kg so với buổi đầu ✨</p>
        )}
        <div className="mt-2 h-48">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
              <CartesianGrid stroke="var(--line)" vertical={false} />
              <XAxis dataKey="date" tick={axisStyle} axisLine={false} tickLine={false} />
              <YAxis tick={axisStyle} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: 14, border: 'none', background: 'var(--card-solid)', color: 'var(--ink)' }} />
              <Line type="monotone" dataKey={hasWeight ? 'weight' : 'volume'} name={hasWeight ? 'kg' : 'khối lượng'} stroke="#F28DB2" strokeWidth={3} dot={{ r: 4, fill: '#F28DB2' }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </>
  )
}

function WorkoutSheet({ workout, names, onClose }: { workout: Workout | 'new' | null; names: string[]; onClose: () => void }) {
  const [date, setDate] = useState(todayKey())
  const [items, setItems] = useState<Exercise[]>([blank()])
  const [note, setNote] = useState('')
  const [del, setDel] = useState(false)
  const w = workout && workout !== 'new' ? workout : null
  useEffect(() => {
    if (!workout) return
    setDate(w?.date ?? todayKey())
    setItems(w ? w.exercises.map((e) => ({ ...e })) : [blank()])
    setNote(w?.note ?? '')
  }, [workout]) // eslint-disable-line react-hooks/exhaustive-deps
  const upd = (i: number, p: Partial<Exercise>) => setItems((s) => s.map((e, k) => (k === i ? { ...e, ...p } : e)))
  const valid = items.filter((e) => e.name.trim())
  return (
    <>
      <Sheet open={!!workout} onClose={onClose} title={w ? 'Sửa buổi tập' : 'Buổi tập mới 💪'}>
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!valid.length) return
            const data = { date, exercises: valid.map((x) => ({ ...x, name: x.name.trim() })), note: note.trim() || undefined }
            if (w) await db.workouts.update(w.id!, data)
            else await db.workouts.add(data)
            toast('Ghi rồi nè, giỏi quá 💪✨')
            onClose()
          }}
        >
          <input type="date" className="field" value={date} max={todayKey()} onChange={(e) => e.target.value && setDate(e.target.value)} />
          <datalist id="ex-names">
            {names.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          {items.map((it, i) => (
            <div key={i} className="rounded-2xl bg-pink-soft/60 p-3">
              <div className="flex gap-2">
                <input className="field !py-2 font-bold" list="ex-names" placeholder="Bài tập (vd: Squat)" value={it.name} onChange={(e) => upd(i, { name: e.target.value })} maxLength={40} />
                {items.length > 1 && (
                  <button type="button" className="px-2 text-ink-soft" aria-label="Bỏ bài này" onClick={() => setItems((s) => s.filter((_, k) => k !== i))}>
                    ✕
                  </button>
                )}
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <NumField label="Set" value={it.sets} onChange={(n) => upd(i, { sets: n ?? 0 })} />
                <NumField label="Rep" value={it.reps} onChange={(n) => upd(i, { reps: n ?? 0 })} />
                <NumField label="Tạ (kg)" value={it.weight} decimal onChange={(n) => upd(i, { weight: n })} />
              </div>
            </div>
          ))}
          <button type="button" className="btn btn-ghost !py-1 text-sm" onClick={() => setItems((s) => [...s, blank()])}>
            + Thêm bài
          </button>
          <textarea className="field min-h-16" placeholder="Ghi chú (cảm thấy sao, chỗ nào mỏi…)" value={note} onChange={(e) => setNote(e.target.value)} />
          <button className="btn btn-primary" disabled={!valid.length}>
            Lưu
          </button>
          {w && (
            <button type="button" className="btn btn-ghost" onClick={() => setDel(true)}>
              Xoá buổi này
            </button>
          )}
        </form>
      </Sheet>
      <Confirm
        open={del}
        title="Xoá buổi tập này nha?"
        okText="Xoá"
        danger
        onCancel={() => setDel(false)}
        onOk={async () => {
          setDel(false)
          await db.workouts.delete(w!.id!)
          onClose()
        }}
      />
    </>
  )
}

function NumField({ label, value, onChange, decimal }: { label: string; value?: number; onChange: (n: number | undefined) => void; decimal?: boolean }) {
  const [txt, setTxt] = useState(value === undefined ? '' : String(value))
  useEffect(() => {
    const cur = parseFloat(txt)
    if ((Number.isFinite(cur) ? cur : undefined) !== value) setTxt(value === undefined ? '' : String(value))
  }, [value]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <label className="text-xs font-bold text-ink-soft">
      {label}
      <input
        className="field mt-1 !py-2 text-center font-extrabold"
        inputMode={decimal ? 'decimal' : 'numeric'}
        value={txt}
        onChange={(e) => {
          const t = e.target.value.replace(',', '.').replace(decimal ? /[^\d.]/g : /\D/g, '')
          setTxt(t)
          const n = parseFloat(t)
          onChange(Number.isFinite(n) ? n : undefined)
        }}
      />
    </label>
  )
}
