/** Gợi ý phim (từ Netflix Top 10 tuần này) + sách, Bông chọn theo những gì Bông biết về mình. Lưu theo tuần. */
import { useSyncExternalStore } from 'react'
import { startOfWeek } from 'date-fns'
import { db } from '../../db/db'
import { loadSettings } from '../../db/settings'
import { ask, fetchFeed, parseJson } from '../../lib/ai'
import { toKey } from '../../lib/date'
import { chatContext, persona } from '../bong/context'
import { lookupBook, lookupFilm, type Found } from './lookup'

interface Ref {
  /** Tóm tắt nội dung (Bông viết lại từ Wikipedia / Open Library) */
  summary?: string
  image?: string
  url?: string
  source?: string
  /** Đoạn trích gốc, giữ lại khi chưa viết được tóm tắt để lần sau viết tiếp */
  ext?: string
}
export interface MoviePick extends Ref {
  title: string
  kind: 'movie' | 'series'
  genre?: string
  why: string
  rank?: string
}
export interface BookPick extends Ref {
  title: string
  original?: string
  author?: string
  year?: number
  why: string
}
export interface Movies {
  week: string
  picks: MoviePick[]
  at: number
  /** true = Bông chưa chọn được, đang hiện tạm top đầu bảng */
  auto?: boolean
}
export interface Books {
  about?: string
  picks: BookPick[]
  at: number
}

const weekKey = () => toKey(startOfWeek(new Date(), { weekStartsOn: 1 }))
const MOVIE_KEY = () => `dm-picks2-movies-${weekKey()}`
const BOOK_KEY = () => `dm-picks4-books-${weekKey()}`
// dọn bản gợi ý cũ (chưa tra Wikipedia)
for (const k of Object.keys(localStorage)) if (k.startsWith('dm-picks-') || k.startsWith('dm-picks2-books-') || k.startsWith('dm-picks3-books-')) localStorage.removeItem(k)

/* ---- lưu tạm + báo giao diện ---- */
const subs = new Set<() => void>()
function read<T>(k: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(k) ?? 'null')
  } catch {
    return null
  }
}
let movieSnap: Movies | null = read(MOVIE_KEY())
let bookSnap: Books | null = read(BOOK_KEY())
function save(k: string, v: unknown) {
  for (const old of Object.keys(localStorage))
    if (old.startsWith(k.replace(/\d{4}-\d{2}-\d{2}$/, '')) && old !== k) localStorage.removeItem(old)
  localStorage.setItem(k, JSON.stringify(v))
  movieSnap = read(MOVIE_KEY())
  bookSnap = read(BOOK_KEY())
  subs.forEach((f) => f())
}
const sub = (cb: () => void) => {
  subs.add(cb)
  return () => subs.delete(cb)
}
export const useMovies = () => useSyncExternalStore(sub, () => movieSnap)
export const useBooks = () => useSyncExternalStore(sub, () => bookSnap)

/** Những gì mình đã có trong mục Sách/Phim (để Bông không gợi ý trùng, và hiểu gu). */
async function mediaTaste() {
  const all = await db.media.toArray()
  const line = (t: string) =>
    all
      .filter((m) => (t === 'book' ? m.type === 'book' : m.type !== 'book'))
      .map((m) => `${m.title} (${m.status === 'done' ? `đã xong${m.rating ? `, ${m.rating}★` : ''}` : m.status === 'doing' ? 'đang dở' : 'muốn'})`)
      .slice(-40)
      .join('; ')
  return { books: line('book') || '(chưa có)', films: line('film') || '(chưa có)' }
}

/** Bông viết lại tóm tắt tiếng Việt CHỈ từ đoạn tra được (không bịa). */
async function summarize(items: { name: string; f: Found }[], what: string): Promise<string[]> {
  if (!items.length) return []
  const sys = `Viết tóm tắt nội dung ${what} bằng tiếng Việt, mỗi cái 2 câu ngắn, dễ hiểu, KHÔNG tiết lộ kết thúc.
CHỈ dùng thông tin trong đoạn trích được đưa (từ Wikipedia/Open Library). Ưu tiên kể nội dung câu chuyện (nhân vật chính, chuyện gì xảy ra, chủ đề) hơn là năm xuất bản hay giải thưởng; đoạn trích có phần tiếng Anh thì dịch ý sang tiếng Việt. Đoạn trích ít thông tin thì viết ngắn đúng những gì có, không thêm thắt.
Chỉ trả về JSON: {"s":["tóm tắt 1","tóm tắt 2",...]} đúng thứ tự.`
  const text = items.map((x, i) => `[${i}] ${x.name}\n${x.f.extract}`).join('\n\n')
  try {
    return parseJson<{ s: string[] }>(await ask(sys, [{ role: 'user', text }], { json: true, temperature: 0.3 }))?.s ?? []
  } catch {
    return []
  }
}

