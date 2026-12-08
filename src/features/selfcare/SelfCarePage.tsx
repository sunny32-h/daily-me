import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import { BongSays, PageTitle } from '../../components/ui'
import { IconBack } from '../../components/icons'
import { useVoice } from '../../lib/useVoice'

/** Self-care menu: danh sách hoạt động hồi phục, dùng cho chế độ nhẹ nhàng. */
export default function SelfCarePage() {
  const list = useLiveQuery(() => db.selfCare.toArray(), [])
  const [text, setText] = useState('')
  const nav = useNavigate()
  const v = useVoice()
  return (
    <div className="pop-in">
      <button className="bounce -ml-2 mb-1 rounded-full p-2" aria-label="Quay lại" onClick={() => nav('/khac')}>
        <IconBack />
      </button>
      <PageTitle>Self-care menu 🛁</PageTitle>
      <BongSays pose="flower" size={72}>
        Những việc nhỏ giúp {v.p} hồi pin. Ngày mệt, em sẽ lấy vài món ở đây cho {v.p} nha ♡
      </BongSays>
      <form
        className="mt-4 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!text.trim()) return
          await db.selfCare.add({ text: text.trim() })
          setText('')
        }}
      >
        <input className="field" placeholder="Ví dụ: làm bánh, cắm hoa…" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn btn-primary !px-4" disabled={!text.trim()}>
          Thêm
        </button>
      </form>
      <ul className="card mt-4 divide-y divide-line px-4">
        {list?.length === 0 && <li className="py-4 text-center text-ink-soft">Danh sách đang trống nè</li>}
        {list?.map((it) => (
          <li key={it.id} className="flex items-center gap-2 py-2.5">
            <span>🌷</span>
            <input
              className="min-w-0 flex-1 bg-transparent py-1 font-semibold outline-none"
              defaultValue={it.text}
              aria-label="Sửa hoạt động"
              onBlur={(e) => {
                const t = e.target.value.trim()
                if (t && t !== it.text) db.selfCare.update(it.id!, { text: t })
              }}
            />
            <button className="px-2 text-sm font-bold text-ink-soft" onClick={() => db.selfCare.delete(it.id!)}>
              Xoá
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
