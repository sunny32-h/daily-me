import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Person } from '../../db/db'
import { Confirm, Empty, Sheet, SubPage, toast } from '../../components/ui'
import { useVoice } from '../../lib/useVoice'

/** Ngày sắp tới (hằng năm) của 1 mốc 'MM-DD' hoặc 'YYYY-MM-DD' → số ngày còn lại. */
export function daysUntil(md: string, now = new Date()): number {
  const [m, d] = md.slice(-5).split('-').map(Number)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  let next = new Date(now.getFullYear(), m - 1, d)
  if (next < today) next = new Date(now.getFullYear() + 1, m - 1, d)
  return Math.round((next.getTime() - today.getTime()) / 864e5)
}

const fmtMD = (s: string) => {
  const [m, d] = s.slice(-5).split('-')
  return `${Number(d)}/${Number(m)}`
}

export interface Upcoming {
  person: Person
  label: string
  days: number
  age?: number
}

export function upcomingOf(people: Person[]): Upcoming[] {
  const out: Upcoming[] = []
  for (const p of people) {
    if (p.birthday) {
      const days = daysUntil(p.birthday)
      const by = p.birthday.length === 10 ? Number(p.birthday.slice(0, 4)) : undefined
      const nextYear = new Date(Date.now() + days * 864e5).getFullYear()
      out.push({ person: p, label: 'Sinh nhật', days, age: by ? nextYear - by : undefined })
    }
    for (const d of p.importantDates ?? []) if (d.date) out.push({ person: p, label: d.label || 'Ngày quan trọng', days: daysUntil(d.date) })
  }
  return out.sort((a, b) => a.days - b.days)
}

