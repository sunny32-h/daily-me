import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { addMonths, addWeeks, addYears, endOfMonth, endOfWeek, endOfYear, format, startOfMonth, startOfWeek, startOfYear } from 'date-fns'
import { vi } from 'date-fns/locale'
import { db } from '../../db/db'
import { Segmented, SubPage, toast } from '../../components/ui'
import Bong from '../../components/Bong'
import { AiError, ask, useHasKey } from '../../lib/ai'
import { fmtDuration, toKey, todayKey, WEEK_OPTS } from '../../lib/date'
import { fmtMoney, shortMoney } from '../../lib/money'
import { MOODS, moodInfo } from '../../lib/mood'
import { useVoice } from '../../lib/useVoice'
import { buildReport, type Report } from './report'
import { summarySystem } from './context'
import Md from './Md'

type Kind = 'tuan' | 'thang' | 'nam'

function rangeOf(kind: Kind, offset: number) {
  const now = new Date()
  if (kind === 'tuan') {
    const d = addWeeks(now, offset)
    return { from: startOfWeek(d, WEEK_OPTS), to: endOfWeek(d, WEEK_OPTS) }
  }
  if (kind === 'thang') {
    const d = addMonths(now, offset)
    return { from: startOfMonth(d), to: endOfMonth(d) }
  }
  const d = addYears(now, offset)
  return { from: startOfYear(d), to: endOfYear(d) }
}

function titleOf(kind: Kind, from: Date, to: Date) {
  if (kind === 'tuan') return `${format(from, 'd/M')} – ${format(to, 'd/M')}`
  if (kind === 'thang') return format(from, "'Tháng' M, yyyy", { locale: vi })
  return `Năm ${format(from, 'yyyy')}`
}

export default function SummaryPage() {
  const [sp, setSp] = useSearchParams()
  const kind = (['tuan', 'thang', 'nam'].includes(sp.get('loai') ?? '') ? sp.get('loai') : 'tuan') as Kind
  const [offset, setOffset] = useState(() => (sp.get('truoc') ? -Number(sp.get('truoc')) || 0 : 0))
  const { from, to } = rangeOf(kind, offset)
  const fromK = toKey(from)
  const toK = toKey(to)
  const report = useLiveQuery(() => buildReport(fromK, toK), [fromK, toK])

  return (
    <SubPage title="Tổng kết 🎞️">
      <Segmented<Kind>
        value={kind}
        onChange={(k) => {
          setOffset(0)
          setSp({ loai: k }, { replace: true })
        }}
        options={[
          ['tuan', 'Tuần'],
          ['thang', 'Tháng'],
          ['nam', 'Năm'],
        ]}
      />
      <div className="my-3 flex items-center justify-between">
        <button className="bounce rounded-full px-3 py-1 text-xl" aria-label="Trước" onClick={() => setOffset((o) => o - 1)}>
          ‹
        </button>
        <span className="font-extrabold">{titleOf(kind, from, to)}</span>
        <button
          className="bounce rounded-full px-3 py-1 text-xl disabled:opacity-30"
          aria-label="Sau"
          disabled={offset >= 0}
          onClick={() => setOffset((o) => o + 1)}
        >
          ›
        </button>
      </div>

      {report && <Wrapped r={report} kind={kind} />}
      {report && <BongLetter kind={kind} from={fromK} to={toK} r={report} />}
      {report && report.insights.length > 0 && (
        <section className="card mt-4 p-4">
          <h2 className="mb-2 font-extrabold">🔎 Em tìm ra nè</h2>
          <p className="mb-2 text-[13px] text-ink-soft">Từ dữ liệu 60 ngày gần nhất, em tự tính trên máy.</p>
          <ul className="grid gap-2">
            {report.insights.map((t) => (
              <li key={t} className="rounded-2xl bg-lilac-soft px-3 py-2 text-[15px]">
                {t}
              </li>
            ))}
          </ul>
        </section>
      )}
      {kind === 'thang' && <MonthlyReset month={format(from, 'yyyy-MM')} />}
    </SubPage>
  )
}

