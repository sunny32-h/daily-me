import { useEffect, useMemo, useRef, useState } from 'react'
import Bong from '../../components/Bong'
import { useLiveQuery } from 'dexie-react-hooks'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { db, type Photo, type Place } from '../../db/db'
import { getPosition } from '../../lib/image'
import { prettyDate, todayKey } from '../../lib/date'
import { Confirm, Sheet, toast } from '../../components/ui'
import { Thumb } from '../photos/PhotosTab'
import PhotoViewer from '../photos/PhotoViewer'
import { useVoice } from '../../lib/useVoice'

/**
 * Bản đồ ký ức: ảnh có vị trí + ghim tay. Bản đồ nền lấy từ OpenStreetMap nên cần mạng.
 * Marker dùng divIcon (emoji / ảnh nhỏ) để khỏi phụ thuộc file ảnh marker của Leaflet.
 */
export default function MapTab() {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)
  const urls = useRef<string[]>([])
  const [pinMode, setPinMode] = useState(false)
  const pinModeRef = useRef(false)
  const [newPin, setNewPin] = useState<{ lat: number; lng: number } | null>(null)
  const [viewer, setViewer] = useState<Photo | null>(null)
  const [place, setPlace] = useState<Place | null>(null)
  const [online, setOnline] = useState(navigator.onLine)
  const photos = useLiveQuery(async () => (await db.photos.toArray()).filter((p) => p.lat != null && p.lng != null), [])
  const places = useLiveQuery(() => db.places.toArray(), [])
  const fitted = useRef(false)
  const v = useVoice()

  useEffect(() => {
    const on = () => setOnline(navigator.onLine)
    window.addEventListener('online', on)
    window.addEventListener('offline', on)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', on)
    }
  }, [])

  // Tạo bản đồ 1 lần
  useEffect(() => {
    if (!el.current || map.current) return
    const m = L.map(el.current, { zoomControl: false, attributionControl: true }).setView([16.05, 106.5], 5)
    // Bản đồ nền không cần khoá API. Nguồn nào tải lỗi liên tục thì tự chuyển sang nguồn kế tiếp.
    // (Máy chủ chính của OpenStreetMap chặn app web, CARTO giờ đòi khoá → không dùng.)
    const SOURCES: [string, L.TileLayerOptions][] = [
      ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: '© Esri, OpenStreetMap' }],
      ['https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png', { subdomains: 'abc', maxZoom: 19, attribution: '© OpenStreetMap France' }],
      ['https://tile.openstreetmap.de/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }],
    ]
    const useSource = (i: number) => {
      const [url, opt] = SOURCES[i]
      const t = L.tileLayer(url, opt).addTo(m)
      let fails = 0
      t.on('tileload', () => (fails = 0))
      t.on('tileerror', () => {
        if (++fails !== 6 || i + 1 >= SOURCES.length) return
        m.removeLayer(t)
        useSource(i + 1)
      })
    }
    useSource(0)
    L.control.zoom({ position: 'bottomright' }).addTo(m)
    layer.current = L.layerGroup().addTo(m)
    m.on('click', (e: L.LeafletMouseEvent) => {
      if (!pinModeRef.current) return
      pinModeRef.current = false
      setPinMode(false)
      setNewPin({ lat: e.latlng.lat, lng: e.latlng.lng })
    })
    map.current = m
    setTimeout(() => m.invalidateSize(), 50)
    return () => {
      m.remove()
      map.current = null
      urls.current.forEach(URL.revokeObjectURL)
    }
  }, [])

  // Vẽ marker mỗi khi dữ liệu đổi
  useEffect(() => {
    const m = map.current
    const g = layer.current
    if (!m || !g || !photos || !places) return
    g.clearLayers()
    urls.current.forEach(URL.revokeObjectURL)
    urls.current = []
    const pts: L.LatLngExpression[] = []
    for (const p of photos) {
      const u = URL.createObjectURL(p.thumbBlob)
      urls.current.push(u)
      const icon = L.divIcon({
        className: '',
        html: `<div style="width:44px;height:44px;border-radius:14px;border:3px solid #fff;box-shadow:0 2px 8px #0004;background:url(${u}) center/cover"></div>`,
        iconSize: [44, 44],
        iconAnchor: [22, 22],
      })
      L.marker([p.lat!, p.lng!], { icon }).on('click', () => setViewer(p)).addTo(g)
      pts.push([p.lat!, p.lng!])
    }
    for (const pl of places) {
      const icon = L.divIcon({
        className: '',
        html: `<div style="font-size:30px;line-height:30px;filter:drop-shadow(0 2px 3px #0005)">📍</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 28],
      })
      L.marker([pl.lat, pl.lng], { icon }).on('click', () => setPlace(pl)).addTo(g)
      pts.push([pl.lat, pl.lng])
    }
    if (!fitted.current && pts.length) {
      fitted.current = true
      if (pts.length === 1) m.setView(pts[0], 14)
      else m.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 15 })
    }
  }, [photos, places])

  const noLoc = useLiveQuery(async () => (await db.photos.toArray()).filter((p) => p.lat == null).sort((a, b) => b.createdAt - a.createdAt).slice(0, 30), [newPin])
  const count = (photos?.length ?? 0) + (places?.length ?? 0)

  return (
    <div className="grid gap-3">
      {!online && <p className="rounded-2xl bg-warn-soft px-4 py-2 text-sm font-semibold">Bản đồ cần mạng nha {v.p}, có mạng lại là hiện liền 🗺️</p>}
      <div className="relative isolate overflow-hidden rounded-3xl border border-line" style={{ height: '58dvh' }}>
        <div ref={el} className="h-full w-full" />
        <Bong pose="travel" size={64} wear={null} className="pointer-events-none absolute right-1 bottom-1 z-[450] drop-shadow" />
        {pinMode && (
          <div className="pointer-events-none absolute inset-x-3 top-3 z-[500] rounded-2xl bg-card-solid px-4 py-2 text-center text-sm font-bold shadow-soft">
            Chạm vào chỗ muốn ghim trên bản đồ nè 📍
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <button
          className={`btn flex-1 ${pinMode ? 'btn-soft' : 'btn-primary'}`}
          onClick={() => {
            pinModeRef.current = !pinMode
            setPinMode(!pinMode)
          }}
        >
          {pinMode ? 'Thôi, không ghim' : '📍 Ghim tay'}
        </button>
        <button
          className="btn btn-soft"
          onClick={async () => {
            const pos = await getPosition()
            if (!pos) return toast('Em hông lấy được vị trí hiện tại')
            map.current?.setView([pos.lat, pos.lng], 15)
          }}
        >
          🎯 Chỗ mình
        </button>
      </div>
      <p className="text-center text-sm text-ink-soft">
        {count ? `${count} kỷ niệm trên bản đồ` : `Chụp ảnh có tick "lưu vị trí", hoặc ghim tay để bản đồ có kỷ niệm nha`}
      </p>

      <NewPinSheet pin={newPin} noLoc={noLoc ?? []} onClose={() => setNewPin(null)} />
      <PlaceSheet place={place} onClose={() => setPlace(null)} />
      {viewer && <PhotoViewer photos={[viewer]} start={0} onClose={() => setViewer(null)} />}
    </div>
  )
}

function NewPinSheet({ pin, noLoc, onClose }: { pin: { lat: number; lng: number } | null; noLoc: Photo[]; onClose: () => void }) {
  const [mode, setMode] = useState<'place' | 'photo'>('place')
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [date, setDate] = useState(todayKey())
  useEffect(() => {
    if (pin) {
      setMode('place')
      setTitle('')
      setNote('')
      setDate(todayKey())
    }
  }, [pin])
  return (
    <Sheet open={!!pin} onClose={onClose} title="Ghim kỷ niệm 📍">
      <div className="mb-3 flex gap-2">
        <button className="chip flex-1" aria-pressed={mode === 'place'} onClick={() => setMode('place')}>
          Ghi một kỷ niệm
        </button>
        <button className="chip flex-1" aria-pressed={mode === 'photo'} onClick={() => setMode('photo')} disabled={!noLoc.length}>
          Gắn cho ảnh
        </button>
      </div>
      {mode === 'place' ? (
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!pin || !title.trim()) return
            await db.places.add({ ...pin, title: title.trim(), note: note.trim() || undefined, date, createdAt: Date.now() })
            toast('Ghim rồi nè 📍✨')
            onClose()
          }}
        >
          <input className="field font-bold" placeholder="Chỗ này là… (vd: Quán chè đầu hẻm)" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} autoFocus />
          <textarea className="field min-h-20" placeholder="Có chuyện gì đáng nhớ ở đây?" value={note} onChange={(e) => setNote(e.target.value)} />
          <input type="date" className="field" value={date} max={todayKey()} onChange={(e) => e.target.value && setDate(e.target.value)} />
          <button className="btn btn-primary" disabled={!title.trim()}>
            Ghim
          </button>
        </form>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {noLoc.map((p) => (
            <button
              key={p.id}
              className="aspect-square"
              onClick={async () => {
                if (!pin) return
                await db.photos.update(p.id!, { lat: pin.lat, lng: pin.lng })
                toast('Gắn vị trí cho ảnh rồi nè 📍')
                onClose()
              }}
            >
              <Thumb p={p} className="h-full w-full rounded-xl" />
            </button>
          ))}
        </div>
      )}
    </Sheet>
  )
}

function PlaceSheet({ place, onClose }: { place: Place | null; onClose: () => void }) {
  const [del, setDel] = useState(false)
  const date = useMemo(() => (place ? prettyDate(place.date) : ''), [place])
  return (
    <>
      <Sheet open={!!place} onClose={onClose} title={place?.title}>
        {place && (
          <div className="grid gap-3">
            <p className="text-center text-sm font-bold text-ink-soft">{date}</p>
            {place.note && <p className="rounded-2xl bg-lilac-soft px-4 py-3 text-[15px]">{place.note}</p>}
            <button className="btn btn-primary" onClick={onClose}>
              Đóng
            </button>
            <button className="btn btn-ghost" onClick={() => setDel(true)}>
              Bỏ ghim này
            </button>
          </div>
        )}
      </Sheet>
      <Confirm
        open={del}
        title="Bỏ ghim này nha?"
        okText="Bỏ"
        danger
        onCancel={() => setDel(false)}
        onOk={async () => {
          setDel(false)
          await db.places.delete(place!.id!)
          onClose()
        }}
      />
    </>
  )
}
