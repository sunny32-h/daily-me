import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { Sheet, SubPage, toast } from '../../components/ui'
import Bong from '../../components/Bong'
import { setSetting, NEWS_TOPICS, useSettings } from '../../db/settings'
import { AiError, inCooldown, useHasKey, type Source } from '../../lib/ai'
import { useVoice } from '../../lib/useVoice'
import { fetchNews, fetchStocks, newsFresh, stocksFresh, useNews, useStocks } from './news'
import { Link } from 'react-router-dom'

const oops = (e: unknown) => toast(e instanceof AiError || e instanceof Error ? e.message : 'Em bị lỗi xíu, thử lại nha 🥺')
const TOPIC_ICON: Record<string, string> = {
  'Thời sự Việt Nam': '🇻🇳',
  'Kinh tế & thị trường': '💹',
  'Thế giới': '🌏',
  'Du lịch': '✈️',
  'Công nghệ & giải trí': '🎬',
}

export default function NewsPage() {
  const ready = useHasKey()
  const s = useSettings()
  const v = useVoice()
  const news = useNews()
  const stocks = useStocks()
  const [busyN, setBusyN] = useState(false)
  const [busyS, setBusyS] = useState(false)
  const [editTopics, setEditTopics] = useState(false)
  const codes = s?.stockWatch.join(', ') ?? ''

  const loadNews = (manual = false) => {
    setBusyN(true)
    fetchNews()
      .catch((e) => manual && oops(e))
      .finally(() => setBusyN(false))
  }
  const loadStocks = (manual = false) => {
    setBusyS(true)
    fetchStocks()
      .catch((e) => manual && oops(e))
      .finally(() => setBusyS(false))
  }

  useEffect(() => {
    if (!ready || !s || !navigator.onLine || inCooldown()) return
    if (!newsFresh()) loadNews()
    if (!stocksFresh(codes)) loadStocks()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, !!s, codes])

  if (!ready)
    return (
      <SubPage title="Bản tin sáng ☀️">
        <div className="card flex flex-col items-center px-6 py-7 text-center">
          <Bong pose="reading" size={96} />
          <p className="mt-3 font-extrabold">Đăng nhập là em đọc báo cho {v.p} mỗi sáng nè</p>
          <Link to="/cai-dat" className="btn btn-primary mt-4">
            Mở Cài đặt
          </Link>
        </div>
      </SubPage>
    )

  return (
    <SubPage
      title="Bản tin sáng ☀️"
      right={
        <button className="btn btn-ghost !px-3 !py-1.5 text-sm" onClick={() => setEditTopics(true)}>
          ⚙️ Mảng tin
        </button>
      }
    >
      {/* ---------- Chứng khoán ---------- */}
      <section className="card p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-extrabold">📈 Chứng khoán</h2>
          <button className="text-sm font-bold text-ink-soft disabled:opacity-50" disabled={busyS} onClick={() => loadStocks(true)}>
            {busyS ? 'Đang cập nhật…' : '🔄 Cập nhật'}
          </button>
        </div>
        {stocks ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              {stocks.indexes.map((i) => (
                <div key={i.name} className="rounded-2xl bg-lilac-soft px-3 py-2">
                  <p className="text-[13px] font-bold text-ink-soft">{i.name}</p>
                  <p className="text-xl font-black">{i.value != null ? i.value.toLocaleString('vi', { maximumFractionDigits: 2 }) : '—'}</p>
                  <Pct pct={i.pct} change={i.change} />
                </div>
              ))}
            </div>
            {stocks.stocks.length > 0 && (
              <ul className="mt-3 divide-y divide-line">
                {stocks.stocks.map((x) => (
                  <li key={x.code} className="py-2">
                    <div className="flex items-baseline gap-2">
                      <b className="w-14">{x.code}</b>
                      <span className="flex-1 font-bold">{x.price != null ? `${x.price.toLocaleString('vi')}` : '—'}</span>
                      <Pct pct={x.pct} />
                    </div>
                    {x.note && <p className="mt-0.5 text-[13px] text-ink-soft">{x.note}</p>}
                  </li>
                ))}
              </ul>
            )}
            {stocks.summary && <p className="mt-2 text-[14px]">{stocks.summary}</p>}
            <p className="mt-2 text-[12px] leading-snug text-ink-soft">
              {stocks.asOf ? `Số liệu ${stocks.asOf} · ` : ''}cập nhật lúc {format(stocks.at, 'HH:mm')}. Giá đóng cửa theo ngày (giá cổ phiếu tính bằng nghìn đồng), có thể trễ, chỉ để
              tham khảo. Bông không khuyên mua hay bán đâu nha.
            </p>
          </>
        ) : (
          <p className="py-2 text-center text-sm text-ink-soft">{busyS ? 'Bông đang xem bảng điện…' : 'Bấm Cập nhật để xem nha'}</p>
        )}
        <Watchlist codes={s?.stockWatch ?? []} />
      </section>

      {/* ---------- Tin tức ---------- */}
      {news ? (
        <>
          {news.greeting && (
            <div className="mt-4 flex items-end gap-2">
              <Bong pose="reading" size={56} />
              <p className="card mb-2 flex-1 rounded-[20px] rounded-bl-md px-4 py-3 text-[15px] font-semibold">{news.greeting}</p>
            </div>
          )}
          {news.sections.map((sec) => (
            <section key={sec.topic} className="card mt-4 p-4">
              <h2 className="mb-2 font-extrabold">
                {TOPIC_ICON[sec.topic] ?? '📰'} {sec.topic}
              </h2>
              <ul className="grid gap-3">
                {sec.items.map((it, i) => (
                  <li key={i}>
                    <p className="font-bold leading-snug">{it.title}</p>
                    <p className="mt-0.5 text-[14px] leading-snug">{it.summary}</p>
                    {it.source && (
                      <p className="mt-0.5 text-[12px] text-ink-soft">
                        — {it.link ? <a href={it.link} target="_blank" rel="noreferrer" className="underline">{it.source} ↗</a> : it.source}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <Sources list={news.sources} />
          <p className="mt-2 text-center text-[12px] text-ink-soft">
            Bản tin lúc {format(news.at, 'HH:mm')} ·{' '}
            <button className="font-bold underline" disabled={busyN} onClick={() => loadNews(true)}>
              {busyN ? 'đang soạn lại…' : 'soạn lại'}
            </button>
          </p>
        </>
      ) : (
        <div className="card mt-4 flex flex-col items-center px-6 py-7 text-center">
          <Bong pose={busyN ? 'reading' : 'thinking'} size={88} className="bob" />
          <p className="mt-3 font-extrabold">{busyN ? 'Bông đang đọc báo sáng nay…' : 'Chưa có bản tin hôm nay'}</p>
          {!busyN && (
            <button className="btn btn-primary mt-3" onClick={() => loadNews(true)}>
              ☀️ Soạn bản tin
            </button>
          )}
        </div>
      )}

      <Sheet open={editTopics} onClose={() => setEditTopics(false)} title="Mảng tin buổi sáng">
        <div className="grid gap-1">
          {NEWS_TOPICS.map((t) => {
            const on = s?.newsTopics.includes(t) ?? false
            return (
              <label key={t} className="flex items-center gap-3 py-2">
                <span className="text-xl">{TOPIC_ICON[t]}</span>
                <span className="flex-1">{t}</span>
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-[var(--pink)]"
                  checked={on}
                  onChange={() => {
                    const next = on ? s!.newsTopics.filter((x) => x !== t) : [...s!.newsTopics, t]
                    if (next.length) setSetting('newsTopics', NEWS_TOPICS.filter((x) => next.includes(x)))
                  }}
                />
              </label>
            )
          })}
        </div>
        <p className="mt-2 text-[13px] text-ink-soft">Đổi xong bấm “soạn lại” ở cuối trang để có bản tin mới nha.</p>
      </Sheet>
    </SubPage>
  )
}

function Pct({ pct, change }: { pct?: number; change?: number }) {
  if (pct == null) return <span className="text-[13px] text-ink-soft">—</span>
  const up = pct >= 0
  return (
    <span className={`text-[13px] font-extrabold ${up ? 'text-[#3f9a77]' : 'text-[#d9824f]'}`}>
      {up ? '▲' : '▼'} {change != null ? `${Math.abs(change).toLocaleString('vi', { maximumFractionDigits: 2 })} · ` : ''}
      {Math.abs(pct).toLocaleString('vi', { maximumFractionDigits: 2 })}%
    </span>
  )
}

function Watchlist({ codes }: { codes: string[] }) {
  const [text, setText] = useState('')
  return (
    <div className="mt-3 border-t border-line pt-3">
      <p className="mb-2 text-sm font-bold">Mã mình theo dõi</p>
      <div className="flex flex-wrap gap-1.5">
        {codes.map((c) => (
          <button
            key={c}
            className="rounded-full bg-pink-soft px-3 py-1 text-sm font-extrabold"
            title="Bấm để bỏ"
            onClick={() => setSetting('stockWatch', codes.filter((x) => x !== c))}
          >
            {c} ✕
          </button>
        ))}
        <form
          className="flex gap-1"
          onSubmit={(e) => {
            e.preventDefault()
            const add = text
              .toUpperCase()
              .split(/[\s,]+/)
              .map((x) => x.replace(/[^A-Z0-9]/g, ''))
              .filter((x) => x.length >= 2 && x.length <= 6 && !codes.includes(x))
            if (add.length) setSetting('stockWatch', [...codes, ...add].slice(0, 15))
            setText('')
          }}
        >
          <input
            className="field w-24 !rounded-full !py-1 text-sm uppercase"
            placeholder="FPT…"
            value={text}
            maxLength={30}
            onChange={(e) => setText(e.target.value)}
          />
          <button className="rounded-full bg-lilac-soft px-3 text-sm font-extrabold" disabled={!text.trim()}>
            +
          </button>
        </form>
      </div>
    </div>
  )
}

function Sources({ list }: { list: Source[] }) {
  if (!list.length) return null
  return (
    <details className="mt-4 text-[13px] text-ink-soft">
      <summary className="cursor-pointer font-bold">Nguồn Bông đã đọc ({list.length})</summary>
      <ul className="mt-1 grid gap-1 pl-4">
        {list.map((s) => (
          <li key={s.uri}>
            <a className="underline" href={s.uri} target="_blank" rel="noreferrer">
              {s.title}
            </a>
          </li>
        ))}
      </ul>
    </details>
  )
}
