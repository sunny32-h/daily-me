import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { differenceInCalendarDays } from 'date-fns'
import { db, type Letter } from '../../db/db'
import { setSetting, useSettings } from '../../db/settings'
import { fromKey, prettyDate, shiftKey, todayKey } from '../../lib/date'
import { BongSays, Confirm, Empty, Sheet, toast } from '../../components/ui'
import { useVoice } from '../../lib/useVoice'

const daysLeft = (k: string) => differenceInCalendarDays(fromKey(k), new Date())
const dmy = (k: string) => k.split('-').reverse().join('/')

export function useReadyLetters() {
  return useLiveQuery(async () => {
    const today = todayKey()
    return (await db.letters.toArray()).filter((l) => !l.opened && l.openDate <= today)
  }, [])
}

export default function LettersTab() {
  const letters = useLiveQuery(async () => (await db.letters.toArray()).sort((a, b) => a.openDate.localeCompare(b.openDate)), [])
  const [writing, setWriting] = useState(false)
  const [reading, setReading] = useState<Letter | null>(null)
  const [del, setDel] = useState<Letter | null>(null)
  const v = useVoice()
  const today = todayKey()
  const ready = (letters ?? []).filter((l) => !l.opened && l.openDate <= today)
  const locked = (letters ?? []).filter((l) => l.openDate > today)
  const opened = (letters ?? []).filter((l) => l.opened).reverse()
  return (
    <div className="grid gap-4">
      <BongSays pose="star-cloud" size={68}>
        Viết cho {v.p} của sau này nè. Thư sẽ khoá lại, tới ngày em mới đưa nha 💌
      </BongSays>
      <button className="btn btn-primary" onClick={() => setWriting(true)}>
        ✍️ Viết thư mới
      </button>

      {ready.map((l) => (
        <button key={l.id} className="card bounce envelope-open flex items-center gap-3 border-2 !border-pink p-4 text-left" onClick={() => setReading(l)}>
          <span className="text-4xl">💌</span>
          <span className="flex-1">
            <span className="block font-extrabold">{v.P} ơi có thư từ {v.p} của ngày xưa nè!</span>
            <span className="text-sm text-ink-soft">Viết ngày {new Date(l.createdAt).toLocaleDateString('vi-VN')} · bấm để mở</span>
          </span>
        </button>
      ))}

      {locked.length > 0 && (
        <section>
          <h3 className="mb-2 px-1 font-extrabold">🔒 Đang chờ tới ngày</h3>
          <div className="grid gap-2">
            {locked.map((l) => {
              const n = daysLeft(l.openDate)
              return (
                <div key={l.id} className="card flex items-center gap-3 p-4">
                  <span className="text-3xl">✉️</span>
                  <span className="flex-1">
                    <span className="block font-bold">{l.occasion ?? 'Thư gửi tương lai'}</span>
                    <span className="text-sm text-ink-soft">Mở ngày {dmy(l.openDate)}</span>
                  </span>
                  <span className="text-center">
                    <span className="block font-hand text-2xl leading-none text-pink">{n}</span>
                    <span className="text-[11px] font-bold text-ink-soft">ngày nữa</span>
                  </span>
                  <button className="px-1 text-ink-soft" aria-label="Xoá thư" onClick={() => setDel(l)}>
                    ✕
                  </button>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {opened.length > 0 && (
        <section>
          <h3 className="mb-2 px-1 font-extrabold">📬 Thư đã mở</h3>
          <div className="grid gap-2">
            {opened.map((l) => (
              <button key={l.id} className="card bounce p-4 text-left" onClick={() => setReading(l)}>
                <span className="block text-sm font-bold text-ink-soft">
                  {l.occasion ?? 'Thư'} · mở {dmy(l.openDate)}
                </span>
                <span className="line-clamp-2 font-hand text-xl">{l.content}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {letters?.length === 0 && <Empty pose="star-cloud" title="Chưa có lá thư nào" sub="Một năm nữa, mình mong điều gì? Viết thử một lá nha" />}

      <WriteSheet open={writing} onClose={() => setWriting(false)} />
      <ReadSheet letter={reading} onClose={() => setReading(null)} />
      <Confirm
        open={!!del}
        title="Xoá lá thư này?"
        message="Thư chưa mở mà xoá là không đọc được nữa đâu nha."
        okText="Xoá"
        danger
        onCancel={() => setDel(null)}
        onOk={async () => {
          await db.letters.delete(del!.id!)
          setDel(null)
        }}
      />
    </div>
  )
}

type Occ = 'birthday' | 'year-end' | 'one-year' | 'custom'

function nextBirthday(md: string) {
  const y = new Date().getFullYear()
  let k = `${y}-${md}`
  if (k <= todayKey()) k = `${y + 1}-${md}`
  return k
}

function WriteSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const settings = useSettings()
  const [content, setContent] = useState('')
  const [occ, setOcc] = useState<Occ>('one-year')
  const [custom, setCustom] = useState(shiftKey(todayKey(), 30))
  const [bd, setBd] = useState('')
  const v = useVoice()
  useEffect(() => {
    if (open) {
      setContent('')
      setOcc('one-year')
      setCustom(shiftKey(todayKey(), 30))
      setBd('')
    }
  }, [open])
  const y = new Date().getFullYear()
  const yearEnd = todayKey() >= `${y}-12-31` ? `${y + 1}-12-31` : `${y}-12-31`
  const parsedBd = (() => {
    const m = bd.match(/^(\d{1,2})[/.-](\d{1,2})$/)
    if (!m) return null
    const d = Number(m[1])
    const mo = Number(m[2])
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null
    return `${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  })()
  const myBd = settings?.birthday ?? parsedBd
  const openDate =
    occ === 'birthday' ? (myBd ? nextBirthday(myBd) : null) : occ === 'year-end' ? yearEnd : occ === 'one-year' ? `${y + 1}${todayKey().slice(4)}` : custom > todayKey() ? custom : null
  const label = { birthday: 'Thư sinh nhật 🎂', 'year-end': 'Thư cuối năm 🎆', 'one-year': 'Thư 1 năm sau ⏳', custom: 'Thư gửi tương lai 💌' }[occ]
  return (
    <Sheet open={open} onClose={onClose} title="Thư gửi tương lai 💌">
      <form
        className="grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!content.trim() || !openDate) return
          if (occ === 'birthday' && !settings?.birthday && parsedBd) await setSetting('birthday', parsedBd)
          await db.letters.add({ content: content.trim(), openDate, createdAt: Date.now(), occasion: label })
          toast(`Em cất thư kỹ rồi, tới ${dmy(openDate)} em đưa ${v.p} nha 💌`)
          onClose()
        }}
      >
        <textarea
          className="field min-h-48 font-hand text-xl leading-snug"
          placeholder={`Gửi ${v.p} của sau này…`}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          autoFocus
        />
        <p className="text-sm font-bold text-ink-soft">Mở vào</p>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ['one-year', '⏳ 1 năm nữa'],
              ['year-end', '🎆 Cuối năm'],
              ['birthday', '🎂 Sinh nhật mình'],
              ['custom', '📅 Tự chọn'],
            ] as [Occ, string][]
          ).map(([id, l]) => (
            <button key={id} type="button" className="chip justify-center" aria-pressed={occ === id} onClick={() => setOcc(id)}>
              {l}
            </button>
          ))}
        </div>
        {occ === 'birthday' && !settings?.birthday && (
          <input className="field" inputMode="numeric" placeholder="Sinh nhật của mình (vd: 25/12)" value={bd} onChange={(e) => setBd(e.target.value)} maxLength={5} />
        )}
        {occ === 'custom' && <input type="date" className="field" value={custom} min={shiftKey(todayKey(), 1)} onChange={(e) => e.target.value && setCustom(e.target.value)} />}
        {openDate && <p className="text-center text-sm font-bold text-ink-soft">Thư sẽ mở vào {prettyDate(openDate)}, {openDate.slice(0, 4)}</p>}
        <button className="btn btn-primary" disabled={!content.trim() || !openDate}>
          🔒 Niêm phong thư
        </button>
      </form>
    </Sheet>
  )
}

function ReadSheet({ letter, onClose }: { letter: Letter | null; onClose: () => void }) {
  useEffect(() => {
    if (letter && !letter.opened) db.letters.update(letter.id!, { opened: true })
  }, [letter])
  return (
    <Sheet open={!!letter} onClose={onClose} title={letter?.occasion}>
      {letter && (
        <div className="envelope-open">
          <p className="mb-2 text-center text-sm text-ink-soft">Viết ngày {new Date(letter.createdAt).toLocaleDateString('vi-VN')}</p>
          <div className="rounded-3xl bg-[#fff8ec] px-5 py-4 font-hand text-[22px] leading-snug whitespace-pre-wrap text-[#5a4862] shadow-inner">{letter.content}</div>
          <button className="btn btn-primary mt-4 w-full" onClick={onClose}>
            Cất lại ♡
          </button>
        </div>
      )}
    </Sheet>
  )
}

export function LetterTodayCard() {
  const ready = useReadyLetters()
  const v = useVoice()
  if (!ready?.length) return null
  return (
    <Link to="/ky-niem?tab=thu" className="card bounce envelope-open mt-4 flex items-center gap-3 border-2 !border-pink p-4">
      <span className="text-4xl">💌</span>
      <span className="flex-1 font-extrabold">
        {v.P} ơi có thư từ {v.p} của ngày xưa nè 💌
      </span>
      <span className="text-ink-soft">›</span>
    </Link>
  )
}
