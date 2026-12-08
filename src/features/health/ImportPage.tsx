import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { updateDay } from '../../db/days'
import { todayKey } from '../../lib/date'
import { BongSays } from '../../components/ui'
import { useVoice } from '../../lib/useVoice'

/** Route /#/import?date=YYYY-MM-DD&steps=1234 — Phím tắt iPhone mở link này để lưu số bước. */
export default function ImportPage() {
  const [sp] = useSearchParams()
  const [state, setState] = useState<'saving' | 'ok' | 'bad'>('saving')
  const v = useVoice()
  const steps = Math.round(Number(String(sp.get('steps') ?? '').replace(/[^\d.]/g, '')))
  const raw = sp.get('date') ?? todayKey()
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : todayKey()

  useEffect(() => {
    if (!Number.isFinite(steps) || steps < 0 || steps > 200000) {
      setState('bad')
      return
    }
    updateDay(date, { steps }).then(() => setState('ok'))
  }, [date, steps])

  return (
    <div className="pop-in grid gap-4 pt-10">
      {state === 'ok' && (
        <BongSays pose="happy-jump">
          Em lưu <b>{steps.toLocaleString('vi-VN')} bước</b> cho ngày {date.split('-').reverse().join('/')} rồi nè {v.p} 👟✨
        </BongSays>
      )}
      {state === 'bad' && (
        <BongSays pose="thinking">Link này em đọc không ra số bước, {v.p} xem lại Phím tắt giúp em nha 🥺</BongSays>
      )}
      <Link to="/" className="btn btn-primary">
        Về màn Hôm nay
      </Link>
    </div>
  )
}
