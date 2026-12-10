/** Nút nhạc nền 🎵 + bảng chọn bài, âm lượng. Đặt được ở bất kỳ đâu. */
import { useBongMood } from '../lib/bongMood'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { TRACKS, initMusic, music, resolvedTrack, useMusic } from '../lib/music'
import { useCurrentHoliday } from '../features/holiday/holidays'
import { Sheet } from './ui'

export default function MusicButton({ className = '' }: { className?: string }) {
  const m = useMusic()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        className={`bounce relative grid h-9 w-9 place-items-center rounded-full bg-card text-base shadow-sm ${className}`}
        aria-label="Nhạc nền"
        onClick={() => setOpen(true)}
      >
        <span className={m.on ? 'music-bop' : 'opacity-50 grayscale'}>🎵</span>
        {!m.on && <span className="absolute h-[2px] w-5 rotate-45 rounded bg-ink-soft" />}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Nhạc nền 🎵">
        <MusicPanel />
      </Sheet>
    </>
  )
}

/** Nội dung chọn nhạc (dùng trong bảng trượt và trong Cài đặt). */
export function MusicPanel() {
  const m = useMusic()
  const now = resolvedTrack()
  return (
    <div>
      <button
        className="card bounce mb-3 flex w-full items-center gap-3 px-4 py-3 text-left"
        onClick={() => music.setOn(!m.on)}
        aria-pressed={m.on}
      >
        <span className="text-2xl">{m.on ? '🔊' : '🔇'}</span>
        <span className="flex-1">
          <span className="block font-extrabold">{m.on ? 'Đang bật nhạc' : 'Nhạc đang tắt'}</span>
          <span className="block text-[13px] font-semibold text-ink-soft">
            {m.on ? `Đang phát: ${TRACKS.find((t) => t.id === now)?.name}` : 'Chạm để bật lại nha'}
          </span>
        </span>
        <span className={`relative h-7 w-12 rounded-full transition-colors ${m.on ? 'bg-pink' : 'bg-line'}`}>
          <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${m.on ? 'left-6' : 'left-1'}`} />
        </span>
      </button>
      <div className="grid grid-cols-2 gap-2">
        {TRACKS.map((t) => {
          const sel = m.track === t.id
          return (
            <button
              key={t.id}
              className={`bounce rounded-2xl border-2 px-3 py-2.5 text-left transition-colors ${sel ? 'border-pink bg-pink-soft' : 'border-line bg-card'}`}
              onClick={() => music.setTrack(t.id)}
            >
              <span className="flex items-center gap-1.5 font-extrabold">
                <span className="text-xl">{t.emoji}</span>
                <span className="text-[14px] leading-tight">{t.name}</span>
                {m.on && (t.id === now || (sel && t.id === 'auto')) && <span className="music-bop ml-auto text-xs">♪</span>}
              </span>
              <span className="mt-0.5 block text-[12px] leading-snug font-semibold text-ink-soft">{t.desc}</span>
            </button>
          )
        })}
      </div>
      <label className="mt-4 flex items-center gap-3 px-1">
        <span className="text-lg">🔈</span>
        <input
          type="range"
          min={0.05}
          max={1}
          step={0.05}
          value={m.vol}
          onChange={(e) => music.setVol(Number(e.target.value))}
          className="flex-1 accent-[var(--pink)]"
          aria-label="Âm lượng nhạc"
        />
        <span className="text-lg">🔊</span>
      </label>
      <p className="mt-3 text-center text-[12px] font-semibold text-ink-soft">
        Nhạc do Bông tự chơi bằng đàn trong máy, không cần mạng. Tắt màn hình hay qua app khác là nhạc tự dừng.
      </p>
    </div>
  )
}

/** Đặt 1 lần trong Router: khởi động nhạc, đổi nhạc theo dịp lễ và khi vào game. */
export function MusicSync() {
  const { h } = useCurrentHoliday()
  const path = useLocation().pathname
  useEffect(() => initMusic(), [])
  useEffect(() => music.setHoliday(h?.id ?? null), [h])
  useEffect(() => music.setScene(path.startsWith('/tro-choi/') ? 'game' : path.startsWith('/hoc-cung-bong') ? 'study' : 'app'), [path])
  const mood = useBongMood().mood
  useEffect(() => music.setMood(mood), [mood])
  return null
}