let movieRun: Promise<Movies> | null = null
export function fetchMovies(): Promise<Movies> {
  movieRun ??= (async () => {
    try {
      const tsv = await fetchFeed('https://www.netflix.com/tudum/top10/data/all-weeks-global.tsv')
      const rows = tsv.split('\n').slice(1).map((l) => l.split('\t'))
      const week = rows[0]?.[0]
      const top = rows.filter((r) => r[0] === week && r[3])
      if (!top.length) throw new Error('Em chưa lấy được bảng phim hot, lát thử lại nha 🥺')
      const cat = (c: string) =>
        c.startsWith('Films') ? `phim lẻ ${c.includes('Non') ? 'không nói tiếng Anh' : 'tiếng Anh'}` : `phim bộ ${c.includes('Non') ? 'không nói tiếng Anh' : 'tiếng Anh'}`
      const list = top.map((r) => `- ${r[3]}${r[4] && r[4] !== 'N/A' ? ` [${r[4]}]` : ''} — ${cat(r[1])}, hạng ${r[2]}`).join('\n')

      const s = await loadSettings()
      const taste = await mediaTaste()
      const sys = `${persona(s)}

Nhiệm vụ: từ BẢNG NETFLIX TOP 10 TOÀN CẦU tuần ${week} bên dưới, chọn 6 phim hợp với người dùng nhất (trộn phim lẻ và phim bộ).
CHỈ được chọn tên có trong bảng, giữ nguyên tên gốc. Bỏ phim đã xem. Không chọn phim quá ghê rợn nếu người dùng đang mệt/buồn.
Mỗi phim: thể loại ngắn (tiếng Việt) + 1 câu vì sao hợp (dựa vào dữ liệu/gu của người dùng, giọng Bông).
Chỉ trả về JSON: {"picks":[{"title":"...","kind":"movie|series","genre":"...","why":"...","rank":"hạng 1 phim bộ tiếng Anh"}]}

Phim/sách người dùng đã có: ${taste.films}

Dữ liệu người dùng:
${await chatContext(s)}`
      let picks: MoviePick[] = []
      try {
        picks = parseJson<{ picks: MoviePick[] }>(await ask(sys, [{ role: 'user', text: list }], { json: true, temperature: 0.6 }))?.picks ?? []
      } catch {
        picks = []
      }
      picks = picks.map((p) => ({ ...p, title: p.title.replace(/\s*\[[^\]]*\]\s*$/, '') }))
      const auto = !picks.length
      if (auto)
        picks = top
          .filter((r) => r[2] === '1' || r[2] === '2')
          .map((r) => ({ title: r[3], kind: r[1].startsWith('Films') ? 'movie' : 'series', why: `Đang hạng ${r[2]} ${cat(r[1])} trên Netflix tuần này.` }))
      // Tra Wikipedia từng phim → tóm tắt nội dung thật + poster
      const found = await Promise.all(picks.map((p) => lookupFilm(p.title, p.kind).catch(() => null)))
      const withF = picks.map((p, i) => ({ p, f: found[i] })).filter((x): x is { p: MoviePick; f: Found } => !!x.f)
      const sums = await summarize(withF.map((x) => ({ name: x.p.title, f: x.f })), 'phim')
      withF.forEach((x, i) =>
        Object.assign(x.p, { summary: sums[i], ext: sums[i] ? undefined : x.f.extract, image: x.f.image, url: x.f.url, source: x.f.source }),
      )
      const m: Movies = { week, picks, at: Date.now(), auto }
      save(MOVIE_KEY(), m)
      return m
    } finally {
      movieRun = null
    }
  })()
  return movieRun
}

