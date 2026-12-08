import { useEffect, useState } from 'react'
import { Sheet, MoodFace, toast } from '../../components/ui'
import { MOODS, ENERGY_LABELS } from '../../lib/mood'
import { updateDay } from '../../db/days'
import { db } from '../../db/db'
import { setSetting, useSettings } from '../../db/settings'
import { fmtDuration, sleepMinutes, todayKey } from '../../lib/date'
import { useNavigate } from 'react-router-dom'
import { useVoice } from '../../lib/useVoice'

/* ---------- Mood ---------- */
export function MoodPicker({ value, onChange }: { value?: number; onChange: (v: number) => void }) {
  return (
    <div className="flex justify-between gap-1">
      {MOODS.map((m) => (
        <button
          key={m.value}
          aria-pressed={value === m.value}
          onClick={() => onChange(m.value)}
          className={`bounce flex flex-1 flex-col items-center gap-1 rounded-2xl py-2 transition-all ${
            value === m.value ? 'scale-105 bg-pink-soft' : value ? 'opacity-55' : ''
          }`}
        >
          <MoodFace mood={m.value} size={46} />
          <span className="text-[12px] font-bold">{m.label}</span>
        </button>
      ))}
    </div>
  )
}

export function MoodTagPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const settings = useSettings()
  const [adding, setAdding] = useState('')
  const tags = settings?.moodTags ?? []
  const toggle = (t: string) => onChange(value.includes(t) ? value.filter((x) => x !== t) : [...value, t])
  return (
    <div className="flex flex-wrap gap-2">
      {tags.map((t) => (
        <button key={t} className="chip bounce" aria-pressed={value.includes(t)} onClick={() => toggle(t)}>
          {t}
        </button>
      ))}
      <form
        className="flex"
        onSubmit={async (e) => {
          e.preventDefault()
          const t = adding.trim()
          if (!t) return
          if (!tags.includes(t)) await setSetting('moodTags', [...tags, t])
          if (!value.includes(t)) onChange([...value, t])
          setAdding('')
        }}
      >
        <input
          className="chip w-28 !font-semibold outline-none placeholder:text-ink-soft"
          placeholder="+ Tự thêm"
          value={adding}
          onChange={(e) => setAdding(e.target.value)}
          maxLength={20}
        />
      </form>
    </div>
  )
}

export function MoodSheet({ open, onClose, date = todayKey() }: { open: boolean; onClose: () => void; date?: string }) {
  const [mood, setMood] = useState<number>()
  const [tags, setTags] = useState<string[]>([])
  const nav = useNavigate()
  const v = useVoice()

  useEffect(() => {
    if (!open) return
    db.dayLogs.get(date).then((d) => {
      setMood(d?.mood)
      setTags(d?.moodTags ?? [])
    })
  }, [open, date])

  const save = async (thenWrite = false) => {
    if (!mood) return
    await updateDay(date, { mood, moodTags: tags })
    toast(mood >= 4 ? 'Em lưu rồi nè, vui ghê ♡' : `Em lưu rồi nha, em ở đây với ${v.p} 🫂`)
    onClose()
    if (thenWrite) nav(`/nhat-ky/${date}`)
  }

  return (
    <Sheet open={open} onClose={onClose} title={`Hôm nay ${v.p} thấy sao?`}>
      <MoodPicker value={mood} onChange={setMood} />
      <p className="mt-5 mb-2 text-sm font-bold text-ink-soft">Vì chuyện gì nè?</p>
      <MoodTagPicker value={tags} onChange={setTags} />
      <div className="mt-6 flex gap-3">
        <button className="btn btn-soft flex-1" disabled={!mood} onClick={() => save(true)}>
          Viết thêm ✍️
        </button>
        <button className="btn btn-primary flex-1" disabled={!mood} onClick={() => save()}>
          Lưu
        </button>
      </div>
    </Sheet>
  )
}

/* ---------- Năng lượng ---------- */
export function EnergySheet({ open, onClose, date = todayKey() }: { open: boolean; onClose: () => void; date?: string }) {
  const [v, setV] = useState<number>()
  const voice = useVoice()
  useEffect(() => {
    if (open) db.dayLogs.get(date).then((d) => setV(d?.energy))
  }, [open, date])
  return (
    <Sheet open={open} onClose={onClose} title={`Pin của ${voice.p} hôm nay?`}>
      <div className="flex items-end justify-between gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            aria-pressed={v === n}
            onClick={() => setV(n)}
            className={`bounce flex flex-1 flex-col items-center gap-2 rounded-2xl py-3 ${v === n ? 'bg-pink-soft' : ''}`}
          >
            <div className="flex h-14 w-8 flex-col-reverse gap-[3px] rounded-lg border-2 border-lilac p-[3px]">
              {Array.from({ length: n }).map((_, i) => (
                <span key={i} className="h-[7px] rounded-sm" style={{ background: n <= 2 ? '#FFB98A' : '#8FD3B6' }} />
              ))}
            </div>
            <span className="text-center text-[12px] leading-tight font-bold">{ENERGY_LABELS[n]}</span>
          </button>
        ))}
      </div>
      <button
        className="btn btn-primary mt-6 w-full"
        disabled={!v}
        onClick={async () => {
          await updateDay(date, { energy: v })
          toast(v! <= 2 ? `Sạc pin từ từ thôi nha ${voice.p} 🔋` : 'Em ghi lại rồi nè ⚡')
          onClose()
        }}
      >
        Lưu
      </button>
    </Sheet>
  )
}

/* ---------- Ngủ ---------- */
export function SleepSheet({ open, onClose, date = todayKey() }: { open: boolean; onClose: () => void; date?: string }) {
  const [start, setStart] = useState('23:00')
  const [end, setEnd] = useState('07:00')
  const v = useVoice()
  useEffect(() => {
    if (!open) return
    db.dayLogs.get(date).then((d) => {
      if (d?.sleepStart) setStart(d.sleepStart)
      if (d?.sleepEnd) setEnd(d.sleepEnd)
    })
  }, [open, date])
  const mins = sleepMinutes(start, end)
  return (
    <Sheet open={open} onClose={onClose} title={`Đêm qua ${v.p} ngủ sao?`}>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-bold text-ink-soft">
          Đi ngủ lúc
          <input type="time" className="field mt-1 text-lg font-bold" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className="text-sm font-bold text-ink-soft">
          Thức dậy lúc
          <input type="time" className="field mt-1 text-lg font-bold" value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>
      </div>
      {mins !== null && (
        <p className="mt-4 text-center font-bold">
          {fmtDuration(mins)} {mins >= 7 * 60 ? '😴 ngủ ngon ghê' : mins < 6 * 60 ? '· tối nay ngủ sớm bù nha ♡' : ''}
        </p>
      )}
      <button
        className="btn btn-primary mt-5 w-full"
        onClick={async () => {
          await updateDay(date, { sleepStart: start, sleepEnd: end })
          toast('Em ghi giấc ngủ rồi nha 🌙')
          onClose()
        }}
      >
        Lưu
      </button>
    </Sheet>
  )
}
