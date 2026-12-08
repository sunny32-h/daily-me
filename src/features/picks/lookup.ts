/**
 * Tra cứu sách/phim CÓ THẬT trên Wikipedia (tiếng Việt, tiếng Anh) và Open Library.
 * Các trang này cho app gọi thẳng (không cần key), trả về tên chuẩn, tóm tắt, ảnh bìa và link.
 */
export interface Found {
  title: string
  extract: string
  image?: string
  url: string
  source: 'Wikipedia' | 'Open Library'
  year?: number
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !['the', 'a', 'an', 'of', 'la', 'va', 'cua'].includes(w))

/** Tên trang có khớp tên cần tìm không (ít nhất 70% chữ quan trọng trùng nhau). */
function sameTitle(want: string, got: string) {
  const w = norm(want)
  const g = new Set(norm(got))
  if (!w.length) return false
  return w.filter((x) => g.has(x)).length / w.length >= 0.7
}

async function getJson<T>(url: string): Promise<T | null> {
  try {
    // Wikipedia muốn biết app nào gọi; Open Library thì không cho gửi thêm header lạ (lỗi CORS).
    const wikiHost = url.includes('wikipedia.org')
    const r = await fetch(url, wikiHost ? { headers: { 'Api-User-Agent': 'DailyMe/1.0 (personal app)' } } : undefined)
    return r.ok ? ((await r.json()) as T) : null
  } catch {
    return null
  }
}

/** Tìm trên Wikipedia ngôn ngữ `lang`. `kind` là chữ gợi ý loại trang (tiểu thuyết, phim…). */
async function wiki(lang: 'vi' | 'en', title: string, hint: string, kinds: RegExp, reject?: RegExp): Promise<Found | null> {
  const q = encodeURIComponent(`${title} ${hint}`.trim())
  const s = await getJson<{ query?: { search?: { title: string }[] } }>(
    `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${q}&srlimit=4&format=json&origin=*`,
  )
  for (const hit of s?.query?.search ?? []) {
    if (!sameTitle(title, hit.title)) continue
    if (reject?.test(hit.title)) continue
    const p = await getJson<{
      title: string
      extract?: string
      description?: string
      thumbnail?: { source: string }
      content_urls?: { desktop?: { page?: string } }
      type?: string
    }>(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(hit.title.replace(/ /g, '_'))}`)
    if (!p?.extract || p.type === 'disambiguation') continue
    if (!kinds.test(`${p.description ?? ''} ${p.extract.slice(0, 300)}`)) continue
    if (reject?.test(p.description ?? '')) continue
    return {
      title: p.title,
      extract: p.extract.slice(0, 900),
      image: p.thumbnail?.source,
      url: p.content_urls?.desktop?.page ?? `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(hit.title)}`,
      source: 'Wikipedia',
    }
  }
  return null
}

const BOOK_KINDS = /tiểu thuyết|truyện|sách|tác phẩm|tản văn|tập|hồi ký|novel|book|memoir|essay|non-fiction|nonfiction|story|stories|manga|written/i
/** Đang tìm sách thì bỏ qua trang phim chuyển thể cùng tên. */
const NOT_BOOK = /\b(film|movie|TV series|television|miniseries)\b|\(phim|phim truyền hình|phim điện ảnh/i
const FILM_KINDS = /phim|film|movie|series|television|tv|show|documentary|animated|anime|reality|miniseries|drama|sitcom/i

/** Sách: thử Wikipedia tiếng Việt → tiếng Anh → Open Library. */
export async function lookupBook(titleVi: string, original: string | undefined, author: string | undefined): Promise<Found | null> {
  const a = author ?? ''
  const vi = await wiki('vi', titleVi, a, BOOK_KINDS, NOT_BOOK)
  if (vi) return withEnglish(vi)
  return (
    (original ? await wiki('en', original, a, BOOK_KINDS, NOT_BOOK) : null) ??
    (await wiki('en', titleVi, a, BOOK_KINDS, NOT_BOOK)) ??
    (await openLibrary(original || titleVi, author))
  )
}

/** Trang tiếng Việt thường chỉ ghi tác giả, năm xuất bản. Lấy thêm phần giới thiệu ở trang tiếng Anh
 *  (cùng một bài, nối qua liên kết ngôn ngữ của Wikipedia) để tóm tắt có cả nội dung truyện. */
async function withEnglish(f: Found): Promise<Found> {
  if (f.source !== 'Wikipedia' || !f.url.includes('vi.wikipedia.org') || f.extract.length > 500) return f
  const t = decodeURIComponent(f.url.split('/wiki/')[1] ?? '')
  const d = await getJson<{ query?: { pages?: Record<string, { langlinks?: { '*': string }[] }> } }>(
    `https://vi.wikipedia.org/w/api.php?action=query&prop=langlinks&lllang=en&titles=${encodeURIComponent(t)}&format=json&origin=*`,
  )
  const en = Object.values(d?.query?.pages ?? {})[0]?.langlinks?.[0]?.['*']
  if (!en) return f
  const sum = await getJson<{ extract?: string }>(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(en.replace(/ /g, '_'))}`)
  return sum?.extract ? { ...f, extract: `${f.extract}\n(English) ${sum.extract}` } : f
}

async function openLibrary(title: string, author?: string): Promise<Found | null> {
  const q = new URLSearchParams({ title, limit: '3', fields: 'title,author_name,first_publish_year,key,cover_i' })
  if (author) q.set('author', author)
  const d = await getJson<{ docs?: { title: string; author_name?: string[]; first_publish_year?: number; key: string; cover_i?: number }[] }>(
    `https://openlibrary.org/search.json?${q}`,
  )
  const hit = d?.docs?.find((x) => sameTitle(title, x.title))
  if (!hit) return null
  return {
    title: hit.title,
    extract: `${hit.title}${hit.author_name?.length ? ` của ${hit.author_name.join(', ')}` : ''}${hit.first_publish_year ? `, xuất bản lần đầu năm ${hit.first_publish_year}` : ''}.`,
    image: hit.cover_i ? `https://covers.openlibrary.org/b/id/${hit.cover_i}-M.jpg` : undefined,
    url: `https://openlibrary.org${hit.key}`,
    source: 'Open Library',
    year: hit.first_publish_year,
  }
}

/** Phim/phim bộ trên Netflix: Wikipedia tiếng Anh (Netflix ghi tên tiếng Anh), rồi tiếng Việt. */
export async function lookupFilm(title: string, kind: 'movie' | 'series'): Promise<Found | null> {
  const hint = kind === 'series' ? 'TV series Netflix' : 'film'
  return (
    (await wiki('en', title, hint, FILM_KINDS)) ??
    (await wiki('en', title, 'Netflix', FILM_KINDS)) ??
    (await wiki('vi', title, kind === 'series' ? 'phim truyền hình' : 'phim', FILM_KINDS))
  )
}
