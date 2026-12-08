import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Goal, type Wish } from '../../db/db'
import { makePhotoBlobs } from '../../lib/image'
import { todayKey } from '../../lib/date'
import { Bar, BongSays, burstHearts, Confirm, Empty, Sheet, SubPage, Tabs, toast } from '../../components/ui'
import { Thumb } from '../photos/PhotosTab'
import { useVoice } from '../../lib/useVoice'

type Tab = 'muc-tieu' | 'wish' | 'bucket'

export default function GoalsPage() {
  const [sp, setSp] = useSearchParams()
  const tab = (sp.get('tab') as Tab) || 'muc-tieu'
  return (
    <SubPage title="Mục tiêu & Wish jar 🫙">
      <Tabs<Tab>
        value={tab}
        onChange={(t) => setSp({ tab: t }, { replace: true })}
        tabs={[
          { id: 'muc-tieu', label: '🎯 Mục tiêu' },
          { id: 'wish', label: '🫙 Wish jar' },
          { id: 'bucket', label: '🪣 Bucket list' },
        ]}
      />
      {tab === 'muc-tieu' && <GoalsTab />}
      {tab === 'wish' && <WishJar />}
      {tab === 'bucket' && <Bucket />}
    </SubPage>
  )
}

/* ---------------- Mục tiêu năm / tháng ---------------- */
const pct = (g: Goal) => (g.milestones.length ? g.milestones.filter((m) => m.done).length / g.milestones.length : 0)

function GoalsTab() {
  const year = new Date().getFullYear()
  const [y, setY] = useState(year)
  const goals = useLiveQuery(() => db.goals.where('year').equals(y).toArray(), [y])
  const [edit, setEdit] = useState<Goal | 'new' | null>(null)
  const v = useVoice()
  const yearGoals = (goals ?? []).filter((g) => !g.month)
  const monthGoals = (goals ?? []).filter((g) => g.month).sort((a, b) => (b.month ?? 0) - (a.month ?? 0))
  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between">
        <button className="rounded-full px-3 py-1 text-xl" aria-label="Năm trước" onClick={() => setY(y - 1)}>
          ‹
        </button>
        <span className="font-extrabold">Năm {y}</span>
        <button className="rounded-full px-3 py-1 text-xl" aria-label="Năm sau" onClick={() => setY(y + 1)}>
          ›
        </button>
      </div>
      <button className="btn btn-primary" onClick={() => setEdit('new')}>
        + Mục tiêu mới
      </button>
      {goals?.length === 0 && <Empty pose="star-cloud" title="Năm nay muốn làm được gì nè?" sub={`Chia thành mốc nhỏ là thấy dễ liền ${v.p} ơi`} />}
      {yearGoals.length > 0 && <h3 className="px-1 font-extrabold">Cả năm</h3>}
      {yearGoals.map((g) => (
        <GoalCard key={g.id} g={g} onEdit={() => setEdit(g)} />
      ))}
      {monthGoals.length > 0 && <h3 className="px-1 font-extrabold">Theo tháng</h3>}
      {monthGoals.map((g) => (
        <GoalCard key={g.id} g={g} onEdit={() => setEdit(g)} />
      ))}
      <GoalSheet goal={edit} year={y} onClose={() => setEdit(null)} />
    </div>
  )
}

