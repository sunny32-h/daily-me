import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Media } from '../../db/db'
import { makePhotoBlobs, useObjectUrl } from '../../lib/image'
import { todayKey } from '../../lib/date'
import { Confirm, Empty, Segmented, Sheet, SubPage, toast } from '../../components/ui'
import { useVoice } from '../../lib/useVoice'

type T = Media['type'] | 'all'
const TYPES: [Media['type'], string, string][] = [
  ['book', 'Sách', '📖'],
  ['movie', 'Phim', '🎬'],
  ['series', 'Series', '📺'],
]
const STATUS: [Media['status'], string][] = [
  ['want', 'Muốn xem'],
  ['doing', 'Đang xem'],
  ['done', 'Đã xem'],
]
const icon = (t: Media['type']) => TYPES.find((x) => x[0] === t)![2]

export function Stars({ value, onChange, size = 'text-2xl' }: { value?: number; onChange?: (n: number) => void; size?: string }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${value ?? 0} sao`}>
      {[1, 2, 3, 4, 5].map((n) =>
        onChange ? (
          <button key={n} type="button" className={`${size} leading-none`} aria-label={`${n} sao`} onClick={() => onChange(n === value ? 0 : n)}>
            {n <= (value ?? 0) ? '⭐' : '☆'}
          </button>
        ) : (
          <span key={n} className={`${size} leading-none ${n <= (value ?? 0) ? '' : 'opacity-30'}`}>
            {n <= (value ?? 0) ? '⭐' : '☆'}
          </span>
        ),
      )}
    </span>
  )
}

export default function MediaPage() {
  const [status, setStatus] = useState<Media['status']>('doing')
  const [type, setType] = useState<T>('all')
  const [edit, setEdit] = useState<Media | 'new' | null>(null)
  const all = useLiveQuery(() => db.media.toArray(), [])
  const v = useVoice()
  const list = (all ?? [])
    .filter((m) => m.status === status && (type === 'all' || m.type === type))
    .sort((a, b) => (b.doneAt ?? '').localeCompare(a.doneAt ?? '') || b.createdAt - a.createdAt)
  const year = new Date().getFullYear()
  const doneYear = (all ?? []).filter((m) => m.status === 'done' && m.doneAt?.startsWith(String(year)))
  return (
    <SubPage title="Sách / Phim 📚">
      {doneYear.length > 0 && (
        <p className="mb-3 rounded-2xl bg-lilac-soft px-4 py-2 text-center text-sm font-bold">
          Năm nay {v.p} đã xong {doneYear.filter((m) => m.type === 'book').length} cuốn sách · {doneYear.filter((m) => m.type !== 'book').length} phim/series ✨
        </p>
      )}
      <Segmented value={status} onChange={setStatus} options={STATUS} />
      <div className="mt-3 flex gap-2">
        <button className="chip" aria-pressed={type === 'all'} onClick={() => setType('all')}>
          Tất cả
        </button>
        {TYPES.map(([t, l, i]) => (
          <button key={t} className="chip" aria-pressed={type === t} onClick={() => setType(t)}>
            {i} {l}
          </button>
        ))}
      </div>
      <button className="btn btn-primary mt-4 w-full" onClick={() => setEdit('new')}>
        + Thêm
      </button>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {list.map((m) => (
          <MediaCard key={m.id} m={m} onClick={() => setEdit(m)} />
        ))}
      </div>
      {list.length === 0 && (
        <div className="mt-3">
          <Empty pose="reading" title="Chưa có gì ở đây hết" sub={status === 'want' ? 'Cuốn nào, phim nào đang muốn xem thì ghi lại kẻo quên nha' : undefined} />
        </div>
      )}
      <MediaSheet item={edit} defaultStatus={status} defaultType={type === 'all' ? 'book' : type} onClose={() => setEdit(null)} />
    </SubPage>
  )
}

function MediaCard({ m, onClick }: { m: Media; onClick: () => void }) {
  const url = useObjectUrl(m.coverBlob)
  return (
    <button className="card bounce overflow-hidden text-left" onClick={onClick}>
      <span className="flex aspect-[3/4] items-center justify-center bg-gradient-to-br from-pink-soft to-lilac-soft text-5xl">
        {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : icon(m.type)}
      </span>
      <span className="block p-3">
        <span className="line-clamp-2 block leading-tight font-extrabold">{m.title}</span>
        {m.rating ? <Stars value={m.rating} size="text-xs" /> : null}
      </span>
    </button>
  )
}

function MediaSheet({
  item,
  defaultStatus,
  defaultType,
  onClose,
}: {
  item: Media | 'new' | null
  defaultStatus: Media['status']
  defaultType: Media['type']
  onClose: () => void
}) {
  const m = item && item !== 'new' ? item : null
  const [title, setTitle] = useState('')
  const [type, setType] = useState<Media['type']>('book')
  const [status, setStatus] = useState<Media['status']>('want')
  const [rating, setRating] = useState(0)
  const [review, setReview] = useState('')
  const [cover, setCover] = useState<Blob | undefined>()
  const [del, setDel] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const url = useObjectUrl(cover)
  const v = useVoice()
  useEffect(() => {
    if (!item) return
    setTitle(m?.title ?? '')
    setType(m?.type ?? defaultType)
    setStatus(m?.status ?? defaultStatus)
    setRating(m?.rating ?? 0)
    setReview(m?.review ?? '')
    setCover(m?.coverBlob)
  }, [item]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Sheet open={!!item} onClose={onClose} title={m ? 'Sửa' : 'Thêm sách / phim'}>
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!title.trim()) return
            const doneAt = status === 'done' ? (m?.status === 'done' ? m.doneAt : todayKey()) : undefined
            const data = { title: title.trim(), type, status, rating: rating || undefined, review: review.trim() || undefined, coverBlob: cover, doneAt }
            if (m) await db.media.update(m.id!, data)
            else await db.media.add({ ...data, createdAt: Date.now() })
            if (status === 'done' && m?.status !== 'done') toast(type === 'book' ? `Xong thêm một cuốn! ${v.P} giỏi quá 📖✨` : 'Xem xong rồi nè 🍿')
            onClose()
          }}
        >
          <div className="flex gap-3">
            <button type="button" className="flex h-28 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-pink-soft text-xs font-bold" onClick={() => fileRef.current?.click()}>
              {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : '+ Ảnh bìa'}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onClick={(e) => e.stopPropagation()}
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (f) setCover((await makePhotoBlobs(f)).thumbBlob)
                }}
              />
            </button>
            <div className="grid flex-1 content-start gap-2">
              <input className="field font-bold" placeholder="Tên sách / phim" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} autoFocus={!m} />
              <div className="flex gap-1.5">
                {TYPES.map(([t, l, i]) => (
                  <button key={t} type="button" className="chip flex-1 !px-1 text-sm" aria-pressed={type === t} onClick={() => setType(t)}>
                    {i} {l}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <Segmented value={status} onChange={setStatus} options={STATUS} />
          {status !== 'want' && (
            <>
              <div className="text-center">
                <Stars value={rating} onChange={setRating} size="text-3xl" />
              </div>
              <textarea className="field min-h-20" placeholder="Review ngắn: thích gì, câu nào nhớ nhất…" value={review} onChange={(e) => setReview(e.target.value)} />
            </>
          )}
          <button className="btn btn-primary" disabled={!title.trim()}>
            Lưu
          </button>
          {m && (
            <button type="button" className="btn btn-ghost" onClick={() => setDel(true)}>
              Xoá
            </button>
          )}
        </form>
      </Sheet>
      <Confirm
        open={del}
        title="Xoá mục này nha?"
        okText="Xoá"
        danger
        onCancel={() => setDel(false)}
        onOk={async () => {
          setDel(false)
          await db.media.delete(m!.id!)
          onClose()
        }}
      />
    </>
  )
}
