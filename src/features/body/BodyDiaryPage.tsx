import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type BodyEntry } from '../../db/db'
import { makePhotoBlobs, useObjectUrl } from '../../lib/image'
import { prettyDate, todayKey } from '../../lib/date'
import { BongSays, Confirm, Empty, Sheet, SubPage, toast } from '../../components/ui'
import { useVoice } from '../../lib/useVoice'

/**
 * Body diary — ghi lại cảm nhận cơ thể & outfit.
 * Cố ý KHÔNG có mục tiêu giảm cân, biểu đồ cân nặng hay lời khen/chê theo số.
 * Số đo/cân nặng mặc định ẩn, bấm mới hiện.
 */
const MEASURES = ['Vòng 1', 'Eo', 'Vòng 3', 'Đùi', 'Bắp tay']

export default function BodyDiaryPage() {
  const entries = useLiveQuery(async () => (await db.bodyEntries.toArray()).sort((a, b) => b.date.localeCompare(a.date) || (b.id ?? 0) - (a.id ?? 0)), [])
  const [edit, setEdit] = useState<BodyEntry | 'new' | null>(null)
  const [showNums, setShowNums] = useState(false)
  const v = useVoice()
  return (
    <SubPage title="Body diary 👗">
      <BongSays pose="flower" size={72}>
        Nơi này để {v.p} kể cơ thể mình hôm nay thấy sao, mặc gì xinh. Không chấm điểm, không so đo gì hết nha ♡
      </BongSays>
      <button className="btn btn-primary mt-4 w-full" onClick={() => setEdit('new')}>
        + Ghi hôm nay
      </button>
      {entries && entries.some((e) => e.weight || (e.measurements && Object.keys(e.measurements).length)) && (
        <button className="btn btn-ghost mt-1 w-full text-sm" onClick={() => setShowNums((s) => !s)}>
          {showNums ? '🙈 Ẩn số đo' : '👀 Hiện số đo'}
        </button>
      )}
      <div className="mt-3 grid gap-3">
        {entries?.length === 0 && <Empty pose="hello" title="Chưa có trang nào" sub="Một tấm outfit hay một dòng “hôm nay thấy nhẹ người” là đủ rồi." />}
        {entries?.map((e) => (
          <EntryCard key={e.id} e={e} showNums={showNums} onClick={() => setEdit(e)} />
        ))}
      </div>
      <EntrySheet entry={edit} onClose={() => setEdit(null)} />
    </SubPage>
  )
}

function EntryCard({ e, showNums, onClick }: { e: BodyEntry; showNums: boolean; onClick: () => void }) {
  const url = useObjectUrl(e.photoBlob)
  const nums = [e.weight ? `Cân nặng ${e.weight}kg` : null, ...Object.entries(e.measurements ?? {}).map(([k, v]) => `${k} ${v}cm`)].filter(Boolean)
  return (
    <button className="card bounce flex gap-3 overflow-hidden p-3 text-left" onClick={onClick}>
      {url && <img src={url} alt="" className="h-24 w-20 shrink-0 rounded-2xl object-cover" />}
      <span className="min-w-0 flex-1 py-1">
        <span className="block text-sm font-extrabold text-ink-soft">{e.date === todayKey() ? 'Hôm nay' : prettyDate(e.date)}</span>
        {e.feeling && <span className="mt-0.5 line-clamp-3 block text-[15px]">{e.feeling}</span>}
        {showNums && nums.length > 0 && <span className="mt-1 block text-xs text-ink-soft">{nums.join(' · ')}</span>}
      </span>
    </button>
  )
}