function GoalCard({ g, onEdit }: { g: Goal; onEdit: () => void }) {
  const p = pct(g)
  return (
    <section className="card p-4">
      <button className="flex w-full items-center gap-2 text-left" onClick={onEdit}>
        <span className="flex-1">
          <span className="block font-extrabold">{g.title}</span>
          {g.month && <span className="text-xs text-ink-soft">Tháng {g.month}</span>}
        </span>
        <span className="font-extrabold text-pink">{Math.round(p * 100)}%</span>
      </button>
      <div className="mt-2">
        <Bar value={p} color={p >= 1 ? 'var(--ok)' : 'var(--pink)'} />
      </div>
      {g.milestones.length > 0 && (
        <ul className="mt-3 grid gap-1.5">
          {g.milestones.map((m, i) => (
            <li key={i}>
              <button
                className="flex w-full items-center gap-2 text-left text-[15px]"
                onClick={async (e) => {
                  const ms = g.milestones.map((x, k) => (k === i ? { ...x, done: !x.done } : x))
                  await db.goals.update(g.id!, { milestones: ms })
                  if (!m.done) {
                    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
                    burstHearts(r.left + 12, r.top)
                    if (ms.every((x) => x.done)) toast('Hoàn thành mục tiêu luôn rồi! 🎉👑')
                  }
                }}
              >
                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 text-xs ${m.done ? 'border-ok bg-ok text-white' : 'border-pink/60'}`}>
                  {m.done ? '✓' : ''}
                </span>
                <span className={m.done ? 'text-ink-soft line-through' : ''}>{m.text}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function GoalSheet({ goal, year, onClose }: { goal: Goal | 'new' | null; year: number; onClose: () => void }) {
  const g = goal && goal !== 'new' ? goal : null
  const [title, setTitle] = useState('')
  const [month, setMonth] = useState<number | undefined>()
  const [ms, setMs] = useState<{ text: string; done: boolean }[]>([])
  const [del, setDel] = useState(false)
  useEffect(() => {
    if (!goal) return
    setTitle(g?.title ?? '')
    setMonth(g?.month)
    setMs(g ? g.milestones.map((m) => ({ ...m })) : [{ text: '', done: false }, { text: '', done: false }])
  }, [goal]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Sheet open={!!goal} onClose={onClose} title={g ? 'Sửa mục tiêu' : 'Mục tiêu mới 🎯'}>
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!title.trim()) return
            const data = { title: title.trim(), year: g?.year ?? year, month, milestones: ms.filter((m) => m.text.trim()).map((m) => ({ ...m, text: m.text.trim() })) }
            if (g) await db.goals.update(g.id!, data)
            else await db.goals.add(data)
            onClose()
          }}
        >
          <input className="field font-bold" placeholder="Mục tiêu (vd: Đọc 12 cuốn sách)" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} autoFocus={!g} />
          <select className="field font-bold" value={month ?? 0} onChange={(e) => setMonth(Number(e.target.value) || undefined)}>
            <option value={0}>Cả năm {g?.year ?? year}</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                Tháng {m}
              </option>
            ))}
          </select>
          <p className="text-sm font-bold text-ink-soft">Các mốc nhỏ</p>
          {ms.map((m, i) => (
            <div key={i} className="flex gap-2">
              <input className="field !py-2" placeholder={`Mốc ${i + 1}`} value={m.text} onChange={(e) => setMs((s) => s.map((x, k) => (k === i ? { ...x, text: e.target.value } : x)))} maxLength={80} />
              <button type="button" className="px-2 text-ink-soft" aria-label="Bỏ mốc" onClick={() => setMs((s) => s.filter((_, k) => k !== i))}>
                ✕
              </button>
            </div>
          ))}
          <button type="button" className="btn btn-ghost !py-1 text-sm" onClick={() => setMs((s) => [...s, { text: '', done: false }])}>
            + Thêm mốc
          </button>
          <button className="btn btn-primary" disabled={!title.trim()}>
            Lưu
          </button>
          {g && (
            <button type="button" className="btn btn-ghost" onClick={() => setDel(true)}>
              Xoá mục tiêu
            </button>
          )}
        </form>
      </Sheet>
      <Confirm
        open={del}
        title="Xoá mục tiêu này?"
        okText="Xoá"
        danger
        onCancel={() => setDel(false)}
        onOk={async () => {
          setDel(false)
          await db.goals.delete(g!.id!)
          onClose()
        }}
      />
    </>
  )
}

/* ---------------- Wish jar ---------------- */
function Jar({ count, dropping }: { count: number; dropping: boolean }) {
  const papers = Math.min(count, 18)
  const colors = ['#FFB5C8', '#C9B8F5', '#FFD86B', '#8FD3B6', '#9FB7F0', '#FFB98A']
  return (
    <div className="relative mx-auto h-56 w-44">
      {dropping && <span className="paper-drop absolute top-10 left-1/2 z-10 h-5 w-8 rounded-sm bg-[#FFD86B] shadow" />}
      <svg viewBox="0 0 176 224" className="h-full w-full">
        <rect x={48} y={8} width={80} height={22} rx={8} fill="#D8B4A0" />
        <path d="M40 34 h96 q10 0 10 12 v4 q18 14 18 40 v100 q0 26 -26 26 h-100 q-26 0 -26 -26 v-100 q0 -26 18 -40 v-4 q0 -12 10 -12z" fill="var(--card-solid)" stroke="var(--lilac)" strokeWidth={4} opacity={0.95} />
        {Array.from({ length: papers }, (_, i) => {
          const row = Math.floor(i / 4)
          const col = i % 4
          return (
            <rect
              key={i}
              x={34 + col * 27 + (row % 2) * 10}
              y={192 - row * 18}
              width={24}
              height={14}
              rx={3}
              fill={colors[i % colors.length]}
              transform={`rotate(${((i * 37) % 30) - 15} ${46 + col * 27} ${199 - row * 18})`}
            />
          )
        })}
        <path d="M52 70 q-8 30 -4 90" stroke="#fff" strokeWidth={6} strokeLinecap="round" fill="none" opacity={0.5} />
      </svg>
    </div>
  )
}

function WishJar() {
  const wishes = useLiveQuery(async () => (await db.wishes.toArray()).filter((w) => (w.kind ?? 'wish') === 'wish'), [])
  const [text, setText] = useState('')
  const [dropping, setDropping] = useState(false)
  const [opened, setOpened] = useState(false)
  const [fulfil, setFulfil] = useState<Wish | null>(null)
  const v = useVoice()
  const waiting = (wishes ?? []).filter((w) => !w.fulfilled)
  const done = (wishes ?? []).filter((w) => w.fulfilled).sort((a, b) => (b.fulfilledAt ?? 0) - (a.fulfilledAt ?? 0))
  const d = new Date()
  const lastDays = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() < 3
  return (
    <div className="grid gap-4">
      <Jar count={waiting.length} dropping={dropping} />
      <p className="-mt-2 text-center text-sm font-bold text-ink-soft">{waiting.length} điều ước trong lọ</p>
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!text.trim()) return
          await db.wishes.add({ text: text.trim(), createdAt: Date.now(), kind: 'wish' })
          setText('')
          setDropping(true)
          setTimeout(() => setDropping(false), 1150)
        }}
      >
        <input className="field" placeholder="Em ước…" value={text} onChange={(e) => setText(e.target.value)} maxLength={100} />
        <button className="btn btn-primary !px-4" disabled={!text.trim()}>
          Bỏ vào
        </button>
      </form>
      {lastDays && waiting.length > 0 && !opened && (
        <BongSays pose="star-cloud" size={64}>
          Cuối tháng rồi nè {v.p}! Mở lọ xem lại điều ước hông? ✨
        </BongSays>
      )}
      <button className="btn btn-soft" onClick={() => setOpened((o) => !o)} disabled={!waiting.length}>
        {opened ? 'Đậy nắp lại' : '🫙 Mở lọ xem lại'}
      </button>
      {opened && (
        <ul className="grid gap-2">
          {waiting.map((w) => (
            <li key={w.id} className="card pop-in flex items-center gap-3 p-3">
              <span className="text-xl">📜</span>
              <span className="flex-1 font-hand text-xl">{w.text}</span>
              <button className="chip shrink-0 text-sm" onClick={() => setFulfil(w)}>
                ✨ Làm được rồi
              </button>
            </li>
          ))}
        </ul>
      )}
      {done.length > 0 && (
        <section>
          <h3 className="mb-2 px-1 font-extrabold">🌟 Đã thực hiện</h3>
          <DoneList list={done} />
        </section>
      )}
      <FulfilSheet wish={fulfil} onClose={() => setFulfil(null)} />
    </div>
  )
}

function DoneList({ list }: { list: Wish[] }) {
  const photos = useLiveQuery(async () => {
    const ids = list.map((w) => w.fulfilledPhotoId).filter((x): x is number => !!x)
    return new Map((await db.photos.bulkGet(ids)).filter(Boolean).map((p) => [p!.id!, p!]))
  }, [list])
  return (
    <div className="grid gap-2">
      {list.map((w) => {
        const p = w.fulfilledPhotoId ? photos?.get(w.fulfilledPhotoId) : undefined
        return (
          <div key={w.id} className="card flex items-center gap-3 p-3">
            {p ? <Thumb p={p} className="h-14 w-14 shrink-0 rounded-2xl" /> : <span className="text-2xl">🌟</span>}
            <span className="flex-1">
              <span className="block font-bold">{w.text}</span>
              {w.fulfilledNote && <span className="text-sm text-ink-soft">{w.fulfilledNote}</span>}
              {w.fulfilledAt && <span className="block text-xs text-ink-soft">{new Date(w.fulfilledAt).toLocaleDateString('vi-VN')}</span>}
            </span>
          </div>
        )
      })}
    </div>
  )
}

function FulfilSheet({ wish, onClose }: { wish: Wish | null; onClose: () => void }) {
  const [note, setNote] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  const v = useVoice()
  useEffect(() => {
    if (wish) {
      setNote('')
      setFile(null)
      setBusy(false)
    }
  }, [wish])
  return (
    <Sheet open={!!wish} onClose={onClose} title="Điều ước thành sự thật 🌟">
      {wish && (
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            setBusy(true)
            let photoId: number | undefined
            if (file) {
              try {
                const blobs = await makePhotoBlobs(file)
                photoId = await db.photos.add({ date: todayKey(), ...blobs, caption: wish.text, tags: ['Điều ước'], createdAt: Date.now() })
              } catch {
                toast('Em hông đọc được ảnh, lưu không kèm ảnh nha')
              }
            }
            await db.wishes.update(wish.id!, { fulfilled: true, fulfilledAt: Date.now(), fulfilledNote: note.trim() || undefined, fulfilledPhotoId: photoId })
            toast(`Yayyy! Chúc mừng ${v.p} 🎉✨`)
            onClose()
          }}
        >
          <p className="rounded-2xl bg-lilac-soft px-4 py-3 text-center font-hand text-xl">{wish.text}</p>
          <input className="field" placeholder="Kể em nghe chút nè…" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} />
          <button type="button" className="btn btn-soft" onClick={() => ref.current?.click()}>
            {file ? `📷 ${file.name.slice(0, 24)}` : '📷 Thêm ảnh kỷ niệm'}
            <input
              ref={ref}
              type="file"
              accept="image/*"
              className="hidden"
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null)
                e.target.value = ''
              }}
            />
          </button>
          <p className="text-center text-xs text-ink-soft">Ảnh cũng được cất vào Kỷ niệm luôn nha</p>
          <button className="btn btn-primary" disabled={busy}>
            Lưu lại 🌟
          </button>
        </form>
      )}
    </Sheet>
  )
}

/* ---------------- Bucket list ---------------- */
function Bucket() {
  const items = useLiveQuery(async () => (await db.wishes.toArray()).filter((w) => w.kind === 'bucket').sort((a, b) => Number(!!a.fulfilled) - Number(!!b.fulfilled) || a.createdAt - b.createdAt), [])
  const [text, setText] = useState('')
  const [fulfil, setFulfil] = useState<Wish | null>(null)
  const [del, setDel] = useState<Wish | null>(null)
  const v = useVoice()
  const n = items?.filter((i) => i.fulfilled).length ?? 0
  return (
    <div className="grid gap-3">
      <BongSays pose="star-cloud" size={64}>
        Những điều {v.p} muốn làm một lần trong đời. Đã tick {n}/{items?.length ?? 0} rồi nè ✨
      </BongSays>
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!text.trim()) return
          await db.wishes.add({ text: text.trim(), createdAt: Date.now(), kind: 'bucket' })
          setText('')
        }}
      >
        <input className="field" placeholder="Ngắm bình minh trên biển…" value={text} onChange={(e) => setText(e.target.value)} maxLength={100} />
        <button className="btn btn-primary !px-4" disabled={!text.trim()}>
          Thêm
        </button>
      </form>
      {items && items.length > 0 && (
        <ul className="card divide-y divide-line px-4">
          {items.map((w) => (
            <li key={w.id} className="flex items-center gap-3 py-3">
              <button
                aria-label={w.fulfilled ? 'Đã làm' : `Đánh dấu đã làm: ${w.text}`}
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${w.fulfilled ? 'border-ok bg-ok text-white' : 'border-pink/60'}`}
                onClick={() => (w.fulfilled ? db.wishes.update(w.id!, { fulfilled: false, fulfilledAt: undefined }) : setFulfil(w))}
              >
                {w.fulfilled ? '✓' : ''}
              </button>
              <span className={`flex-1 ${w.fulfilled ? 'text-ink-soft line-through' : 'font-semibold'}`}>{w.text}</span>
              <button className="px-1 text-ink-soft" aria-label="Xoá" onClick={() => setDel(w)}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      <FulfilSheet wish={fulfil} onClose={() => setFulfil(null)} />
      <Confirm
        open={!!del}
        title="Bỏ mục này khỏi bucket list?"
        okText="Bỏ"
        danger
        onCancel={() => setDel(null)}
        onOk={async () => {
          await db.wishes.delete(del!.id!)
          setDel(null)
        }}
      />
    </div>
  )
}