export default function PeoplePage() {
  const people = useLiveQuery(async () => (await db.people.toArray()).sort((a, b) => a.name.localeCompare(b.name, 'vi')), [])
  const [edit, setEdit] = useState<Person | 'new' | null>(null)
  const v = useVoice()
  const up = upcomingOf(people ?? []).filter((u) => u.days <= 30)
  return (
    <SubPage title="Người quen 🎂">
      {up.length > 0 && (
        <section className="card mb-4 p-4">
          <h3 className="mb-2 font-extrabold">Sắp tới trong 30 ngày</h3>
          <ul className="grid gap-2">
            {up.map((u, i) => (
              <li key={i} className="flex items-center gap-3">
                <span className="text-2xl">{u.label === 'Sinh nhật' ? '🎂' : '💝'}</span>
                <span className="flex-1">
                  <span className="block font-bold">
                    {u.label} {u.person.name}
                    {u.age ? ` (${u.age} tuổi)` : ''}
                  </span>
                </span>
                <span className={`rounded-full px-3 py-1 text-sm font-extrabold ${u.days <= 3 ? 'bg-warn-soft' : 'bg-pink-soft'}`}>
                  {u.days === 0 ? 'Hôm nay!' : `còn ${u.days} ngày`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <button className="btn btn-primary w-full" onClick={() => setEdit('new')}>
        + Thêm người
      </button>
      <div className="mt-3">
        {people?.length === 0 ? (
          <Empty pose="hello" title="Chưa có ai trong sổ hết" sub={`Thêm sinh nhật bạn bè, gia đình là em nhắc trước 3 ngày cho ${v.p} nha`} />
        ) : (
          <ul className="card divide-y divide-line px-4">
            {people?.map((p) => (
              <li key={p.id}>
                <button className="flex w-full items-center gap-3 py-3 text-left" onClick={() => setEdit(p)}>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lilac-soft font-extrabold">{p.name.charAt(0).toUpperCase()}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{p.name}</span>
                    <span className="text-sm text-ink-soft">
                      {[p.relation, p.birthday && `🎂 ${fmtMD(p.birthday)}`].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  {p.giftIdeas && <span title="Có ý tưởng quà">🎁</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <PersonSheet person={edit} onClose={() => setEdit(null)} />
    </SubPage>
  )
}

const RELATIONS = ['Gia đình', 'Bạn thân', 'Bạn bè', 'Người yêu', 'Đồng nghiệp', 'Thầy cô']

function PersonSheet({ person, onClose }: { person: Person | 'new' | null; onClose: () => void }) {
  const p = person && person !== 'new' ? person : null
  const [name, setName] = useState('')
  const [relation, setRelation] = useState('')
  const [bd, setBd] = useState('') // dd/mm hoặc dd/mm/yyyy
  const [dates, setDates] = useState<{ label: string; date: string }[]>([])
  const [gifts, setGifts] = useState('')
  const [del, setDel] = useState(false)
  useEffect(() => {
    if (!person) return
    setName(p?.name ?? '')
    setRelation(p?.relation ?? '')
    setBd(p?.birthday ? toDMY(p.birthday) : '')
    setDates(p?.importantDates?.map((d) => ({ label: d.label, date: toDMY(d.date) })) ?? [])
    setGifts(p?.giftIdeas ?? '')
  }, [person]) // eslint-disable-line react-hooks/exhaustive-deps
  const bdParsed = parseDMY(bd)
  return (
    <>
      <Sheet open={!!person} onClose={onClose} title={p ? p.name : 'Người mới'}>
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!name.trim()) return
            if (bd.trim() && !bdParsed) return toast('Ngày sinh nhập kiểu 25/12 hoặc 25/12/2003 nha')
            const data: Omit<Person, 'id'> = {
              name: name.trim(),
              relation: relation.trim() || undefined,
              birthday: bdParsed ?? undefined,
              importantDates: dates.map((d) => ({ label: d.label.trim(), date: parseDMY(d.date) ?? '' })).filter((d) => d.date),
              giftIdeas: gifts.trim() || undefined,
            }
            if (p) await db.people.update(p.id!, data)
            else await db.people.add(data)
            onClose()
          }}
        >
          <input className="field font-bold" placeholder="Tên" value={name} onChange={(e) => setName(e.target.value)} maxLength={50} autoFocus={!p} />
          <div className="flex flex-wrap gap-2">
            {RELATIONS.map((r) => (
              <button key={r} type="button" className="chip" aria-pressed={relation === r} onClick={() => setRelation(relation === r ? '' : r)}>
                {r}
              </button>
            ))}
          </div>
          <label className="text-sm font-bold text-ink-soft">
            Sinh nhật
            <input className="field mt-1" inputMode="numeric" placeholder="25/12 hoặc 25/12/2003" value={bd} onChange={(e) => setBd(e.target.value)} maxLength={10} />
          </label>
          <p className="text-sm font-bold text-ink-soft">Ngày quan trọng khác</p>
          {dates.map((d, i) => (
            <div key={i} className="flex gap-2">
              <input className="field !py-2" placeholder="Kỷ niệm quen nhau…" value={d.label} onChange={(e) => setDates((s) => s.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)))} maxLength={40} />
              <input className="field !w-28 !py-2" inputMode="numeric" placeholder="dd/mm" value={d.date} onChange={(e) => setDates((s) => s.map((x, k) => (k === i ? { ...x, date: e.target.value } : x)))} maxLength={10} />
              <button type="button" className="px-1 text-ink-soft" aria-label="Bỏ" onClick={() => setDates((s) => s.filter((_, k) => k !== i))}>
                ✕
              </button>
            </div>
          ))}
          <button type="button" className="btn btn-ghost !py-1 text-sm" onClick={() => setDates((s) => [...s, { label: '', date: '' }])}>
            + Thêm ngày
          </button>
          <textarea className="field min-h-20" placeholder="🎁 Ý tưởng quà (thích gấu bông, đang muốn tai nghe…)" value={gifts} onChange={(e) => setGifts(e.target.value)} />
          <button className="btn btn-primary" disabled={!name.trim()}>
            Lưu
          </button>
          {p && (
            <button type="button" className="btn btn-ghost" onClick={() => setDel(true)}>
              Xoá khỏi sổ
            </button>
          )}
        </form>
      </Sheet>
      <Confirm
        open={del}
        title={`Xoá ${p?.name} khỏi sổ?`}
        okText="Xoá"
        danger
        onCancel={() => setDel(false)}
        onOk={async () => {
          setDel(false)
          await db.people.delete(p!.id!)
          onClose()
        }}
      />
    </>
  )
}

/** "25/12" → "12-25", "25/12/2003" → "2003-12-25" */
function parseDMY(s: string): string | null {
  const m = s.trim().match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}))?$/)
  if (!m) return null
  const d = Number(m[1])
  const mo = Number(m[2])
  if (mo < 1 || mo > 12 || d < 1 || d > new Date(2024, mo, 0).getDate()) return null
  const md = `${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  return m[3] ? `${m[3]}-${md}` : md
}
function toDMY(s: string) {
  const [mo, d] = s.slice(-5).split('-').map(Number)
  return s.length === 10 ? `${d}/${mo}/${s.slice(0, 4)}` : `${d}/${mo}`
}

/** Thẻ trên Hôm nay: nhắc trước 3 ngày và đúng ngày. */
export function PeopleTodayCard() {
  const people = useLiveQuery(() => db.people.toArray(), [])
  const v = useVoice()
  const up = upcomingOf(people ?? []).filter((u) => u.days === 0 || u.days === 3 || (u.days < 3 && u.days > 0))
  if (!up.length) return null
  return (
    <Link to="/nguoi-quen" className="card bounce mt-4 flex items-center gap-3 p-4">
      <span className="text-3xl">🎂</span>
      <span className="flex-1 text-[15px]">
        {up.map((u, i) => (
          <span key={i} className="block font-semibold">
            {u.days === 0 ? `Hôm nay là ${u.label.toLowerCase()} ${u.person.name} nè! Nhắn chúc mừng liền nha ${v.p} 🎉` : `Còn ${u.days} ngày nữa là ${u.label.toLowerCase()} ${u.person.name}${u.person.giftIdeas ? ' — có ý tưởng quà rồi đó 🎁' : ''}`}
          </span>
        ))}
      </span>
      <span className="text-ink-soft">›</span>
    </Link>
  )
}
