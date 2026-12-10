/** Viên nhỏ góc màn hình khi đang học mà rời phòng học: thấy giờ còn lại, bấm để quay lại. */
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { leftOf, useTimer } from './studyTimer'

export default function StudyPill() {
  const t = useTimer()
  const path = useLocation().pathname
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!t.running) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [t.running])
  if (!t.running || path.startsWith('/hoc-cung-bong') || path.startsWith('/tro-choi/')) return null
  const l = leftOf(t, now)
  return (
    <Link
      to="/hoc-cung-bong"
      className="pop-in fixed right-3 bottom-[calc(92px+env(safe-area-inset-bottom))] z-40 flex items-center gap-1.5 rounded-full bg-card-solid px-3 py-1.5 text-[13px] font-extrabold shadow-md"
    >
      {t.phase === 'focus' ? '📚' : '☕'}
      <span className="tabular-nums">
        {String(Math.floor(l / 60)).padStart(2, '0')}:{String(l % 60).padStart(2, '0')}
      </span>
    </Link>
  )
}
