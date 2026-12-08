import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { updateDay } from '../../db/days'
import { todayKey } from '../../lib/date'
import { Sheet, toast } from '../../components/ui'
import { pasteSteps } from './StepsGuide'

export default function StepsInput({ open, date, current, onClose }: { open: boolean; date: string; current?: number; onClose: () => void }) {
  const [val, setVal] = useState('')
  useEffect(() => {
    if (open) setVal(current ? String(current) : '')
  }, [open, current])
  return (
    <Sheet open={open} onClose={onClose} title="Số bước chân 👟">
      <form
        className="grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault()
          const n = Number(val.replace(/\D/g, ''))
          await updateDay(date, { steps: n || undefined })
          toast(n >= 8000 ? 'Đi nhiều ghê! Chân ơi cảm ơn nha 👟✨' : 'Em ghi lại rồi nè')
          onClose()
        }}
      >
        <input className="field text-center text-2xl font-extrabold" inputMode="numeric" placeholder="vd: 6500" value={val} onChange={(e) => setVal(e.target.value)} autoFocus />
        {date === todayKey() && (
          <button
            type="button"
            className="btn btn-soft !py-2 text-sm"
            onClick={async () => {
              const n = await pasteSteps()
              if (n) {
                toast(`Lưu ${n.toLocaleString('vi-VN')} bước rồi 👟✨`)
                onClose()
              } else toast('Bảng tạm chưa có số bước nè')
            }}
          >
            📋 Dán từ Phím tắt
          </button>
        )}
        <Link to="/buoc-chan" className="text-center text-sm font-bold text-pink" onClick={onClose}>
          Tự lấy số bước từ iPhone? Xem cách làm
        </Link>
        <button className="btn btn-primary">Lưu</button>
      </form>
    </Sheet>
  )
}

