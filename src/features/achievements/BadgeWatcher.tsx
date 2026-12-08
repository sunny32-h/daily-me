import { useEffect, useState } from 'react'
import { toast } from '../../components/ui'
import { useVoice } from '../../lib/useVoice'
import { syncBadges } from './stats'

/** Chạy nền: khi mở app / quay lại app thì kiểm tra huy hiệu mới & báo. */
export default function BadgeWatcher() {
  const [ready, setReady] = useState(false)
  const { p, P } = useVoice()
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 4000)
    return () => clearTimeout(t)
  }, [])
  useEffect(() => {
    if (!ready) return
    const run = async () => {
      if (document.visibilityState !== 'visible') return
      const fresh = await syncBadges()
      if (fresh.length === 1) toast(`🏅 Mở khoá huy hiệu “${fresh[0].name}” ${fresh[0].icon} — giỏi quá ${p} ơi!`)
      else if (fresh.length > 1) toast(`🏅 ${P} vừa mở khoá ${fresh.length} huy hiệu luôn! Vào Khác → Thành tích xem nha`)
    }
    run()
    document.addEventListener('visibilitychange', run)
    return () => document.removeEventListener('visibilitychange', run)
  }, [ready, p, P])
  return null
}