/* ---------------- Thẻ số liệu kiểu Wrapped ---------------- */
function Wrapped({ r, kind }: { r: Report; kind: Kind }) {
  const v = useVoice()
  const tiles: { icon: string; big: string; small: string; bg: string }[] = []
  if (r.moodCount) tiles.push({ icon: '🌈', big: moodInfo(Math.round(r.moodAvg!))!.label, small: `mood trung bình · ${r.moodCount} ngày ghi`, bg: 'bg-pink-soft' })
  if (r.tasksDone) tiles.push({ icon: '✅', big: String(r.tasksDone), small: 'việc đã xong', bg: 'bg-lilac-soft' })
  if (r.habitRate !== null) tiles.push({ icon: '🌳', big: `${Math.round(r.habitRate * 100)}%`, small: 'thói quen giữ được', bg: 'bg-ok-soft' })
  if (r.sleepAvg) tiles.push({ icon: '😴', big: fmtDuration(Math.round(r.sleepAvg)), small: 'ngủ mỗi đêm', bg: 'bg-lilac-soft' })
  if (r.stepsTotal) tiles.push({ icon: '👟', big: r.stepsTotal.toLocaleString('vi'), small: 'bước chân', bg: 'bg-warn-soft' })
  if (r.waterAvg) tiles.push({ icon: '💧', big: `${Math.round(r.waterAvg * 10) / 10}`, small: 'ly nước mỗi ngày', bg: 'bg-lilac-soft' })
  if (r.gym) tiles.push({ icon: '💪', big: String(r.gym), small: 'buổi tập', bg: 'bg-warn-soft' })
  if (r.studyMin) tiles.push({ icon: '🍅', big: fmtDuration(r.studyMin), small: 'học tập trung', bg: 'bg-pink-soft' })
  if (r.moneyOut) tiles.push({ icon: '💸', big: shortMoney(r.moneyOut), small: r.topCats[0] ? `đã chi · nhiều nhất ${r.topCats[0].cat}` : 'đã chi', bg: 'bg-warn-soft' })
  if (r.photos) tiles.push({ icon: '📸', big: String(r.photos), small: 'tấm ảnh kỷ niệm', bg: 'bg-lilac-soft' })
  if (r.journalDays) tiles.push({ icon: '📔', big: String(r.journalDays), small: 'ngày viết nhật ký', bg: 'bg-ok-soft' })

  if (!tiles.length)
    return (
      <div className="card flex flex-col items-center px-6 py-7 text-center">
        <Bong pose="sleep" size={88} />
        <p className="mt-3 font-extrabold">Khoảng này chưa có gì để tổng kết hết</p>
        <p className="mt-1 text-sm text-ink-soft">Ghi mood, việc, nước… vài hôm là em tổng kết cho {v.p} nha</p>
      </div>
    )

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        {tiles.map((t) => (
          <div key={t.small} className={`pop-in rounded-[22px] ${t.bg} p-4`}>
            <div className="text-2xl">{t.icon}</div>
            <div className="mt-1 text-2xl leading-tight font-black">{t.big}</div>
            <div className="text-[13px] leading-snug font-semibold opacity-75">{t.small}</div>
          </div>
        ))}
      </div>

      {r.moodCount > 0 && (
        <section className="card mt-4 p-4">
          <h2 className="mb-2 font-extrabold">Cảm xúc {kind === 'tuan' ? 'tuần' : kind === 'thang' ? 'tháng' : 'năm'} này</h2>
          <div className="flex h-4 overflow-hidden rounded-full">
            {MOODS.map((m) => (r.moodDist[m.value] ? <div key={m.value} style={{ flex: r.moodDist[m.value], background: m.color }} /> : null))}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-ink-soft">
            {MOODS.filter((m) => r.moodDist[m.value]).map((m) => (
              <span key={m.value}>
                <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full" style={{ background: m.color }} />
                {m.label} {r.moodDist[m.value]}
              </span>
            ))}
          </div>
          {r.bestDay?.text && (
            <p className="mt-3 rounded-2xl bg-pink-soft px-3 py-2 font-hand text-xl">
              Ngày vui nhất ({format(new Date(r.bestDay.date), 'd/M')}): “{r.bestDay.text}”
            </p>
          )}
        </section>
      )}

      {(r.mediaDone.length > 0 || r.wishesDone.length > 0 || r.habitBest) && (
        <section className="card mt-4 grid gap-1.5 p-4 text-[15px]">
          {r.habitBest && (
            <p>
              🏆 Thói quen ngoan nhất: <b>{r.habitBest.icon} {r.habitBest.name}</b> ({Math.round(r.habitBest.rate * 100)}%)
            </p>
          )}
          {r.mediaDone.length > 0 && <p>📚 Đã xem/đọc xong: <b>{r.mediaDone.join(', ')}</b></p>}
          {r.wishesDone.length > 0 && <p>🌟 Điều ước thành thật: <b>{r.wishesDone.join(', ')}</b></p>}
          {r.moneyIn > 0 && <p>💰 Thu vào: <b>{fmtMoney(r.moneyIn)}</b></p>}
        </section>
      )}
    </>
  )
}