let bookRun: Promise<Books> | null = null
export function fetchBooks(): Promise<Books> {
  bookRun ??= (async () => {
    try {
      const s = await loadSettings()
      const taste = await mediaTaste()
      const prev = read<Books>(BOOK_KEY())?.picks.map((b) => b.title).join('; ')
      const sys = `${persona(s)}

Nhiệm vụ: Bông tự nhận xét ngắn về người dùng dựa vào dữ liệu (2–3 câu, dịu dàng, không phán xét: dạo này thế nào, cần gì), rồi đề xuất 8 cuốn sách hợp với người dùng lúc này.
Chỉ đề xuất sách NỔI TIẾNG, CÓ THẬT (app sẽ tra Wikipedia để kiểm tra, sách không có thật sẽ bị loại), ưu tiên sách đã có bản tiếng Việt.
Mỗi cuốn ghi: "title" = tên bản tiếng Việt (đúng tên phát hành ở Việt Nam, nếu là sách Việt thì tên gốc), "original" = tên gốc tiếng Anh/ngôn ngữ gốc (nếu là sách dịch), "author" = tác giả, "why" = 1 câu vì sao hợp.
Không đề xuất sách đã đọc${prev ? `, và khác các cuốn: ${prev}` : ''}. Trộn thể loại. Không đề xuất sách ăn kiêng / giảm cân.
Chỉ trả về JSON: {"about":"Em thấy dạo này...","picks":[{"title":"...","original":"...","author":"...","why":"..."}]}

Sách người dùng đã có: ${taste.books}

Dữ liệu người dùng:
${await chatContext(s)}`
      const j = parseJson<{ about?: string; picks?: BookPick[] }>(await ask(sys, [{ role: 'user', text: 'Bông gợi ý sách cho mình nha' }], { json: true, temperature: 0.8 }))
      if (!j?.picks?.length) throw new Error('Em nghĩ chưa ra, thử lại xíu nha 🥺')

      // Tra từng cuốn: chỉ giữ cuốn tìm thấy trên Wikipedia / Open Library
      const found = await Promise.all(j.picks.slice(0, 8).map((p) => lookupBook(p.title, p.original, p.author).catch(() => null)))
      const ok = j.picks
        .slice(0, 8)
        .map((p, i) => ({ p, f: found[i] }))
        .filter((x): x is { p: BookPick; f: Found } => !!x.f)
        .slice(0, 5)
      if (!ok.length) throw new Error('Em tra chưa ra cuốn nào chắc chắn có thật, bấm Gợi ý khác giúp em nha 🥺')
      const sums = await summarize(ok.map((x) => ({ name: `${x.p.title}${x.p.author ? ` – ${x.p.author}` : ''}`, f: x.f })), 'sách')
      const picks: BookPick[] = ok.map((x, i) => ({
        ...x.p,
        year: x.f.year,
        summary: sums[i],
        ext: sums[i] ? undefined : x.f.extract,
        image: x.f.image,
        url: x.f.url,
        source: x.f.source,
      }))
      const b: Books = { about: j.about, picks, at: Date.now() }
      save(BOOK_KEY(), b)
      return b
    } finally {
      bookRun = null
    }
  })()
  return bookRun
}

/** Lần trước AI bận nên chưa có tóm tắt → viết bù từ đoạn trích đã lưu (không cần tra lại). */
let fillRun = false
export async function fillSummaries() {
  if (fillRun) return
  fillRun = true
  try {
    for (const [k, what] of [
      [MOVIE_KEY(), 'phim'],
      [BOOK_KEY(), 'sách'],
    ] as const) {
      const d = read<Movies | Books>(k)
      const need = (d?.picks ?? []).filter((p: Ref & { title: string }) => p.ext && !p.summary) as (Ref & { title: string })[]
      if (!d || !need.length) continue
      const sums = await summarize(
        need.map((p) => ({ name: p.title, f: { title: p.title, extract: p.ext!, url: '', source: 'Wikipedia' } })),
        what,
      )
      if (!sums.length) return
      need.forEach((p, i) => sums[i] && Object.assign(p, { summary: sums[i], ext: undefined }))
      save(k, d)
    }
  } finally {
    fillRun = false
  }
}

export const needsSummaries = (d: Movies | Books | null) => !!d?.picks.some((p: Ref) => p.ext && !p.summary)

/** Thêm vào mục Sách/Phim với trạng thái "muốn". */
export async function addToList(type: 'book' | 'movie' | 'series', title: string) {
  const dup = await db.media.filter((m) => m.title.toLowerCase() === title.toLowerCase()).first()
  if (dup) return false
  await db.media.add({ type, title, status: 'want', createdAt: Date.now() })
  return true
}