function EntrySheet({ entry, onClose }: { entry: BodyEntry | 'new' | null; onClose: () => void }) {
  const e = entry && entry !== 'new' ? entry : null
  const [date, setDate] = useState(todayKey())
  const [photo, setPhoto] = useState<Blob | undefined>()
  const [feeling, setFeeling] = useState('')
  const [nums, setNums] = useState(false)
  const [weight, setWeight] = useState('')
  const [meas, setMeas] = useState<Record<string, string>>({})
  const [del, setDel] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const url = useObjectUrl(photo)

  useEffect(() => {
    if (!entry) return
    setDate(e?.date ?? todayKey())
    setPhoto(e?.photoBlob)
    setFeeling(e?.feeling ?? '')
    setNums(false)
    setWeight(e?.weight ? String(e.weight) : '')
    setMeas(Object.fromEntries(Object.entries(e?.measurements ?? {}).map(([k, v]) => [k, String(v)])))
  }, [entry]) // eslint-disable-line react-hooks/exhaustive-deps

  const num = (s: string) => {
    const n = parseFloat(s.replace(',', '.'))
    return Number.isFinite(n) && n > 0 ? n : undefined
  }

  return (
    <>
      <Sheet open={!!entry} onClose={onClose} title={e ? 'Sửa trang này' : 'Body diary hôm nay'}>
        <form
          className="grid gap-3"
          onSubmit={async (ev) => {
            ev.preventDefault()
            const measurements = Object.fromEntries(
              Object.entries(meas)
                .map(([k, v]) => [k, num(v)] as const)
                .filter(([, v]) => v !== undefined),
            ) as Record<string, number>
            const data: Omit<BodyEntry, 'id'> = {
              date,
              photoBlob: photo,
              feeling: feeling.trim() || undefined,
              weight: num(weight),
              measurements: Object.keys(measurements).length ? measurements : undefined,
            }
            if (!data.photoBlob && !data.feeling && !data.weight && !data.measurements) return toast('Ghi một chút gì đó nha')
            if (e) await db.bodyEntries.update(e.id!, data)
            else await db.bodyEntries.add(data)
            toast('Em cất lại rồi nè ♡')
            onClose()
          }}
        >
          <input type="date" className="field" value={date} max={todayKey()} onChange={(ev) => ev.target.value && setDate(ev.target.value)} />
          <button type="button" className="relative flex min-h-32 items-center justify-center overflow-hidden rounded-3xl bg-pink-soft" onClick={() => fileRef.current?.click()}>
            {url ? <img src={url} alt="" className="max-h-72 w-full object-cover" /> : <span className="font-extrabold">📷 Thêm ảnh outfit</span>}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onClick={(ev) => ev.stopPropagation()}
              onChange={async (ev) => {
                const f = ev.target.files?.[0]
                ev.target.value = ''
                if (!f) return
                try {
                  setPhoto((await makePhotoBlobs(f)).blob)
                } catch {
                  toast('Em hông đọc được ảnh này 🥺')
                }
              }}
            />
          </button>
          {photo && (
            <button type="button" className="btn btn-ghost !py-1 text-sm" onClick={() => setPhoto(undefined)}>
              Bỏ ảnh
            </button>
          )}
          <textarea className="field min-h-24" placeholder="Hôm nay cơ thể thấy sao? Nhẹ nhõm, mỏi vai, thích bộ đồ này vì…" value={feeling} onChange={(ev) => setFeeling(ev.target.value)} />
          {!nums ? (
            <button type="button" className="btn btn-ghost !py-1 text-sm" onClick={() => setNums(true)}>
              + Số đo / cân nặng (tuỳ chọn)
            </button>
          ) : (
            <div className="rounded-2xl bg-lilac-soft p-3">
              <p className="mb-2 text-xs text-ink-soft">Chỉ để {`mình`} tự ghi nhớ, em không vẽ biểu đồ hay nhận xét gì đâu.</p>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs font-bold text-ink-soft">
                  Cân nặng (kg)
                  <input className="field mt-1 !py-2" inputMode="decimal" value={weight} onChange={(ev) => setWeight(ev.target.value)} />
                </label>
                {MEASURES.map((m) => (
                  <label key={m} className="text-xs font-bold text-ink-soft">
                    {m} (cm)
                    <input className="field mt-1 !py-2" inputMode="decimal" value={meas[m] ?? ''} onChange={(ev) => setMeas((s) => ({ ...s, [m]: ev.target.value }))} />
                  </label>
                ))}
              </div>
            </div>
          )}
          <button className="btn btn-primary">Lưu</button>
          {e && (
            <button type="button" className="btn btn-ghost" onClick={() => setDel(true)}>
              Xoá trang này
            </button>
          )}
        </form>
      </Sheet>
      <Confirm
        open={del}
        title="Xoá trang này nha?"
        okText="Xoá"
        danger
        onCancel={() => setDel(false)}
        onOk={async () => {
          setDel(false)
          await db.bodyEntries.delete(e!.id!)
          onClose()
        }}
      />
    </>
  )
}
