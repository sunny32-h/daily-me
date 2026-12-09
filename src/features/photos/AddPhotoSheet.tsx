import { useEffect, useRef, useState } from 'react'
import { Sheet, toast } from '../../components/ui'
import { MoodPicker } from '../today/CheckInSheets'
import { db } from '../../db/db'
import { loadSettings } from '../../db/settings'
import { scanPhoto } from '../ask/ask'
import { getPosition, makePhotoBlobs, useObjectUrl } from '../../lib/image'
import { todayKey } from '../../lib/date'
import { useVoice } from '../../lib/useVoice'

export const PHOTO_TAGS = ['Bạn bè', 'Gia đình', 'Đồ ăn', 'Đi chơi', 'Học tập', 'Tự sướng', 'Thú cưng', 'Bầu trời']

/** Chụp / chọn ảnh → viết caption đè lên ảnh, gắn mood, tag, địa điểm → lưu. */
export default function AddPhotoSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [caption, setCaption] = useState('')
  const [mood, setMood] = useState<number>()
  const [tags, setTags] = useState<string[]>([])
  const [custom, setCustom] = useState('')
  const [date, setDate] = useState(todayKey())
  const [useLoc, setUseLoc] = useState(false)
  const [placeName, setPlaceName] = useState('')
  const [saving, setSaving] = useState(false)
  const preview = useObjectUrl(file)
  const v = useVoice()

  useEffect(() => {
    if (open) {
      setFile(null)
      setCaption('')
      setMood(undefined)
      setTags([])
      setCustom('')
      setDate(todayKey())
      setUseLoc(false)
      setPlaceName('')
      setSaving(false)
    }
  }, [open])

  const toggle = (t: string) => setTags((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]))

  async function save() {
    if (!file) return
    setSaving(true)
    try {
      const [blobs, pos] = await Promise.all([makePhotoBlobs(file), useLoc ? getPosition() : Promise.resolve(null)])
      if (useLoc && !pos) toast(`Em hông lấy được vị trí, lưu ảnh không kèm chỗ nha`)
      const id = await db.photos.add({
        date,
        ...blobs,
        caption: caption.trim() || undefined,
        mood,
        tags: tags.length ? tags : undefined,
        lat: pos?.lat,
        lng: pos?.lng,
        placeName: placeName.trim() || undefined,
        createdAt: Date.now(),
      })
      toast(`Cất vào kỷ niệm rồi nè 📸✨`)
      // Bông xem ảnh: nhớ thói quen, nơi đã tới, bữa ăn… (cần bật "Ảnh" trong Cài đặt → Bông AI được xem gì)
      const st = await loadSettings()
      if (st.aiShare.photos) void scanPhoto(id as number)
      else if (!localStorage.getItem('dm-photo-scan-hint')) {
        localStorage.setItem('dm-photo-scan-hint', '1')
        setTimeout(() => toast('Muốn em xem ảnh để tự nhớ thì bật "Ảnh" trong Cài đặt → Bông AI nha 📸'), 2800)
      }
      onClose()
    } catch {
      toast(`Em hông đọc được ảnh này, ${v.p} thử tấm khác nha 🥺`)
      setSaving(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={file ? 'Kỷ niệm mới ✨' : 'Thêm ảnh 📸'}>
      {!file ? (
        <div className="grid gap-3">
          <PickButton icon="📷" label="Chụp bằng camera sau" capture="environment" onPick={setFile} />
          <PickButton icon="🤳" label="Chụp bằng camera trước" capture="user" onPick={setFile} />
          <PickButton icon="🖼️" label="Chọn từ thư viện ảnh" onPick={setFile} />
          <p className="text-center text-sm text-ink-soft">Mỗi ngày bao nhiêu tấm cũng được nha ♡</p>
        </div>
      ) : (
        <div className="grid gap-4">
          <div className="relative overflow-hidden rounded-3xl bg-lilac-soft">
            {preview && <img src={preview} alt="" className="max-h-[50dvh] w-full object-cover" />}
            <div className="absolute inset-x-3 bottom-3">
              <input
                className="w-full rounded-2xl bg-black/35 px-4 py-2.5 text-center font-hand text-2xl text-white placeholder:text-white/80 backdrop-blur-sm outline-none"
                placeholder="Viết gì đó lên ảnh…"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                maxLength={80}
              />
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-bold text-ink-soft">Lúc này {v.p} thấy sao?</p>
            <MoodPicker value={mood} onChange={(m) => setMood(m === mood ? undefined : m)} />
          </div>
          <div>
            <p className="mb-2 text-sm font-bold text-ink-soft">Tag</p>
            <div className="flex flex-wrap gap-2">
              {[...PHOTO_TAGS, ...tags.filter((t) => !PHOTO_TAGS.includes(t))].map((t) => (
                <button key={t} type="button" className="chip" aria-pressed={tags.includes(t)} onClick={() => toggle(t)}>
                  {t}
                </button>
              ))}
              <form
                className="flex"
                onSubmit={(e) => {
                  e.preventDefault()
                  const t = custom.trim()
                  if (t && !tags.includes(t)) setTags((s) => [...s, t])
                  setCustom('')
                }}
              >
                <input
                  className="chip w-28 !font-semibold"
                  placeholder="+ tag mới"
                  value={custom}
                  onChange={(e) => setCustom(e.target.value)}
                  maxLength={20}
                />
              </form>
            </div>
          </div>
          <div className="grid gap-2">
            <input
              className="field"
              placeholder="📍 Ở đâu nè? (quán, công viên…)"
              value={placeName}
              onChange={(e) => setPlaceName(e.target.value)}
              maxLength={60}
            />
            <label className="flex items-center gap-3 rounded-2xl bg-lilac-soft px-4 py-3 text-[15px] font-semibold">
              <input type="checkbox" className="h-5 w-5 accent-[var(--pink)]" checked={useLoc} onChange={(e) => setUseLoc(e.target.checked)} />
              Lưu vị trí hiện tại để ghim lên bản đồ ký ức
            </label>
          </div>
          <label className="text-sm font-bold text-ink-soft">
            Ngày
            <input type="date" className="field mt-1" value={date} max={todayKey()} onChange={(e) => e.target.value && setDate(e.target.value)} />
          </label>
          <div className="flex gap-3">
            <button className="btn btn-soft flex-1" onClick={() => setFile(null)} disabled={saving}>
              Đổi ảnh
            </button>
            <button className="btn btn-primary flex-1" onClick={save} disabled={saving}>
              {saving ? 'Đang cất…' : 'Lưu kỷ niệm'}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  )
}

function PickButton({
  icon,
  label,
  capture,
  onPick,
}: {
  icon: string
  label: string
  capture?: 'user' | 'environment'
  onPick: (f: File) => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <button type="button" className="bounce flex items-center gap-3 rounded-3xl bg-pink-soft px-5 py-4 text-left font-extrabold" onClick={() => ref.current?.click()}>
      <span className="text-3xl">{icon}</span>
      {label}
      <input
        ref={ref}
        type="file"
        accept="image/*"
        capture={capture}
        className="hidden"
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onPick(f)
          e.target.value = ''
        }}
      />
    </button>
  )
}
