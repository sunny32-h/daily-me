/** Bản tin sáng + chứng khoán: Bông dùng Gemini tra Google rồi tóm tắt. Lưu lại cả ngày để đỡ tốn lượt. */
import { useSyncExternalStore } from 'react'
import { loadSettings } from '../../db/settings'
import { askWithSearch, parseJson, type Source } from '../../lib/ai'
import { voiceOf } from '../../lib/bong'
import { prettyDate, todayKey } from '../../lib/date'

export interface NewsItem {
  title: string
  summary: string
  source?: string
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

let newsRun: Promise<News> | null = null
export function fetchNews(): Promise<News> {
  newsRun ??= (async () => {
    try {
      const s = await loadSettings()
      const v = voiceOf(s)
      const sys = `Em là Bông, cô thỏ nhỏ trong app Daily Me, xưng "em", gọi người dùng là "${v.you}".
Nhiệm vụ: soạn BẢN TIN BUỔI SÁNG ngày ${prettyDate(todayKey())} bằng tiếng Việt. Dùng Google Search để lấy tin MỚI NHẤT (trong khoảng 24–48 giờ qua), ưu tiên báo Việt Nam uy tín.
Mảng tin: ${s.newsTopics.join(', ')}.
Mỗi mảng 2–3 tin quan trọng nhất. Mỗi tin: tiêu đề ngắn gọn + tóm tắt 1–2 câu trung lập, dễ hiểu + tên báo nguồn.
Không bịa tin; không chắc thì bỏ. Không đưa tin quá ghê rợn chi tiết.
Chỉ trả về đúng một khối JSON (không viết gì thêm):
{"greeting":"1 câu chào buổi sáng dễ thương của Bông","sections":[{"topic":"tên mảng","items":[{"title":"...","summary":"...","source":"VnExpress"}]}]}`
      const { text, sources } = await askWithSearch(sys, 'Bông soạn bản tin sáng nay cho mình nha')
      const j = parseJson<Omit<News, 'sources' | 'at'>>(text)
      if (!j?.sections?.length) throw new Error('Em đọc tin chưa ra, thử lại xíu nha 🥺')
      const news: News = { ...j, sources: sources.slice(0, 12), at: Date.now() }
      sweep()
      save(NEWS_KEY(), news)
      return news
    } finally {
      newsRun = null
    }
  })()
  return newsRun
}

let stockRun: Promise<Stocks> | null = null
export function fetchStocks(): Promise<Stocks> {
  stockRun ??= (async () => {
    try {
      const s = await loadSettings()
      const codes = s.stockWatch.join(', ')
      const sys = `Nhiệm vụ: dùng Google Search lấy số liệu chứng khoán Việt Nam MỚI NHẤT (phiên gần nhất).
Cần: VN-Index và HNX-Index (điểm, thay đổi điểm, % thay đổi)${codes ? `, và các mã cổ phiếu: ${codes} (giá gần nhất tính bằng nghìn đồng, % thay đổi, 1 câu tin đáng chú ý gần đây nếu có)` : ''}.
Ghi rõ số liệu của phiên/ngày nào. Không bịa số; không tìm thấy thì để null.
TUYỆT ĐỐI không khuyến nghị mua/bán/nắm giữ, không dự đoán giá, không nói "nên".
Chỉ trả về đúng một khối JSON:
{"asOf":"phiên ngày dd/mm/yyyy","summary":"1–2 câu tóm tắt thị trường trung lập","indexes":[{"name":"VN-Index","value":1234.56,"change":-3.21,"pct":-0.26}],"stocks":[{"code":"FPT","price":120.5,"pct":1.2,"note":"..."}]}`
      const { text, sources } = await askWithSearch(sys, 'Cập nhật chứng khoán giúp mình')
      const j = parseJson<Omit<Stocks, 'sources' | 'at' | 'codes'>>(text)
      if (!j?.indexes) throw new Error('Em chưa lấy được số liệu, thử lại xíu nha 🥺')
      const st: Stocks = { ...j, stocks: j.stocks ?? [], sources: sources.slice(0, 8), at: Date.now(), codes }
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
