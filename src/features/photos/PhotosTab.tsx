import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { db, type Photo } from '../../db/db'
import Bong from '../../components/Bong'
import { useObjectUrl } from '../../lib/image'
import { fromKey, lastYearKey, monthTitle, prettyDate, toKey, todayKey, WEEK_OPTS } from '../../lib/date'
import { useVoice } from '../../lib/useVoice'
import AddPhotoSheet from './AddPhotoSheet'
import PhotoViewer from './PhotoViewer'

type View = 'luoi' | 'lich' | 'story'

export default function PhotosTab() {
  const [view, setView] = useState<View>('luoi')
  const [adding, setAdding] = useState(false)
  const [viewer, setViewer] = useState<{ list: Photo[]; start: number } | null>(null)
  const photos = useLiveQuery(async () => (await db.photos.toArray()).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt), [])
  const v = useVoice()

  // Giữ danh sách trong viewer luôn mới (sau khi xoá / sửa caption)
  const live = useMemo(() => {
    if (!viewer || !photos) return null
    const ids = new Set(viewer.list.map((p) => p.id))
    return photos.filter((p) => ids.has(p.id))
  }, [viewer, photos])

  const open = (list: Photo[], start = 0) => setViewer({ list, start })
  const lastYear = photos?.filter((p) => p.date === lastYearKey(todayKey())) ?? []

  return (
    <div className="grid gap-4">
      <button className="btn btn-primary w-full" onClick={() => setAdding(true)}>
        📸 Thêm kỷ niệm hôm nay
      </button>

      {lastYear.length > 0 && (
        <button className="card bounce flex items-center gap-3 p-3 text-left" onClick={() => open(lastYear)}>
          <Thumb p={lastYear[0]} className="h-14 w-14 rounded-2xl" />
          <span className="flex-1">
            <span className="block font-extrabold">🕰️ Ngày này năm trước</span>
            <span className="text-sm text-ink-soft">{lastYear.length} tấm ảnh — xem lại hông {v.p}?</span>
          </span>
        </button>
      )}

      <div className="flex rounded-full bg-card p-1" role="tablist">
        {(
          [
            ['luoi', 'Lưới'],
            ['lich', 'Lịch'],
            ['story', 'Story'],
          ] as [View, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={view === id}
            className={`flex-1 rounded-full py-2 text-sm font-extrabold ${view === id ? 'bg-pink-soft text-ink' : 'text-ink-soft'}`}
            onClick={() => setView(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {photos?.length === 0 ? (
        <div className="card flex flex-col items-center px-6 py-8 text-center">
          <Bong pose="star-cloud" size={96} />
          <p className="mt-3 font-extrabold">Chưa có tấm nào hết</p>
          <p className="mt-1 text-sm text-ink-soft">Ly trà sữa, bầu trời, cái nắng chiều… cái gì làm {v.p} cười thì chụp lại nha ♡</p>
        </div>
      ) : photos ? (
        <>
          {view === 'luoi' && <GridView photos={photos} open={open} />}
          {view === 'lich' && <CalendarView photos={photos} open={open} />}
          {view === 'story' && <StoryView photos={photos} open={open} />}
        </>
      ) : null}

      <AddPhotoSheet open={adding} onClose={() => setAdding(false)} />
      {viewer && live && <PhotoViewer photos={live} start={viewer.start} onClose={() => setViewer(null)} />}
    </div>
  )
}

export function Thumb({ p, className = '' }: { p: Photo; className?: string }) {
  const url = useObjectUrl(p.thumbBlob)
  return (
    <span className={`block overflow-hidden bg-lilac-soft ${className}`}>
      {url && <img src={url} alt={p.caption ?? ''} className="h-full w-full object-cover" loading="lazy" />}
    </span>
  )
}

type Opener = (list: Photo[], start?: number) => void

/** Album tự gom theo tháng. */
function GridView({ photos, open }: { photos: Photo[]; open: Opener }) {
  const months = useMemo(() => {
    const m = new Map<string, Photo[]>()
    for (const p of photos) {
      const k = p.date.slice(0, 7)
      m.set(k, [...(m.get(k) ?? []), p])
    }
    return [...m.entries()]
  }, [photos])
  return (
    <div className="grid gap-5">
      {months.map(([k, list]) => (
        <section key={k}>
          <h3 className="mb-2 px-1 font-extrabold">
            {monthTitle(fromKey(k + '-01'))} <span className="text-sm font-bold text-ink-soft">· {list.length} tấm</span>
          </h3>
          <div className="grid grid-cols-3 gap-1.5">
            {list.map((p, i) => (
              <button key={p.id} className="relative aspect-square" onClick={() => open(list, i)}>
                <Thumb p={p} className="h-full w-full rounded-xl" />
                {p.caption && (
                  <span className="absolute inset-x-1 bottom-1 truncate rounded-md bg-black/30 px-1 font-hand text-sm text-white">
                    {p.caption}
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

/** Lịch: ảnh làm nền ô ngày. */
function CalendarView({ photos, open }: { photos: Photo[]; open: Opener }) {
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const byDay = useMemo(() => {
    const m = new Map<string, Photo[]>()
    for (const p of photos) m.set(p.date, [...(m.get(p.date) ?? []), p])
    for (const l of m.values()) l.sort((a, b) => a.createdAt - b.createdAt)
    return m
  }, [photos])
  const days = eachDayOfInterval({
    start: startOfWeek(month, WEEK_OPTS),
    end: endOfWeek(endOfMonth(month), WEEK_OPTS),
  })
  const today = todayKey()
  return (
    <div className="card p-3">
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
          const list = byDay.get(k)
          const inMonth = isSameMonth(d, month)
          return (
            <button
              key={k}
              disabled={!list}
              onClick={() => list && open(list)}
              className={`relative aspect-square overflow-hidden rounded-xl ${inMonth ? '' : 'opacity-30'} ${list ? '' : 'bg-pink-soft/40'}`}
              aria-label={list ? `${prettyDate(k)}, ${list.length} ảnh` : prettyDate(k)}
            >
              {list && <Thumb p={list[0]} className="absolute inset-0 h-full w-full" />}
              <span
                className={`absolute top-0.5 left-1 text-[11px] font-extrabold ${list ? 'text-white [text-shadow:0_1px_2px_#0008]' : ''} ${k === today ? 'text-pink' : ''}`}
              >
                {format(d, 'd')}
              </span>
              {list && list.length > 1 && (
                <span className="absolute right-0.5 bottom-0.5 rounded-full bg-black/40 px-1 text-[10px] font-bold text-white">{list.length}</span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Story: mỗi ngày 1 vòng tròn, bấm vào xem từ ngày đó trở về trước. */
function StoryView({ photos, open }: { photos: Photo[]; open: Opener }) {
  const days = useMemo(() => {
    const m = new Map<string, Photo[]>()
    for (const p of photos) m.set(p.date, [...(m.get(p.date) ?? []), p])
    return [...m.entries()].map(([date, list]) => ({ date, list: list.sort((a, b) => a.createdAt - b.createdAt) }))
  }, [photos])
  return (
    <div className="grid gap-4">
      <button className="btn btn-soft" onClick={() => open([...photos].reverse().slice(-60))}>
        ▶ Xem lại 60 tấm gần nhất
      </button>
      <div className="grid grid-cols-4 gap-3">
        {days.map(({ date, list }) => (
          <button key={date} className="bounce flex flex-col items-center gap-1" onClick={() => open(list)}>
            <span className="rounded-full bg-gradient-to-tr from-pink to-lilac p-[3px]">
              <Thumb p={list[0]} className="h-16 w-16 rounded-full border-2 border-card-solid" />
            </span>
            <span className="text-xs font-bold">{format(fromKey(date), 'd/M')}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
