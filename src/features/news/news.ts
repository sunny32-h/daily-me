/** Bản tin sáng + chứng khoán: máy chủ lấy tin VnExpress + giá VNDirect, Bông (Gemini) đọc rồi tóm tắt. Lưu lại để đỡ tốn lượt. */
import { useSyncExternalStore } from 'react'
import { loadSettings } from '../../db/settings'
import { ask, fetchFeed, parseJson, type Source } from '../../lib/ai'
import { voiceOf } from '../../lib/bong'
import { prettyDate, todayKey } from '../../lib/date'

export interface NewsItem {
  title: string
  summary: string
  source?: string
  link?: string
}
export interface News {
  greeting?: string
  sections: { topic: string; items: NewsItem[] }[]
  sources: Source[]
  at: number
}
export interface Stocks {
  asOf?: string
  summary?: string
  indexes: { name: string; value?: number; change?: number; pct?: number }[]
  stocks: { code: string; price?: number; pct?: number; note?: string }[]
  sources: Source[]
  at: number
  codes: string
}

const NEWS_KEY = () => `dm-news-${todayKey()}`
const STOCK_KEY = 'dm-stocks'

/* ---- lưu tạm + báo cho giao diện khi có bản mới ---- */
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())
function read<T>(k: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(k) ?? 'null')
  } catch {
    return null
  }
}
let newsSnap: News | null = read(NEWS_KEY())
let stockSnap: Stocks | null = read(STOCK_KEY)
function save(k: string, v: unknown) {
  localStorage.setItem(k, JSON.stringify(v))
  newsSnap = read(NEWS_KEY())
  stockSnap = read(STOCK_KEY)
  emit()
}
const sub = (cb: () => void) => {
  subs.add(cb)
  return () => subs.delete(cb)
}
export const useNews = () => useSyncExternalStore(sub, () => newsSnap)
export const useStocks = () => useSyncExternalStore(sub, () => stockSnap)

/** Dọn bản tin các ngày trước. */
function sweep() {
  for (const k of Object.keys(localStorage)) if (k.startsWith('dm-news-') && k !== NEWS_KEY()) localStorage.removeItem(k)
}

/* ---- Tin: mỗi mảng lấy từ chuyên mục RSS của VnExpress ---- */
const FEEDS: Record<string, string[]> = {
  'Thời sự Việt Nam': ['thoi-su'],
  'Kinh tế & thị trường': ['kinh-doanh'],
  'Thế giới': ['the-gioi'],
  'Du lịch': ['du-lich'],
  'Công nghệ & giải trí': ['khoa-hoc-cong-nghe', 'giai-tri'],
}
interface RawItem {
  title: string
  desc: string
  link: string
  at: number
}
async function readFeed(slug: string, take: number): Promise<RawItem[]> {
  const xml = await fetchFeed(`https://vnexpress.net/rss/${slug}.rss`)
  const doc = new DOMParser().parseFromString(xml, 'text/xml')
  const strip = (h: string) => new DOMParser().parseFromString(h, 'text/html').body.textContent?.trim() ?? ''
  return [...doc.querySelectorAll('item')]
    .map((it) => ({
      title: it.querySelector('title')?.textContent?.trim() ?? '',
      desc: strip(it.querySelector('description')?.textContent ?? ''),
      link: it.querySelector('link')?.textContent?.trim() ?? '',
      at: Date.parse(it.querySelector('pubDate')?.textContent ?? '') || 0,
    }))
    .filter((x) => x.title && x.link)
    .sort((x, y) => y.at - x.at)
    .slice(0, take)
}

