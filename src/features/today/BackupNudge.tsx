import { Link } from 'react-router-dom'
import { setSetting, type Settings } from '../../db/settings'
import { voiceOf } from '../../lib/bong'
import { differenceInCalendarDays } from 'date-fns'
import { fromKey } from '../../lib/date'

const WEEK = 7 * 24 * 3600 * 1000

/** Bông nhắc backup mỗi tuần (không hiện trong 3 ngày đầu dùng app). */
export default function BackupNudge({ settings }: { settings: Settings }) {
  const now = Date.now()
  const daysUsed = settings.firstUseDate ? differenceInCalendarDays(new Date(), fromKey(settings.firstUseDate)) : 0
  const last = Math.max(settings.lastBackupAt ?? 0, settings.backupNudgeDismissedAt ?? 0)
  const due = daysUsed >= 3 && now - last > WEEK
  if (!due) return null
  const v = voiceOf(settings)
  return (
    <div className="card pop-in mt-4 flex items-center gap-3 p-4">
      <span className="text-3xl">📦</span>
      <div className="min-w-0 flex-1">
        <p className="font-bold">{v.P} ơi, mình cất một bản backup nha?</p>
        <p className="text-sm text-ink-soft">Dữ liệu chỉ nằm trên máy này thôi đó.</p>
        <div className="mt-2 flex gap-2">
          <Link to="/cai-dat?muc=backup" className="btn btn-primary !px-4 !py-2 text-sm">
            Backup ngay
          </Link>
          <button className="btn btn-ghost !px-3 !py-2 text-sm" onClick={() => setSetting('backupNudgeDismissedAt', now)}>
            Để sau
          </button>
        </div>
      </div>
    </div>
  )
}
