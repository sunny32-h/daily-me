import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { MoodFace, PageTitle, Tabs } from '../../components/ui'
import MoodCalendar from '../journal/MoodCalendar'
import PhotosTab from '../photos/PhotosTab'
import LettersTab from '../letters/LettersTab'
import { lazy, Suspense } from 'react'

const MapTab = lazy(() => import('../map/MapTab'))
import { db } from '../../db/db'
import { prettyDate, todayKey } from '../../lib/date'
import { useVoice } from '../../lib/useVoice'

type Tab = 'anh' | 'nhat-ky' | 'ban-do' | 'thu'

export default function MemoriesPage() {
  const [sp, setSp] = useSearchParams()
  const tab = (sp.get('tab') as Tab) || 'anh'
  return (
    <div className="pop-in">
      <PageTitle>Kỷ niệm</PageTitle>
      <Tabs<Tab>
        value={tab}
        onChange={(t) => setSp({ tab: t }, { replace: true })}
        tabs={[
          { id: 'anh', label: '📸 Ảnh' },
          { id: 'nhat-ky', label: '📔 Nhật ký' },
          { id: 'ban-do', label: '🗺️ Bản đồ' },
          { id: 'thu', label: '💌 Thư tương lai' },
        ]}
      />
      {tab === 'anh' && <PhotosTab />}
      {tab === 'nhat-ky' && <JournalTab />}
      {tab === 'ban-do' && (
        <Suspense fallback={<p className="py-10 text-center text-ink-soft">Đang mở bản đồ…</p>}>
          <MapTab />
        </Suspense>
      )}
      {tab === 'thu' && <LettersTab />}
    </div>
  )
}

function JournalTab() {
  const v = useVoice()
  const entries = useLiveQuery(
    async () =>
      (await db.dayLogs.reverse().toArray())
        .filter((d) => d.journal?.trim() || d.happyThings?.some((h) => h.trim()))
        .slice(0, 30),
    [],
  )
  return (
    <div className="grid gap-4">
      <Link to={`/nhat-ky/${todayKey()}`} className="btn btn-primary w-full">
        ✍️ Viết nhật ký hôm nay
      </Link>
      <MoodCalendar />
      <section>
        <h2 className="mb-2 px-1 text-lg font-extrabold">Những trang đã viết</h2>
        {entries?.length === 0 && (
          <p className="card px-4 py-5 text-center text-ink-soft">
            Chưa có trang nào. Viết dòng đầu tiên đi {v.p}, ngắn thôi cũng được ♡
          </p>
        )}
        <div className="grid gap-3">
          {entries?.map((d) => (
            <Link key={d.date} to={`/nhat-ky/${d.date}`} className="card bounce flex gap-3 p-4">
              {d.mood ? <MoodFace mood={d.mood} size={36} /> : <span className="text-3xl">📔</span>}
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-extrabold">{prettyDate(d.date)}</span>
                {d.journal?.trim() && <span className="line-clamp-2 text-[15px]">{d.journal}</span>}
                {d.happyThings?.some((h) => h.trim()) && (
                  <span className="mt-1 block truncate font-hand text-lg text-pink">
                    ✨ {d.happyThings.filter((h) => h.trim()).join(' · ')}
                  </span>
                )}
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