let newsRun: Promise<News> | null = null
export function fetchNews(): Promise<News> {
  newsRun ??= (async () => {
    try {
      const s = await loadSettings()
      const v = voiceOf(s)
      const topics = s.newsTopics.filter((t) => FEEDS[t])
      const raw = await Promise.all(
        topics.map(async (t) => ({ topic: t, items: (await Promise.all(FEEDS[t].map((f) => readFeed(f, 10).catch(() => [])))).flat() })),
      )
      const all: RawItem[] = []
      const listing = raw
        .map((r) => `## ${r.topic}\n` + r.items.map((it) => `[${all.push(it) - 1}] ${it.title} — ${it.desc.slice(0, 220)}`).join('\n'))
        .join('\n\n')
      if (!all.length) throw new Error('Em chưa lấy được tin, lát thử lại nha 🥺')

      let j: { greeting?: string; sections?: { topic: string; items: { id: number; title: string; summary: string }[] }[] } | null = null
      try {
        const sys = `Em là Bông, cô thỏ nhỏ trong app Daily Me, xưng "em", gọi người dùng là "${v.you}".
Soạn BẢN TIN BUỔI SÁNG ngày ${prettyDate(todayKey())} từ danh sách tin VnExpress bên dưới (mỗi tin có số [id]).
Mỗi mảng chọn 2–3 tin quan trọng, hữu ích nhất. Mỗi tin: tiêu đề ngắn gọn + tóm tắt 1–2 câu trung lập, dễ hiểu, CHỈ dựa vào nội dung được đưa, không thêm chi tiết.
Bỏ qua tin quá ghê rợn. Giữ đúng tên mảng.
Chỉ trả về đúng một khối JSON:
{"greeting":"1 câu chào buổi sáng dễ thương của Bông","sections":[{"topic":"tên mảng","items":[{"id":0,"title":"...","summary":"..."}]}]}`
        j = parseJson(await ask(sys, [{ role: 'user', text: listing }], { json: true, temperature: 0.4 }))
      } catch {
        j = null // AI bận → vẫn hiện tiêu đề gốc
      }
      const sections = j?.sections?.length
        ? j.sections.map((sec) => ({
            topic: sec.topic,
            items: (sec.items ?? []).map((it) => ({ title: it.title, summary: it.summary, source: 'VnExpress', link: all[it.id]?.link })),
          }))
        : raw.map((r) => ({ topic: r.topic, items: r.items.slice(0, 3).map((it) => ({ title: it.title, summary: it.desc, source: 'VnExpress', link: it.link })) }))
      const sources: Source[] = sections.flatMap((sec) => sec.items.filter((i) => i.link).map((i) => ({ title: i.title, uri: i.link! })))
      const news: News = { greeting: j?.greeting, sections, sources: sources.slice(0, 15), at: Date.now() }
      sweep()
      save(NEWS_KEY(), news)
      return news
    } finally {
      newsRun = null
    }
  })()
  return newsRun
}

/* ---- Chứng khoán: giá đóng cửa theo ngày từ VNDirect (số liệu thật, không qua AI) ---- */
async function bars(symbol: string) {
  const to = Math.floor(Date.now() / 1000)
  const txt = await fetchFeed(`https://dchart-api.vndirect.com.vn/dchart/history?resolution=D&symbol=${encodeURIComponent(symbol)}&from=${to - 20 * 86400}&to=${to}`)
  const d = JSON.parse(txt) as { t?: number[]; c?: number[] }
  const c = d.c ?? []
  if (c.length < 2) return null
  const last = c[c.length - 1]
  const prev = c[c.length - 2]
  return { value: last, change: +(last - prev).toFixed(2), pct: +(((last - prev) / prev) * 100).toFixed(2), t: d.t![d.t!.length - 1] }
}

let stockRun: Promise<Stocks> | null = null
export function fetchStocks(): Promise<Stocks> {
  stockRun ??= (async () => {
    try {
      const s = await loadSettings()
      const codes = s.stockWatch.join(', ')
      const [vn, hnx, ...rest] = await Promise.all([bars('VNINDEX'), bars('HNX'), ...s.stockWatch.map((c) => bars(c).catch(() => null))])
      if (!vn && !hnx) throw new Error('Em chưa lấy được số liệu, thử lại xíu nha 🥺')
      const indexes = [
        { name: 'VN-Index', ...(vn ?? {}) },
        { name: 'HNX-Index', ...(hnx ?? {}) },
      ]
      const stocks = s.stockWatch.map((code, i) => ({ code, price: rest[i]?.value, pct: rest[i]?.pct }))
      const t = vn?.t ?? hnx?.t
      const asOf = t ? `phiên ${new Date(t * 1000).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}` : undefined
      const summary = vn
        ? `VN-Index ${vn.change >= 0 ? 'tăng' : 'giảm'} ${Math.abs(vn.change).toLocaleString('vi')} điểm (${Math.abs(vn.pct).toLocaleString('vi')}%), đóng cửa ở ${vn.value.toLocaleString('vi')} điểm.`
        : undefined
      const st: Stocks = {
        asOf,
        summary,
        indexes,
        stocks,
        sources: [{ title: 'Số liệu VNDirect', uri: 'https://dstock.vndirect.com.vn' }],
        at: Date.now(),
        codes,
      }
      save(STOCK_KEY, st)
      return st
    } finally {
      stockRun = null
    }
  })()
  return stockRun
}

/** Bản tin hôm nay đã có chưa / chứng khoán còn mới không (cũ hơn 3 tiếng hoặc đổi danh sách mã thì lấy lại). */
export function newsFresh() {
  return !!read<News>(NEWS_KEY())
}
export function stocksFresh(codes: string) {
  const st = read<Stocks>(STOCK_KEY)
  return !!st && st.codes === codes && Date.now() - st.at < 3 * 3600_000
}