/* ---------------- Thư tổng kết của Bông (AI) ---------------- */
function BongLetter({ kind, from, to, r }: { kind: Kind; from: string; to: string; r: Report }) {
  const has = useHasKey()
  const v = useVoice()
  const cacheKey = `dm-ai-sum-${kind}-${from}`
  const [text, setText] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => setText(localStorage.getItem(cacheKey)), [cacheKey])

  const empty = !r.moodCount && !r.tasksDone && !r.moneyOut && !r.stepsTotal && !r.sleepAvg
  if (!has || empty) return null

  async function gen() {
    setBusy(true)
    try {
      const { system } = await summarySystem(kind, from, to)
      const out = await ask(system, [{ role: 'user', text: 'Bông viết thư tổng kết cho mình nha' }], { temperature: 0.9 })
      localStorage.setItem(cacheKey, out)
      setText(out)
    } catch (e) {
      toast(e instanceof AiError ? e.message : 'Em bị lỗi xíu, thử lại nha 🥺')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card mt-4 p-4">
      <div className="mb-2 flex items-center gap-2">
        <Bong pose="reading" size={44} />
        <h2 className="flex-1 font-extrabold">Thư Bông gửi {v.p} 💌</h2>
      </div>
      {text ? (
        <>
          <div className="text-[15px] leading-relaxed">
            <Md text={text} />
          </div>
          <button className="btn btn-ghost mt-2 w-full !py-2 text-sm" disabled={busy} onClick={gen}>
            {busy ? 'Bông đang viết lại…' : '🔄 Viết lại'}
          </button>
        </>
      ) : (
        <button className="btn btn-primary w-full" disabled={busy} onClick={gen}>
          {busy ? 'Bông đang đọc số liệu…' : '✨ Bông phân tích giùm'}
        </button>
      )}
      {to >= todayKey() && text && <p className="mt-1 text-center text-[12px] text-ink-soft">Khoảng này chưa hết, bấm viết lại để cập nhật nha</p>}
    </section>
  )
}

/* ---------------- Reset tháng ---------------- */
function MonthlyReset({ month }: { month: string }) {
  const row = useLiveQuery(async () => (await db.monthlyResets.get(month)) ?? null, [month])
  const [best, setBest] = useState('')
  const [letGo, setLetGo] = useState('')
  const [next, setNext] = useState('')
  useEffect(() => {
    setBest(row?.best ?? '')
    setLetGo(row?.letGo ?? '')
    setNext(row?.next ?? '')
  }, [row])
  if (row === undefined) return null
  const Q: [string, string, (s: string) => void, string][] = [
    ['Điều mình thích nhất tháng này', best, setBest, 'Một buổi chiều đi dạo với bạn…'],
    ['Điều mình muốn bỏ lại', letGo, setLetGo, 'Thức khuya lướt điện thoại…'],
    ['Tháng sau mình muốn thử', next, setNext, 'Mỗi tuần đọc 1 chương sách…'],
  ]
  return (
    <section className="card mt-4 p-4">
      <h2 className="font-extrabold">🌙 Reset tháng</h2>
      <p className="mb-3 text-[13px] text-ink-soft">Khép lại tháng này nhẹ nhàng, mở ra tháng mới thật xinh.</p>
      <div className="grid gap-3">
        {Q.map(([label, val, set, ph]) => (
          <label key={label} className="grid gap-1">
            <span className="text-sm font-bold">{label}</span>
            <textarea className="field min-h-16" value={val} placeholder={ph} maxLength={400} onChange={(e) => set(e.target.value)} />
          </label>
        ))}
      </div>
      <button
        className="btn btn-primary mt-3 w-full"
        disabled={!best.trim() && !letGo.trim() && !next.trim()}
        onClick={async () => {
          await db.monthlyResets.put({ month, best: best.trim(), letGo: letGo.trim(), next: next.trim(), savedAt: Date.now() })
          toast('Cất lại rồi, tháng mới mình cùng cố nha 🌱')
        }}
      >
        {row ? 'Lưu lại' : 'Lưu reset tháng'}
      </button>
    </section>
  )
}
