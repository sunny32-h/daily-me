import { Link } from 'react-router-dom'
import { PageTitle, toast } from '../../components/ui'
import Bong from '../../components/Bong'
import Emo from '../../components/Emo'
import { useVoice } from '../../lib/useVoice'

interface Tile {
  icon: string
  label: string
  to?: string
  batch?: number
}

const groups: { title: string; tiles: Tile[] }[] = [
  {
    title: 'Bản thân',
    tiles: [
      { icon: '🩺', label: 'Sức khoẻ', to: '/suc-khoe' },
      { icon: '🏋️', label: 'Gym', to: '/gym' },
      { icon: '🍽️', label: 'Ăn uống', to: '/an-uong' },
      { icon: '🌸', label: 'Kinh nguyệt', to: '/kinh-nguyet' },
      { icon: '👗', label: 'Body diary', to: '/body-diary' },
      { icon: '🛁', label: 'Self-care', to: '/self-care' },
    ],
  },
  {
    title: 'Cuộc sống',
    tiles: [
      { icon: '💰', label: 'Tiền', to: '/tien' },
      { icon: '🎬', label: 'Sách/Phim', to: '/sach-phim' },
      { icon: '🫙', label: 'Mục tiêu & Wish jar', to: '/muc-tieu' },
      { icon: '🎂', label: 'Người quen', to: '/nguoi-quen' },
      { icon: '📰', label: 'Tin tức & chứng khoán', to: '/tin-tuc' },
      { icon: '🍿', label: 'Gợi ý phim & sách', to: '/goi-y' },
    ],
  },
  {
    title: 'Bạn nhỏ',
    tiles: [
      { icon: '💬', label: 'Nói chuyện với Bông', to: '/bong' },
      { icon: '🙋', label: 'Bông hỏi nè', to: '/bong-hoi' },
      { icon: '📚', label: 'Học cùng Bông', to: '/hoc-cung-bong' },
      { icon: '🎮', label: 'Trò chơi', to: '/tro-choi' },
      { icon: '🏅', label: 'Thành tích', to: '/thanh-tich' },
      { icon: '🎞️', label: 'Tổng kết', to: '/tong-ket' },
    ],
  },
]

export default function MorePage() {
  const v = useVoice()
  return (
    <div className="pop-in">
      <PageTitle right={<Bong pose="flower" size={56} />}>Khác</PageTitle>
      {groups.map((g) => (
        <section key={g.title} className="mb-5">
          <h2 className="mb-2 px-1 text-sm font-extrabold tracking-wide text-ink-soft uppercase">{g.title}</h2>
          <div className="grid grid-cols-3 gap-3">
            {g.tiles.map((t) => {
              const inner = (
                <>
                  <Emo e={t.icon} size={40} />
                  <span className="text-center text-[13px] leading-tight font-extrabold">{t.label}</span>
                  {t.batch && <span className="text-[11px] text-ink-soft">đợt {t.batch}</span>}
                </>
              )
              const cls = 'card bounce flex min-h-[104px] flex-col items-center justify-center gap-1.5 px-2 py-3'
              return t.to ? (
                <Link key={t.label} to={t.to} className={cls}>
                  {inner}
                </Link>
              ) : (
                <button
                  key={t.label}
                  className={`${cls} opacity-75`}
                  onClick={() => toast(`${t.label} có ở đợt ${t.batch} nha ${v.p} ✨`)}
                >
                  {inner}
                </button>
              )
            })}
          </div>
        </section>
      ))}
      <Link to="/cai-dat" className="card bounce flex items-center gap-3 p-4">
        <Emo e="⚙️" size={38} />
        <span className="flex-1 font-extrabold">Cài đặt</span>
        <span className="text-ink-soft">›</span>
      </Link>
    </div>
  )
}
