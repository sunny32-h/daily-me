import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Course, type TimetableRow } from '../../db/db'
import { dowOf, DOW_SHORT } from '../../db/habits'
import { shiftKey, todayKey } from '../../lib/date'
import { Confirm, Empty, Segmented, Sheet, toast } from '../../components/ui'
import TaskList from '../today/TaskList'
import AddTaskSheet from '../tasks/AddTaskSheet'
import Pomodoro from './Pomodoro'
import { loadTimer } from './studyTimer'
import { useVoice } from '../../lib/useVoice'
import BongLive from '../bong/BongLive'

type Sub = 'tkb' | 'deadline' | 'diem' | 'pomodoro'

export default function StudyTab() {
  const [sub, setSub] = useState<Sub>(() => (loadTimer().running ? 'pomodoro' : 'tkb'))
  return (
    <div className="grid gap-4">
      <BongLive page="study" pose="study" size={64}>
        Học từng chút một, mệt thì nghỉ 5 phút rồi mình học tiếp nha 📚
      </BongLive>
      <Segmented
        value={sub}
        onChange={setSub}
        options={[
          ['tkb', 'TKB'],
          ['deadline', 'Deadline'],
          ['diem', 'Điểm'],
          ['pomodoro', '🍅'],
        ]}
      />
      {sub === 'tkb' && <Timetable />}
      {sub === 'deadline' && <Deadlines />}
      {sub === 'diem' && <Grades />}
      {sub === 'pomodoro' && <Pomodoro />}
    </div>
  )
}

