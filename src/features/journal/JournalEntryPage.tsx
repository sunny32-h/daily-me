import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { db } from '../../db/db'
import { updateDay, useDayLog } from '../../db/days'
import { JournalComment } from '../bong/AiBits'
import type { Settings } from '../../db/settings'
import { prettyDate, shiftKey, todayKey } from '../../lib/date'
import { voiceOf } from '../../lib/bong'
import { MoodPicker, MoodTagPicker } from '../today/CheckInSheets'
import { IconBack, IconChevron } from '../../components/icons'
import { BongSays, toast } from '../../components/ui'
import { moodInfo } from '../../lib/mood'

/** Trang viết nhật ký tâm trạng của một ngày. Tự lưu khi đang gõ. */
export default function JournalEntryPage({ settings }: { settings: Settings }) {
  const { date = todayKey() } = useParams()
  const nav = useNavigate()
  const back = () => ((window.history.state?.idx ?? 0) > 0 ? nav(-1) : nav('/ky-niem'))
  const v = voiceOf(settings)
  const [loaded, setLoaded] = useState(false)
  const [mood, setMood] = useState<number>()
  const [tags, setTags] = useState<string[]>([])
  const [journal, setJournal] = useState('')
  const [happy, setHappy] = useState(['', '', ''])
  const [saved, setSaved] = useState(true)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const today = todayKey()
  const live = useDayLog(date)
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today

  useEffect(() => {
    setLoaded(false)
    db.dayLogs.get(date).then((d) => {
      setMood(d?.mood)
      setTags(d?.moodTags ?? [])
      setJournal(d?.journal ?? '')
      const h = d?.happyThings ?? []
      setHappy([h[0] ?? '', h[1] ?? '', h[2] ?? ''])
      setLoaded(true)
      setSaved(true)
    })
  }, [date])

  // Tự lưu sau 0,6 giây ngừng gõ
  useEffect(() => {
    if (!loaded || saved) return
    clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      await updateDay(date, { mood, moodTags: tags, journal, happyThings: happy })
      setSaved(true)
    }, 600)
    return () => clearTimeout(timer.current)
  }, [mood, tags, journal, happy, loaded, saved, date])

  const touch = <T,>(set: (x: T) => void) => (x: T) => {
    set(x)
    setSaved(false)
  }

  if (!valid)
    return (
      <div className="py-10 text-center">
        <p className="font-bold">Ngày này chưa tới nè {v.p} 🐰</p>
        <Link to="/ky-niem" className="btn btn-soft mt-4">
          Quay lại
        </Link>
      </div>
    )

  const m = moodInfo(mood)

  return (
    <div className="pop-in">
      <div className="mb-3 flex items-center justify-between">
        <button className="bounce -ml-2 rounded-full p-2" aria-label="Quay lại" onClick={back}>
          <IconBack />
        </button>
        <div className="flex items-center gap-1">
          <Link to={`/nhat-ky/${shiftKey(date, -1)}`} replace className="bounce rounded-full p-2 text-ink-soft" aria-label="Ngày trước">
            <IconBack width={18} height={18} />
          </Link>
          <span className="min-w-[150px] text-center text-sm font-extrabold">
            {date === today ? 'Hôm nay' : prettyDate(date)}
          </span>
          {date < today ? (
            <Link to={`/nhat-ky/${shiftKey(date, 1)}`} replace className="bounce rounded-full p-2 text-ink-soft" aria-label="Ngày sau">
              <IconChevron width={18} height={18} />
            </Link>
          ) : (
            <span className="w-[34px]" />
          )}
        </div>
        <span className="w-10 text-right text-[12px] text-ink-soft" aria-live="polite">
          {saved ? '✓ đã lưu' : '…'}
        </span>
      </div>

      {loaded && (
        <>
          <BongSays pose={mood && mood <= 2 ? 'sad-hug' : mood && mood >= 4 ? 'happy-jump' : 'reading'} size={72}>
            {mood && mood <= 2
              ? `Kể em nghe đi ${v.p}, viết ra sẽ nhẹ lòng hơn xíu đó 🫂`
              : `Hôm nay của ${v.p} thế nào nè? Em nghe hết ♡`}
          </BongSays>

          <section className="card mt-4 p-4">
            <h2 className="mb-3 font-extrabold">Cảm xúc {m ? `· ${m.label}` : ''}</h2>
            <MoodPicker value={mood} onChange={touch(setMood)} />
            <p className="mt-4 mb-2 text-sm font-bold text-ink-soft">Vì chuyện gì nè?</p>
            <MoodTagPicker value={tags} onChange={touch(setTags)} />
          </section>

          <section className="card mt-4 p-4">
            <h2 className="mb-2 font-extrabold">Viết tự do</h2>
            <textarea
              className="field min-h-44 leading-relaxed"
              placeholder="Hôm nay…"
              value={journal}
              onChange={(e) => touch(setJournal)(e.target.value)}
            />
          </section>

          <JournalComment date={date} mood={mood} journal={journal} happy={happy} comment={live?.bongComment} />

          <section className="card mt-4 p-4">
            <h2 className="mb-2 font-extrabold">3 điều vui hôm nay ✨</h2>
            <div className="grid gap-2">
              {happy.map((h, i) => (
                <label key={i} className="flex items-center gap-2">
                  <span className="font-hand text-2xl text-pink">{i + 1}.</span>
                  <input
                    className="field font-hand !text-xl"
                    value={h}
                    placeholder={['Một ly trà sữa ngon', 'Trời hôm nay đẹp', 'Được ai đó khen'][i]}
                    onChange={(e) => {
                      const next = [...happy]
                      next[i] = e.target.value
                      touch(setHappy)(next)
                    }}
                    maxLength={140}
                  />
                </label>
              ))}
            </div>
          </section>

          <button
            className="btn btn-primary mt-5 w-full"
            onClick={async () => {
              clearTimeout(timer.current)
              await updateDay(date, { mood, moodTags: tags, journal, happyThings: happy })
              setSaved(true)
              toast('Em cất vào hộp kỷ niệm rồi nha ♡')
              back()
            }}
          >
            Xong rồi ♡
          </button>
        </>
      )}
    </div>
  )
}
