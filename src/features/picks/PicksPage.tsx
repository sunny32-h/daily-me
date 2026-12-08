import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { SubPage, toast } from '../../components/ui'
import Bong from '../../components/Bong'
import { AiError, inCooldown, useHasKey } from '../../lib/ai'
import { useVoice } from '../../lib/useVoice'
import { addToList, fetchBooks, fetchMovies, useBooks, useMovies } from './picks'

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
                <li key={i} className="flex gap-3">
                  <span className="text-2xl">{m.kind === 'series' ? '📺' : '🎞️'}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold leading-snug">{m.title}</p>
                    <p className="text-[12px] text-ink-soft">{[m.kind === 'series' ? 'Phim bộ' : 'Phim lẻ', m.genre, m.rank].filter(Boolean).join(' · ')}</p>
                    <p className="mt-0.5 text-[14px] leading-snug">{m.why}</p>
                  </div>
                  <button className="self-start rounded-full bg-pink-soft px-2.5 py-1 text-xs font-extrabold" onClick={() => add(m.kind, m.title)}>
                    + Muốn xem
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[12px] text-ink-soft">Lấy từ bảng Netflix Top 10 toàn cầu tuần {movies.week.split('-').reverse().join('/')}. Mỗi tuần em chọn lại.</p>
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
                <li key={i} className="flex gap-3">
                  <span className="text-2xl">📖</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold leading-snug">{b.title}</p>
                    {b.author && <p className="text-[12px] text-ink-soft">{b.author}</p>}
                    <p className="mt-0.5 text-[14px] leading-snug">{b.why}</p>
                  </div>
                  <button className="self-start rounded-full bg-pink-soft px-2.5 py-1 text-xs font-extrabold" onClick={() => add('book', b.title)}>
                    + Muốn đọc
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[12px] text-ink-soft">Bông gợi ý theo nhật ký và những gì Bông biết về {v.p}. Tên sách do AI nhớ, có thể lệch chút xíu nha.</p>
          </>
        ) : (
          <p className="py-2 text-center text-sm text-ink-soft">{busyB ? 'Bông đang lục kệ sách…' : 'Bấm Gợi ý khác để xem nha'}</p>
        )}
      </section>
    </SubPage>
  )
}