/* ---------------- Thời khoá biểu ---------------- */
function Timetable() {
  const rows = useLiveQuery(() => db.timetable.toArray(), [])
  const [day, setDay] = useState(dowOf(todayKey()))
  const [edit, setEdit] = useState<TimetableRow | 'new' | null>(null)
  const list = (rows ?? []).filter((r) => r.dayOfWeek === day).sort((a, b) => a.start.localeCompare(b.start))
  return (
    <>
      <div className="flex justify-between gap-1">
        {[1, 2, 3, 4, 5, 6, 7].map((d) => {
          const has = rows?.some((r) => r.dayOfWeek === d)
          return (
            <button key={d} className="chip relative flex-1 !px-0" aria-pressed={day === d} onClick={() => setDay(d)}>
              {DOW_SHORT[d]}
              {has && <span className="absolute -top-0.5 right-1 h-1.5 w-1.5 rounded-full bg-lilac" />}
            </button>
          )
        })}
      </div>
      {list.length === 0 ? (
        <Empty pose="study" title={`${DOW_SHORT[day] === 'CN' ? 'Chủ nhật' : 'Thứ ' + (day + 1)} không có tiết nào`} sub="Rảnh thì nghỉ ngơi nha ♡" />
      ) : (
        <ul className="grid gap-2">
          {list.map((r) => (
            <li key={r.id}>
              <button className="card bounce flex w-full items-center gap-3 p-4 text-left" onClick={() => setEdit(r)}>
                <span className="w-14 shrink-0 text-center">
                  <span className="block font-extrabold">{r.start}</span>
                  <span className="text-xs text-ink-soft">{r.end}</span>
                </span>
                <span className="h-10 w-1 rounded-full bg-lilac" />
                <span className="flex-1">
                  <span className="block font-extrabold">{r.subject}</span>
                  {r.room && <span className="text-sm text-ink-soft">📍 {r.room}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button className="btn btn-primary" onClick={() => setEdit('new')}>
        + Thêm tiết học
      </button>
      <TimetableSheet row={edit} day={day} onClose={() => setEdit(null)} />
    </>
  )
}

function TimetableSheet({ row, day, onClose }: { row: TimetableRow | 'new' | null; day: number; onClose: () => void }) {
  const r = row && row !== 'new' ? row : null
  const [subject, setSubject] = useState('')
  const [days, setDays] = useState<number[]>([day])
  const [start, setStart] = useState('07:30')
  const [end, setEnd] = useState('09:30')
  const [room, setRoom] = useState('')
  const [del, setDel] = useState(false)
  useEffect(() => {
    if (!row) return
    setSubject(r?.subject ?? '')
    setDays([r?.dayOfWeek ?? day])
    setStart(r?.start ?? '07:30')
    setEnd(r?.end ?? '09:30')
    setRoom(r?.room ?? '')
  }, [row]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Sheet open={!!row} onClose={onClose} title={r ? 'Sửa tiết học' : 'Tiết học mới 📚'}>
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!subject.trim() || !days.length) return
            const base = { subject: subject.trim(), start, end, room: room.trim() || undefined }
            if (r) await db.timetable.update(r.id!, { ...base, dayOfWeek: days[0] })
            else await db.timetable.bulkAdd(days.map((d) => ({ ...base, dayOfWeek: d })))
            onClose()
          }}
        >
          <input className="field font-bold" placeholder="Môn học" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={50} autoFocus={!r} />
          <div className="flex justify-between gap-1">
            {[1, 2, 3, 4, 5, 6, 7].map((d) => (
              <button
                key={d}
                type="button"
                className="chip flex-1 !px-0"
                aria-pressed={days.includes(d)}
                onClick={() => (r ? setDays([d]) : setDays((s) => (s.includes(d) ? s.filter((x) => x !== d) : [...s, d])))}
              >
                {DOW_SHORT[d]}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-sm font-bold text-ink-soft">
              Bắt đầu
              <input type="time" className="field mt-1" value={start} onChange={(e) => setStart(e.target.value)} />
            </label>
            <label className="text-sm font-bold text-ink-soft">
              Kết thúc
              <input type="time" className="field mt-1" value={end} onChange={(e) => setEnd(e.target.value)} />
            </label>
          </div>
          <input className="field" placeholder="Phòng (vd: B4-202)" value={room} onChange={(e) => setRoom(e.target.value)} maxLength={30} />
          <button className="btn btn-primary" disabled={!subject.trim() || !days.length}>
            Lưu
          </button>
          {r && (
            <button type="button" className="btn btn-ghost" onClick={() => setDel(true)}>
              Xoá tiết này
            </button>
          )}
        </form>
      </Sheet>
      <Confirm
        open={del}
        title="Xoá tiết học này?"
        okText="Xoá"
        danger
        onCancel={() => setDel(false)}
        onOk={async () => {
          setDel(false)
          await db.timetable.delete(r!.id!)
          onClose()
        }}
      />
    </>
  )
}

/* ---------------- Deadline = việc có nhãn Học tập ---------------- */
function Deadlines() {
  const today = todayKey()
  const tasks = useLiveQuery(
    async () =>
      (await db.tasks.where('date').aboveOrEqual(shiftKey(today, -30)).filter((t) => t.label === 'Học tập').toArray()).sort(
        (a, b) => a.done - b.done || a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''),
      ),
    [today],
  )
  const [adding, setAdding] = useState(false)
  const open = (tasks ?? []).filter((t) => !t.done)
  const next = open.find((t) => t.date >= today)
  const days = next ? Math.round((new Date(next.date).getTime() - new Date(today).getTime()) / 864e5) : null
  return (
    <>
      {next && (
        <div className="card p-4 text-center">
          <p className="text-sm font-bold text-ink-soft">Deadline gần nhất</p>
          <p className="text-lg font-extrabold">{next.title}</p>
          <p className="font-hand text-2xl text-pink">{days === 0 ? 'Hôm nay nè!' : `còn ${days} ngày`}</p>
        </div>
      )}
      <section className="card p-4">
        <TaskList tasks={tasks ?? []} showDate empty={<p className="py-2 text-center text-[15px] text-ink-soft">Chưa có deadline nào, nhẹ nhõm ghê ✨</p>} />
      </section>
      <button className="btn btn-primary" onClick={() => setAdding(true)}>
        + Thêm deadline
      </button>
      <AddTaskSheet open={adding} onClose={() => setAdding(false)} defaultLabel="Học tập" title="Deadline mới 📚" />
    </>
  )
}

/* ---------------- Điểm & GPA ---------------- */
export function to4(s: number): { g4: number; letter: string } {
  if (s >= 8.5) return { g4: 4, letter: 'A' }
  if (s >= 8) return { g4: 3.5, letter: 'B+' }
  if (s >= 7) return { g4: 3, letter: 'B' }
  if (s >= 6.5) return { g4: 2.5, letter: 'C+' }
  if (s >= 5.5) return { g4: 2, letter: 'C' }
  if (s >= 5) return { g4: 1.5, letter: 'D+' }
  if (s >= 4) return { g4: 1, letter: 'D' }
  return { g4: 0, letter: 'F' }
}

export function gpa(courses: Course[]) {
  const graded = courses.filter((c) => c.score10 !== undefined && c.credits > 0)
  const cr = graded.reduce((a, c) => a + c.credits, 0)
  if (!cr) return null
  return {
    g10: graded.reduce((a, c) => a + c.score10! * c.credits, 0) / cr,
    g4: graded.reduce((a, c) => a + to4(c.score10!).g4 * c.credits, 0) / cr,
    credits: cr,
  }
}

function Grades() {
  const courses = useLiveQuery(() => db.courses.toArray(), [])
  const [edit, setEdit] = useState<Course | 'new' | null>(null)
  const v = useVoice()
  const sems = useMemo(() => [...new Set((courses ?? []).map((c) => c.semester))].sort().reverse(), [courses])
  const all = gpa(courses ?? [])
  return (
    <>
      {all && (
        <div className="card grid grid-cols-3 gap-2 p-4 text-center">
          <div>
            <p className="text-xs font-bold text-ink-soft">GPA hệ 4</p>
            <p className="text-2xl font-extrabold text-pink">{all.g4.toFixed(2)}</p>
          </div>
          <div>
            <p className="text-xs font-bold text-ink-soft">Hệ 10</p>
            <p className="text-2xl font-extrabold">{all.g10.toFixed(2)}</p>
          </div>
          <div>
            <p className="text-xs font-bold text-ink-soft">Tín chỉ</p>
            <p className="text-2xl font-extrabold">{all.credits}</p>
          </div>
        </div>
      )}
      {courses?.length === 0 && <Empty pose="study" title="Chưa có môn nào" sub={`Nhập điểm từng môn là em tự tính GPA cho ${v.p} nha`} />}
      {sems.map((s) => {
        const list = (courses ?? []).filter((c) => c.semester === s)
        const g = gpa(list)
        return (
          <section key={s} className="card p-4">
            <div className="mb-1 flex items-baseline justify-between">
              <h3 className="font-extrabold">{s}</h3>
              {g && (
                <span className="text-sm font-bold text-ink-soft">
                  GPA {g.g4.toFixed(2)} · {g.g10.toFixed(2)}
                </span>
              )}
            </div>
            <ul className="divide-y divide-line">
              {list.map((c) => {
                const conv = c.score10 !== undefined ? to4(c.score10) : null
                return (
                  <li key={c.id}>
                    <button className="flex w-full items-center gap-3 py-2.5 text-left" onClick={() => setEdit(c)}>
                      <span className="flex-1">
                        <span className="block font-bold">{c.name}</span>
                        <span className="text-xs text-ink-soft">{c.credits} tín chỉ</span>
                      </span>
                      {conv ? (
                        <span className="text-right">
                          <span className="block font-extrabold">{c.score10}</span>
                          <span className="text-xs text-ink-soft">
                            {conv.letter} · {conv.g4}
                          </span>
                        </span>
                      ) : (
                        <span className="text-sm text-ink-soft">chưa có điểm</span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
      <button className="btn btn-primary" onClick={() => setEdit('new')}>
        + Thêm môn
      </button>
      <p className="text-center text-xs text-ink-soft">Quy đổi hệ 4 theo thang phổ biến: A ≥ 8.5 · B+ ≥ 8 · B ≥ 7 · C+ ≥ 6.5 · C ≥ 5.5 · D+ ≥ 5 · D ≥ 4</p>
      <CourseSheet course={edit} semesters={sems} onClose={() => setEdit(null)} />
    </>
  )
}

function CourseSheet({ course, semesters, onClose }: { course: Course | 'new' | null; semesters: string[]; onClose: () => void }) {
  const c = course && course !== 'new' ? course : null
  const [name, setName] = useState('')
  const [credits, setCredits] = useState('3')
  const [score, setScore] = useState('')
  const [sem, setSem] = useState('')
  const [del, setDel] = useState(false)
  useEffect(() => {
    if (!course) return
    setName(c?.name ?? '')
    setCredits(String(c?.credits ?? 3))
    setScore(c?.score10 !== undefined ? String(c.score10) : '')
    setSem(c?.semester ?? semesters[0] ?? `HK1 ${new Date().getFullYear()}-${new Date().getFullYear() + 1}`)
  }, [course]) // eslint-disable-line react-hooks/exhaustive-deps
  const sc = score.trim() ? parseFloat(score.replace(',', '.')) : undefined
  const bad = sc !== undefined && (!Number.isFinite(sc) || sc < 0 || sc > 10)
  return (
    <>
      <Sheet open={!!course} onClose={onClose} title={c ? 'Sửa môn' : 'Môn mới'}>
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            const cr = Number(credits)
            if (!name.trim() || !cr || bad || !sem.trim()) return
            const data = { name: name.trim(), credits: cr, score10: sc, semester: sem.trim() }
            if (c) await db.courses.update(c.id!, data)
            else await db.courses.add(data)
            toast(sc !== undefined && sc >= 8.5 ? 'Điểm A luôn! Giỏi quá trời 🎓✨' : 'Lưu rồi nè')
            onClose()
          }}
        >
          <input className="field font-bold" placeholder="Tên môn" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus={!c} />
          <div className="grid grid-cols-2 gap-2">
            <label className="text-sm font-bold text-ink-soft">
              Số tín chỉ
              <input className="field mt-1" inputMode="numeric" value={credits} onChange={(e) => setCredits(e.target.value.replace(/\D/g, ''))} />
            </label>
            <label className="text-sm font-bold text-ink-soft">
              Điểm hệ 10
              <input className={`field mt-1 ${bad ? '!border-warn' : ''}`} inputMode="decimal" placeholder="để trống nếu chưa có" value={score} onChange={(e) => setScore(e.target.value)} />
            </label>
          </div>
          <label className="text-sm font-bold text-ink-soft">
            Học kỳ
            <input className="field mt-1" list="sem-list" value={sem} onChange={(e) => setSem(e.target.value)} maxLength={30} />
            <datalist id="sem-list">
              {semesters.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </label>
          {sc !== undefined && !bad && (
            <p className="text-center text-sm font-bold text-ink-soft">
              → {to4(sc).letter} · {to4(sc).g4} hệ 4
            </p>
          )}
          <button className="btn btn-primary" disabled={!name.trim() || !Number(credits) || bad}>
            Lưu
          </button>
          {c && (
            <button type="button" className="btn btn-ghost" onClick={() => setDel(true)}>
              Xoá môn này
            </button>
          )}
        </form>
      </Sheet>
      <Confirm
        open={del}
        title="Xoá môn này?"
        okText="Xoá"
        danger
        onCancel={() => setDel(false)}
        onOk={async () => {
          setDel(false)
          await db.courses.delete(c!.id!)
          onClose()
        }}
      />
    </>
  )
}

export function useStudyTotal() {
  return useLiveQuery(async () => {
    const all = await db.studySessions.toArray()
    const today = todayKey()
    return {
      total: all.reduce((a, s) => a + s.minutes, 0),
      today: all.filter((s) => s.date === today).reduce((a, s) => a + s.minutes, 0),
      week: all.filter((s) => s.date > shiftKey(today, -7)).reduce((a, s) => a + s.minutes, 0),
    }
  }, [])
}

