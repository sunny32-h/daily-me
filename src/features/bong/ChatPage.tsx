import { useEffect, useRef, useState } from 'react'
import { autoFile } from '../ask/ask'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type AiChat, type ChatMode } from '../../db/db'
import { Confirm, Segmented, SubPage, toast } from '../../components/ui'
import Bong from '../../components/Bong'
import { AiError, ask, parseJson, useHasKey } from '../../lib/ai'
import { prettyDate, todayKey } from '../../lib/date'
import { useVoice } from '../../lib/useVoice'
import { MODES, systemFor } from './context'
import Md from './Md'

const SUGGEST: Record<ChatMode, string[]> = {
  'tam-su': ['Hôm nay em mệt quá', 'Kể Bông nghe chuyện vui nè', 'Em đang lo một chuyện'],
  'loi-khuyen': ['Tuần này mình sống sao rồi?', 'Giấc ngủ của mình ổn không?', 'Tháng này tiêu tiền thế nào?', 'Thói quen nào cần chăm hơn?'],
  'ke-hoach': ['Lên kế hoạch tuần tới giúp mình', 'Chia nhỏ việc ôn thi giúp mình', 'Mình nên làm gì trước hôm nay?'],
}

interface PlanTask {
  title: string
  date: string
  time?: string
}

