import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { db, type Photo } from '../../db/db'
import { Confirm, MoodFace, Sheet, toast } from '../../components/ui'
import { useObjectUrl } from '../../lib/image'
import { prettyDate } from '../../lib/date'

/**
 * Xem ảnh toàn màn hình kiểu story: chạm nửa phải → tấm tiếp, nửa trái → tấm trước.
 * Vuốt xuống hoặc bấm ✕ để đóng.
 */
export default function PhotoViewer({
  photos,
  start,
  onClose,
}: {
  photos: Photo[]
  start: number
  onClose: () => void
}) {
  const [i, setI] = useState(start)
  const [menu, setMenu] = useState(false)
  const [editing, setEditing] = useState(false)
  const [confirmDel, setConfirmDel] = useState(false)
  const [caption, setCaption] = useState('')
  const [touchY, setTouchY] = useState<number | null>(null)
  const p = photos[Math.min(i, photos.length - 1)]
  const url = useObjectUrl(p?.blob)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setI((x) => Math.min(x + 1, photos.length - 1))
      if (e.key === 'ArrowLeft') setI((x) => Math.max(x - 1, 0))
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose, photos.length])

  useEffect(() => {
    if (photos.length === 0) onClose()
  }, [photos.length, onClose])

  if (!p) return null

  const tap = (e: React.MouseEvent) => {
    const x = e.clientX / window.innerWidth
    if (x > 0.35) {
      if (i < photos.length - 1) setI(i + 1)
      else onClose()
    } else if (i > 0) setI(i - 1)
  }

  return createPortal(
    <div
      className="fade-in fixed inset-0 z-50 flex flex-col bg-[#1d1726] text-white select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Xem ảnh"
      onTouchStart={(e) => setTouchY(e.touches[0].clientY)}
      onTouchEnd={(e) => {
        if (touchY !== null && e.changedTouches[0].clientY - touchY > 110) onClose()
        setTouchY(null)
      }}
    >
      {/* thanh tiến độ */}
      <div className="flex gap-1 px-3 pt-[max(10px,env(safe-area-inset-top))]">
        {photos.map((_, k) => (
          <span key={k} className={`h-1 flex-1 rounded-full ${k <= i ? 'bg-white' : 'bg-white/30'}`} />
        ))}
      </div>
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-extrabold">{prettyDate(p.date)}</p>
          {p.placeName && <p className="truncate text-sm text-white/75">📍 {p.placeName}</p>}
        </div>
        {p.mood && <MoodFace mood={p.mood} size={30} />}
        <button className="rounded-full bg-white/15 px-3 py-1.5 text-lg" aria-label="Tuỳ chọn" onClick={() => setMenu(true)}>
          ⋯
        </button>
        <button className="rounded-full bg-white/15 px-3 py-1.5 text-lg" aria-label="Đóng" onClick={onClose}>
          ✕
        </button>
      </div>
      <button className="relative flex min-h-0 flex-1 items-center justify-center" onClick={tap} aria-label="Chạm để qua tấm khác">
        {url && <img src={url} alt={p.caption ?? ''} className="max-h-full max-w-full object-contain" />}
        {p.caption && (
          <span className="absolute inset-x-4 bottom-6 rounded-2xl bg-black/35 px-4 py-2 text-center font-hand text-[26px] leading-tight backdrop-blur-sm">
            {p.caption}
          </span>
        )}
      </button>
      {p.tags?.length ? (
        <div className="flex flex-wrap justify-center gap-2 px-4 pt-2 pb-[max(14px,env(safe-area-inset-bottom))]">
          {p.tags.map((t) => (
            <span key={t} className="rounded-full bg-white/15 px-3 py-1 text-sm font-bold">
              #{t}
            </span>
          ))}
        </div>
      ) : (
        <div className="pb-[max(14px,env(safe-area-inset-bottom))]" />
      )}

      <Sheet open={menu} onClose={() => setMenu(false)} title="Ảnh này">
        <div className="grid gap-3 text-ink">
          <button
            className="btn btn-soft"
            onClick={() => {
              setCaption(p.caption ?? '')
              setMenu(false)
              setEditing(true)
            }}
          >
            ✏️ Sửa caption
          </button>
          <button
            className="btn btn-ghost"
            onClick={() => {
              setMenu(false)
              setConfirmDel(true)
            }}
          >
            Xoá ảnh này
          </button>
        </div>
      </Sheet>
      <Sheet open={editing} onClose={() => setEditing(false)} title="Sửa caption">
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            await db.photos.update(p.id!, { caption: caption.trim() || undefined })
            setEditing(false)
            toast('Sửa rồi nè ✨')
          }}
        >
          <input className="field font-hand text-2xl" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={80} autoFocus />
          <button className="btn btn-primary">Lưu</button>
        </form>
      </Sheet>
      <Confirm
        open={confirmDel}
        title="Xoá ảnh này nha?"
        message="Xoá rồi là không lấy lại được đâu (trừ khi có trong file backup)."
        okText="Xoá"
        danger
        onCancel={() => setConfirmDel(false)}
        onOk={async () => {
          setConfirmDel(false)
          await db.photos.delete(p.id!)
          setI((x) => Math.max(0, Math.min(x, photos.length - 2)))
          toast('Em xoá rồi nha')
        }}
      />
    </div>,
    document.body,
  )
}
