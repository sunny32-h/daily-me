import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Meal } from '../../db/db'
import { Confirm, Sheet, SubPage, toast } from '../../components/ui'
import Bong from '../../components/Bong'
import { useHasKey } from '../../lib/ai'
import { loadImage, resizeTo, useObjectUrl } from '../../lib/image'
import { prettyDate, shiftKey, todayKey } from '../../lib/date'
import { useVoice } from '../../lib/useVoice'
import { estimateMeal } from './meals'

const hmNow = () => new Date().toTimeString().slice(0, 5)
const slot = (t: string) => (t < '10:30' ? '🌅 Sáng' : t < '14:30' ? '☀️ Trưa' : t < '17:30' ? '🍪 Xế' : t < '21:30' ? '🌙 Tối' : '🌌 Khuya')

/** Hôm nay ăn gì: giờ ăn, món, ảnh (tuỳ), calo Bông ước lượng. */
export default function MealsPage() {
  const v = useVoice()
  const [date, setDate] = useState(todayKey())
  const [open, setOpen] = useState(false)
  const [del, setDel] = useState<Meal | null>(null)
  const meals = useLiveQuery(async () => (await db.meals.where('date').equals(date).toArray()).sort((a, b) => a.time.localeCompare(b.time)), [date])
  const total = (meals ?? []).reduce((a, m) => a + (m.kcal ?? 0), 0)
  const isToday = date === todayKey()

  return (
    <SubPage title="Ăn uống 🍽️">
      <div className="card flex items-center justify-between p-2">
        <button className="bounce rounded-full px-3 py-1.5 text-lg" onClick={() => setDate(shiftKey(date, -1))} aria-label="Hôm trước">
          ‹
        </button>
        <p className="font-extrabold">{isToday ? 'Hôm nay' : prettyDate(date)}</p>
        <button className="bounce rounded-full px-3 py-1.5 text-lg disabled:opacity-30" disabled={isToday} onClick={() => setDate(shiftKey(date, 1))} aria-label="Hôm sau">
          ›
        </button>
      </div>

      <div className="card mt-3 flex items-center gap-3 p-4">
        <Bong pose="eat" size={60} />
        <div className="min-w-0 flex-1">
          <p className="font-extrabold">
            {meals?.length ? `${meals.length} bữa${total ? ` · khoảng ${total.toLocaleString('vi')} kcal` : ''}` : `${isToday ? 'Hôm nay' : 'Ngày này'} chưa ghi bữa nào`}
          </p>
          <p className="text-[13px] text-ink-soft">{total ? 'Calo do Bông ước lượng, chỉ để tham khảo thôi nha' : `Ăn gì cứ ghi vô, có ảnh thì em đoán calo giúp ${v.p}`}</p>
        </div>
      </div>

      <div className="mt-3 grid gap-2">
        {(meals ?? []).map((m) => (
          <MealRow key={m.id} m={m} onDelete={() => setDel(m)} />
        ))}
      </div>

      <button className="btn btn-primary mt-4 w-full" onClick={() => setOpen(true)}>
        + Ghi bữa ăn
      </button>

      <AddMealSheet open={open} date={date} onClose={() => setOpen(false)} />
      <Confirm
        open={!!del}
        title="Xoá bữa này?"
        message={del ? `${del.time} · ${del.items}` : ''}
        okText="Xoá"
        danger
        onOk={async () => {
          if (del?.id) await db.meals.delete(del.id)
          setDel(null)
        }}
        onCancel={() => setDel(null)}
      />
    </SubPage>
  )
}

