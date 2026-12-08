import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { SubPage, toast } from '../../components/ui'
import Bong from '../../components/Bong'
import { AiError, inCooldown, useHasKey } from '../../lib/ai'
import { useVoice } from '../../lib/useVoice'
import { addToList, fetchBooks, fetchMovies, fillSummaries, needsSummaries, useBooks, useMovies, type BookPick, type MoviePick } from './picks'

const oops = (e: unknown) => toast(e instanceof AiError || e instanceof Error ? e.message : 'Em bị lỗi xíu, thử lại nha 🥺')

/** Trang "Gợi ý cho mình": phim đang hot (Netflix Top 10) + sách hợp với mình. */
export default function PicksPage() {
  const ready = useHasKey()
  const v = useVoice()
  const movies = useMovies()
  const books = useBooks()
  const [busyM, setBusyM] = useState(false)
  const [busyB, setBusyB] = useState(false)

  const loadMovies = (manual = false) => {
    setBusyM(true)
    fetchMovies()
      .catch((e) => manual && oops(e))
      .finally(() => setBusyM(false))
  }
  const loadBooks = (manual = false) => {
    setBusyB(true)
    fetchBooks()
      .catch((e) => manual && oops(e))
      .finally(() => setBusyB(false))
  }

  useEffect(() => {
    if (!ready || !navigator.onLine || inCooldown()) return
    if (!movies || movies.auto) loadMovies()
    if (!books) loadBooks()
    if ((movies && !movies.auto && needsSummaries(movies)) || (books && needsSummaries(books))) void fillSummaries()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])

  const add = async (type: 'book' | 'movie' | 'series', title: string) =>
    toast((await addToList(type, title)) ? `Em thêm “${title}” vào Sách/Phim rồi nha 📚` : 'Cái này có trong danh sách rồi nè')

  if (!ready)
    return (
      <SubPage title="Gợi ý cho mình 🍿">
        <div className="card flex flex-col items-center px-6 py-7 text-center">
          <Bong pose="reading" size={96} />
          <p className="mt-3 font-extrabold">Đăng nhập là em chọn phim, chọn sách cho {v.p} nè</p>
          <Link to="/cai-dat" className="btn btn-primary mt-4">
            Mở Cài đặt
          </Link>
        </div>
      </SubPage>
    )

  return (
    <SubPage title="Gợi ý cho mình 🍿">
      <section className="card p-4">
        <div className="mb-2 flex items-center gap-2">
          <h2 className="flex-1 font-extrabold">🎬 Phim đang hot</h2>
          <button className="text-sm font-bold text-ink-soft disabled:opacity-50" disabled={busyM} onClick={() => loadMovies(true)}>
            {busyM ? '…' : '🔄 Chọn lại'}
          </button>
        </div>
        {movies ? (
          <>
            <ul className="grid gap-3">
              {movies.picks.map((m, i) => (
                <Item
                  key={i}
                  icon={m.kind === 'series' ? '📺' : '🎞️'}
                  title={m.title}
                  meta={[m.kind === 'series' ? 'Phim bộ' : 'Phim lẻ', m.genre, m.rank].filter(Boolean).join(' · ')}
                  pick={m}
                  btn="+ Muốn xem"
                  onAdd={() => add(m.kind, m.title)}
                />
              ))}
            </ul>
            <p className="mt-3 text-[12px] text-ink-soft">Lấy từ bảng Netflix Top 10 toàn cầu tuần {movies.week.split('-').reverse().join('/')}, tóm tắt tra từ Wikipedia. Mỗi tuần em chọn lại.</p>
          </>
        ) : (
          <p className="py-2 text-center text-sm text-ink-soft">{busyM ? 'Bông đang lướt bảng phim hot…' : 'Bấm Chọn lại để xem nha'}</p>
        )}
      </section>

      <section className="card mt-4 p-4">
        <div className="mb-2 flex items-center gap-2">
          <h2 className="flex-1 font-extrabold">📚 Sách hợp với {v.p}</h2>
          <button className="text-sm font-bold text-ink-soft disabled:opacity-50" disabled={busyB} onClick={() => loadBooks(true)}>
            {busyB ? '…' : '🔄 Gợi ý khác'}
          </button>
        </div>
        {books ? (
          <>
            {books.about && (
              <div className="mb-3 flex items-end gap-2">
                <Bong pose="reading" size={44} />
                <p className="flex-1 rounded-[18px] rounded-bl-md bg-lilac-soft px-3 py-2 text-[14px] leading-snug">{books.about}</p>
              </div>
            )}
            <ul className="grid gap-3">
              {books.picks.map((b, i) => (
                <Item
                  key={i}
                  icon="📖"
                  title={b.title}
                  meta={[b.original && b.original !== b.title ? b.original : '', b.author, b.year].filter(Boolean).join(' · ')}
                  pick={b}
                  btn="+ Muốn đọc"
                  onAdd={() => add('book', b.title)}
                />
              ))}
            </ul>
            <p className="mt-3 text-[12px] text-ink-soft">Bông gợi ý theo nhật ký và những gì Bông biết về {v.p}. Cuốn nào cũng được tra trên Wikipedia / Open Library, tóm tắt lấy từ đó.</p>
          </>
        ) : (
          <p className="py-2 text-center text-sm text-ink-soft">{busyB ? 'Bông đang lục kệ sách…' : 'Bấm Gợi ý khác để xem nha'}</p>
        )}
      </section>
    </SubPage>
  )
}

/** 1 dòng gợi ý: ảnh bìa/poster, tên, tóm tắt nội dung, vì sao hợp, nguồn. */
function Item({ icon, title, meta, pick, btn, onAdd }: { icon: string; title: string; meta: string; pick: MoviePick | BookPick; btn: string; onAdd: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <li className="flex gap-3">
      {pick.image ? (
        <img src={pick.image} alt="" loading="lazy" className="h-[84px] w-[58px] shrink-0 rounded-lg object-cover shadow-sm" />
      ) : (
        <span className="flex h-[84px] w-[58px] shrink-0 items-center justify-center rounded-lg bg-pink-soft text-2xl">{icon}</span>
      )}
      <div className="min-w-0 flex-1">
        <p className="font-bold leading-snug">{title}</p>
        {meta && <p className="text-[12px] text-ink-soft">{meta}</p>}
        {pick.summary ? (
          <p className={`mt-1 text-[14px] leading-snug ${open ? '' : 'line-clamp-3'}`} onClick={() => setOpen((x) => !x)}>
            <span className="font-bold">Nội dung: </span>
            {pick.summary}
          </p>
        ) : (
          <p className="mt-1 text-[13px] text-ink-soft">Em chưa tra được tóm tắt cho phim này.</p>
        )}
        <p className="mt-1 text-[14px] leading-snug">🐰 {pick.why}</p>
        <div className="mt-1.5 flex items-center gap-3">
          <button className="rounded-full bg-pink-soft px-2.5 py-1 text-xs font-extrabold" onClick={onAdd}>
            {btn}
          </button>
          {pick.url && (
            <a href={pick.url} target="_blank" rel="noreferrer" className="text-[12px] text-ink-soft underline">
              {pick.source} ↗
            </a>
          )}
        </div>
      </div>
    </li>
  )
}
