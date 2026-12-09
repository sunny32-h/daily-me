import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { SubPage, toast } from '../../components/ui'
import Bong from '../../components/Bong'
import { setSetting, useSettings } from '../../db/settings'
import { AiError, useHasKey } from '../../lib/ai'
import { useVoice } from '../../lib/useVoice'
import { cachedQuestions, fileAnswers, makeQuestions, questionsStale, undoFile, type Question, type Undo } from './ask'

const oops = (e: unknown) => toast(e instanceof AiError || e instanceof Error ? e.message : 'Em bị lỗi xíu, thử lại nha 🥺')

/** Bông hỏi → mình trả lời → Bông tự xếp vào từng mục. */
export default function AskPage() {
  const ready = useHasKey()
  const v = useVoice()
  const s = useSettings()
  const [qs, setQs] = useState<Question[] | null>(cachedQuestions())
  const [ans, setAns] = useState<string[]>([])
  const [extra, setExtra] = useState('')
  const [busyQ, setBusyQ] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ reply: string; done: string[]; undo: Undo } | null>(null)
  const [showFacts, setShowFacts] = useState(false)

  const loadQs = () => {
    setBusyQ(true)
    makeQuestions()
      .then((q) => {
        setQs(q)
        setAns([])
      })
      .catch(oops)
      .finally(() => setBusyQ(false))
  }

  useEffect(() => {
    if (!ready || !navigator.onLine) return
    if (!qs) loadQs()
    else questionsStale().then((st) => st && loadQs())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])

  const send = async () => {
    const qa = [...(qs ?? []).map((q, i) => ({ q: q.q, a: ans[i] ?? '' })), { q: '', a: extra }]
    if (!qa.some((x) => x.a.trim())) return toast(`${v.P} trả lời ít nhất 1 câu nha`)
    setBusy(true)
    try {
      const r = await fileAnswers(qa)
      setResult(r)
      setAns([])
      setExtra('')
      localStorage.removeItem(`dm-ask-q-${new Date().toLocaleDateString('sv-SE')}`)
    } catch (e) {
      oops(e)
    }
    setBusy(false)
  }

  if (!ready)
    return (
      <SubPage title="Bông hỏi nè 🐰">
        <div className="card flex flex-col items-center px-6 py-7 text-center">
          <Bong pose="hello" size={96} />
          <p className="mt-3 font-extrabold">Đăng nhập là em hỏi han {v.p} được nè</p>
          <Link to="/cai-dat" className="btn btn-primary mt-4">
            Mở Cài đặt
          </Link>
        </div>
      </SubPage>
    )

  if (result)
    return (
      <SubPage title="Bông hỏi nè 🐰">
        <div className="flex items-end gap-2">
          <Bong pose="happy-jump" size={64} />
          <p className="card flex-1 rounded-[20px] rounded-bl-md px-4 py-3 text-[15px] font-semibold">{result.reply}</p>
        </div>
        <section className="card mt-4 p-4">
          <h2 className="mb-2 font-extrabold">Em đã xếp vào</h2>
          {result.done.length ? (
            <ul className="grid gap-1.5 text-[15px]">
              {result.done.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-soft">Em chưa thấy gì cần ghi, {v.p} kể rõ hơn chút nha.</p>
          )}
        </section>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            className="btn"
            onClick={async () => {
              await undoFile(result.undo)
              setResult(null)
              toast('Em hoàn tác rồi nha')
            }}
          >
            ↩️ Hoàn tác
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              setResult(null)
              loadQs()
            }}
          >
            Hỏi tiếp
          </button>
        </div>
      </SubPage>
    )

  return (
    <SubPage title="Bông hỏi nè 🐰">
      <div className="flex items-end gap-2">
        <Bong pose="hello" size={64} />
        <p className="card flex-1 rounded-[20px] rounded-bl-md px-4 py-3 text-[15px] font-semibold">
          {v.P} trả lời tự nhiên như nhắn tin là được, câu nào không muốn thì bỏ trống. Em tự ghi vào đúng chỗ cho {v.p} 💌
        </p>
      </div>

      {qs ? (
        <div className="mt-4 grid gap-3">
          {qs.map((q, i) => (
            <label key={i} className="card block p-4">
              <p className="font-bold leading-snug">{q.q}</p>
              <textarea
                className="field mt-2 min-h-[64px] w-full !py-2 text-[15px]"
                placeholder={q.hint || 'Trả lời ở đây…'}
                value={ans[i] ?? ''}
                onChange={(e) => setAns((a) => Object.assign([...a], { [i]: e.target.value }))}
              />
            </label>
          ))}
          <label className="card block p-4">
            <p className="font-bold">💭 Kể thêm gì cũng được</p>
            <textarea
              className="field mt-2 min-h-[80px] w-full !py-2 text-[15px]"
              placeholder="Vd: trưa ăn bún bò 45k, chiều đi gym, thứ 6 có hẹn nha sĩ 9h, mình thích mèo…"
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
            />
          </label>
          <button className="btn btn-primary" disabled={busy} onClick={send}>
            {busy ? 'Bông đang xếp…' : 'Gửi Bông xếp giùm 🐰'}
          </button>
          <button className="text-sm font-bold text-ink-soft disabled:opacity-50" disabled={busyQ} onClick={loadQs}>
            {busyQ ? '…' : '🔄 Hỏi câu khác'}
          </button>
        </div>
      ) : (
        <p className="mt-6 text-center text-sm text-ink-soft">{busyQ ? 'Bông đang nghĩ câu hỏi…' : ''}</p>
      )}

      {!!s?.aboutMe?.length && (
        <section className="card mt-5 p-4">
          <button className="flex w-full items-center font-extrabold" onClick={() => setShowFacts((x) => !x)}>
            <span className="flex-1 text-left">🐰 Bông biết về {v.p} ({s.aboutMe.length})</span>
            <span className="text-ink-soft">{showFacts ? '▴' : '▾'}</span>
          </button>
          {showFacts && (
            <ul className="mt-2 grid gap-1">
              {s.aboutMe.map((f, i) => (
                <li key={i} className="flex items-center gap-2 text-[14px]">
                  <span className="flex-1">• {f}</span>
                  <button
                    className="px-1 text-ink-soft"
                    aria-label="Xoá"
                    onClick={() => setSetting('aboutMe', s.aboutMe.filter((_, j) => j !== i))}
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </SubPage>
  )
}