export default function ChatPage() {
  const [sp, setSp] = useSearchParams()
  const mode = (sp.get('che-do') as ChatMode) in MODES ? (sp.get('che-do') as ChatMode) : 'tam-su'
  const has = useHasKey()
  const v = useVoice()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [askClear, setAskClear] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const msgs = useLiveQuery(
    async () => (await db.aiChats.where('createdAt').above(0).toArray()).filter((m) => m.mode === mode),
    [mode],
  )

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [msgs?.length, busy])

  async function send(q: string) {
    q = q.trim()
    if (!q || busy) return
    setText('')
    setBusy(true)
    await db.aiChats.add({ mode, role: 'user', text: q, createdAt: Date.now() })
    try {
      const history = [...(msgs ?? []).slice(-14), { role: 'user', text: q } as AiChat]
      const reply = await ask(
        await systemFor(mode),
        history.map((m) => ({ role: m.role === 'user' ? 'user' : 'model', text: m.text })),
      )
      await db.aiChats.add({ mode, role: 'bong', text: reply, createdAt: Date.now() })
      // Bông tự xem trong tin nhắn có gì ghi được (giờ dậy, tiền, nước…) rồi ghi vào đúng mục
      void autoFile(q, 'chat', [...(msgs ?? [])].reverse().find((m) => m.role === 'bong')?.text)
    } catch (e) {
      toast(e instanceof AiError ? e.message : 'Em bị lỗi xíu, thử lại nha 🥺')
    } finally {
      setBusy(false)
    }
  }

  const info = MODES[mode]
  return (
    <SubPage
      title="Nói chuyện với Bông"
      right={
        msgs && msgs.length > 0 ? (
          <button className="btn btn-ghost !px-3 !py-1.5 text-sm" onClick={() => setAskClear(true)}>
            🧹 Xoá
          </button>
        ) : undefined
      }
    >
      <Segmented<ChatMode>
        value={mode}
        onChange={(m) => setSp({ 'che-do': m }, { replace: true })}
        options={(Object.keys(MODES) as ChatMode[]).map((m) => [m, `${MODES[m].icon} ${MODES[m].label}`])}
      />

      {!has ? (
        <div className="card mt-4 flex flex-col items-center px-6 py-7 text-center">
          <Bong pose="thinking" size={96} />
          <p className="mt-3 font-extrabold">Đăng nhập là mình nói chuyện được nè 🔑</p>
          <p className="mt-1 text-sm text-ink-soft">
            {v.P} đăng nhập ở Cài đặt → Tài khoản là em trò chuyện với {v.p} được liền, không cần cài gì thêm.
          </p>
          <Link to="/cai-dat" className="btn btn-primary mt-4">
            Mở Cài đặt
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-4 grid gap-3">
            {msgs?.length === 0 && (
              <div className="flex flex-col items-center py-4 text-center">
                <Bong pose={mode === 'tam-su' ? 'sad-hug' : mode === 'loi-khuyen' ? 'thinking' : 'study'} size={110} className="bob" />
                <p className="mt-2 font-extrabold">{info.hint}</p>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  {SUGGEST[mode].map((s) => (
                    <button key={s} className="bounce rounded-full bg-lilac-soft px-3 py-1.5 text-sm font-bold" onClick={() => send(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {msgs?.map((m, i) => {
              const prev = msgs[i - 1]
              const day = new Date(m.createdAt)
              const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
              const prevKey = prev && new Date(prev.createdAt).toDateString()
              return (
                <div key={m.id} className="grid gap-3">
                  {prevKey !== day.toDateString() && (
                    <p className="text-center text-xs font-bold text-ink-soft">{key === todayKey() ? 'Hôm nay' : prettyDate(key)}</p>
                  )}
                  <Bubble m={m} />
                </div>
              )
            })}
            {busy && (
              <div className="flex items-end gap-2">
                <Bong pose="thinking" size={40} className="bob" />
                <div className="card rounded-[20px] rounded-bl-md px-4 py-3 text-ink-soft">Bông đang nghĩ…</div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            className="sticky bottom-[calc(80px+env(safe-area-inset-bottom))] mt-4 flex items-end gap-2 rounded-[24px] bg-card-solid p-2 shadow-lg"
            onSubmit={(e) => {
              e.preventDefault()
              send(text)
            }}
          >
            <textarea
              className="field max-h-32 min-h-11 flex-1 resize-none !rounded-[18px] !py-2.5"
              rows={1}
              placeholder={`Nhắn cho Bông…`}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) {
                  e.preventDefault()
                  send(text)
                }
              }}
            />
            <button className="btn btn-primary h-11 !px-4" disabled={!text.trim() || busy} aria-label="Gửi">
              ➤
            </button>
          </form>
        </>
      )}

      <Confirm
        open={askClear}
        title={`Xoá đoạn chat ${info.label}?`}
        message="Em sẽ quên đoạn này. Mấy chế độ khác vẫn giữ nguyên nha."
        okText="Xoá"
        danger
        onOk={async () => {
          const ids = (msgs ?? []).map((m) => m.id!)
          await db.aiChats.bulkDelete(ids)
          setAskClear(false)
        }}
        onCancel={() => setAskClear(false)}
      />
    </SubPage>
  )
}

function Bubble({ m }: { m: AiChat }) {
  if (m.role === 'user')
    return (
      <div className="ml-10 self-end justify-self-end rounded-[20px] rounded-br-md bg-pink-soft px-4 py-2.5 text-[15px] whitespace-pre-wrap">
        {m.text}
      </div>
    )
  const plan = m.mode === 'ke-hoach' ? parseJson<{ tasks?: PlanTask[] }>(m.text.match(/```(?:json)?[\s\S]*?```/)?.[0] ?? '') : null
  const tasks = (plan?.tasks ?? []).filter((t) => t.title && /^\d{4}-\d{2}-\d{2}$/.test(t.date)).slice(0, 10)
  return (
    <div className="mr-6 flex items-end gap-2">
      <Bong pose="hello" size={40} />
      <div className="card min-w-0 flex-1 rounded-[20px] rounded-bl-md px-4 py-3 text-[15px] leading-relaxed">
        <Md text={m.text} />
        {tasks.length > 0 && <AddPlan tasks={tasks} />}
      </div>
    </div>
  )
}

function AddPlan({ tasks }: { tasks: PlanTask[] }) {
  const [pick, setPick] = useState(() => tasks.map(() => true))
  const [added, setAdded] = useState(false)
  const today = todayKey()
  return (
    <div className="mt-3 rounded-2xl bg-lilac-soft p-3">
      <p className="mb-1 text-sm font-extrabold">Thêm vào lịch nha?</p>
      <ul className="grid gap-1">
        {tasks.map((t, i) => (
          <li key={i}>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-[var(--pink)]"
                checked={pick[i]}
                disabled={added}
                onChange={(e) => setPick((p) => p.map((x, k) => (k === i ? e.target.checked : x)))}
              />
              <span className="flex-1">
                <b>{t.title}</b>
                <span className="text-ink-soft">
                  {' '}
                  · {t.date === today ? 'hôm nay' : prettyDate(t.date)}
                  {t.time ? ` ${t.time}` : ''}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <button
        className="btn btn-primary mt-2 w-full !py-2 text-sm"
        disabled={added || !pick.some(Boolean)}
        onClick={async () => {
          const now = Date.now()
          const chosen = tasks.filter((_, i) => pick[i])
          await db.tasks.bulkAdd(
            chosen.map((t, i) => ({
              title: t.title.slice(0, 120),
              date: t.date < today ? today : t.date,
              time: /^\d{2}:\d{2}$/.test(t.time ?? '') ? t.time : undefined,
              done: 0 as const,
              postponeCount: 0,
              source: 'manual' as const,
              createdAt: now + i,
            })),
          )
          setAdded(true)
          toast(`Thêm ${chosen.length} việc vào lịch rồi nè 🗓️`)
        }}
      >
        {added ? '✓ Đã thêm' : `🗓️ Thêm ${pick.filter(Boolean).length} việc`}
      </button>
    </div>
  )
}