function MealRow({ m, onDelete }: { m: Meal; onDelete: () => void }) {
  const url = useObjectUrl(m.photoBlob)
  const has = useHasKey()
  const [busy, setBusy] = useState(false)
  return (
    <div className="card flex gap-3 p-3">
      {url ? <img src={url} alt="" className="h-16 w-16 shrink-0 rounded-2xl object-cover" /> : <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-pink-soft text-2xl">🍽️</div>}
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-bold text-ink-soft">
          {slot(m.time)} · {m.time}
        </p>
        <p className="font-extrabold leading-snug">{m.items}</p>
        {m.kcal ? (
          <p className="mt-0.5 text-[13px] text-ink-soft">
            <span className="chip !py-0.5 text-[12px]">~{m.kcal} kcal</span> {m.kcalNote && m.kcalNote !== 'Bông ước lượng' ? m.kcalNote : ''}
          </p>
        ) : busy ? (
          <p className="mt-0.5 text-[13px] text-ink-soft">Bông đang đoán calo…</p>
        ) : null}
      </div>
      <div className="flex flex-col items-end gap-1">
        <button className="text-[13px] text-ink-soft" onClick={onDelete} aria-label="Xoá">
          ✕
        </button>
        {has && (
          <button
            className="text-[12px] font-bold text-ink-soft disabled:opacity-40"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              const ok = await estimateMeal(m.id!).catch(() => false)
              setBusy(false)
              if (!ok) toast('Em chưa đoán được, lát thử lại nha 🥺')
            }}
          >
            {busy ? '…' : m.kcal ? '🔄 calo' : '✨ calo'}
          </button>
        )}
      </div>
    </div>
  )
}

function AddMealSheet({ open, date, onClose }: { open: boolean; date: string; onClose: () => void }) {
  const has = useHasKey()
  const v = useVoice()
  const [time, setTime] = useState(hmNow())
  const [items, setItems] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [guess, setGuess] = useState(true)
  const [saving, setSaving] = useState(false)
  const preview = useObjectUrl(file)
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (open) {
      setTime(hmNow())
      setItems('')
      setFile(null)
      setSaving(false)
    }
  }, [open])

  async function save() {
    if (!items.trim() && !file) return toast(`Ghi tên món hoặc chụp ảnh giúp em nha`)
    setSaving(true)
    try {
      const photoBlob = file ? await resizeTo(await loadImage(file), 900, 0.8) : undefined
      const id = (await db.meals.add({ date, time, items: items.trim(), photoBlob, createdAt: Date.now() })) as number
      onClose()
      if (has && guess) {
        toast('Lưu rồi, em đang đoán calo nè 🍽️')
        const ok = await estimateMeal(id).catch(() => false)
        if (!ok) {
          if (!items.trim()) await db.meals.update(id, { items: 'Bữa ăn' })
          toast('Em chưa đoán được calo, lát bấm ✨ calo thử lại nha')
        }
      } else {
        if (!items.trim()) await db.meals.update(id, { items: 'Bữa ăn' })
        toast(`Ghi lại rồi nha ${v.p} 🍽️`)
      }
    } catch {
      toast('Em hông đọc được ảnh này, thử tấm khác nha 🥺')
      setSaving(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Ghi bữa ăn 🍽️">
      <div className="grid gap-3">
        <label className="grid gap-1">
          <span className="text-sm font-bold text-ink-soft">Giờ ăn</span>
          <input type="time" className="field" value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
        <label className="grid gap-1">
          <span className="text-sm font-bold text-ink-soft">Ăn / uống gì</span>
          <textarea className="field min-h-20" placeholder="vd: cơm tấm sườn, trà đá, 1 chai kombucha…" value={items} onChange={(e) => setItems(e.target.value)} maxLength={200} />
        </label>
        {preview ? (
          <div className="relative overflow-hidden rounded-3xl">
            <img src={preview} alt="" className="max-h-56 w-full object-cover" />
            <button className="absolute top-2 right-2 grid h-8 w-8 place-items-center rounded-full bg-black/40 text-white" onClick={() => setFile(null)} aria-label="Bỏ ảnh">
              ✕
            </button>
          </div>
        ) : (
          <button type="button" className="bounce flex items-center gap-3 rounded-3xl bg-pink-soft px-5 py-3 text-left font-extrabold" onClick={() => ref.current?.click()}>
            <span className="text-2xl">📷</span> Thêm ảnh món ăn (không bắt buộc)
          </button>
        )}
        <input
          ref={ref}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) setFile(f)
            e.target.value = ''
          }}
        />
        {has && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-5 w-5 accent-[var(--pink)]" checked={guess} onChange={(e) => setGuess(e.target.checked)} />
            Bông đoán món + calo (gửi tên món{file ? ' và ảnh' : ''} cho AI)
          </label>
        )}
        <button className="btn btn-primary" onClick={save} disabled={saving}>
          {saving ? 'Đang lưu…' : 'Lưu'}
        </button>
      </div>
    </Sheet>
  )
}
