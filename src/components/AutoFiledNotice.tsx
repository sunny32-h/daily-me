import { useEffect, useRef, useState } from 'react'
import Bong from './Bong'
import { onAutoFiled, undoFile, type Undo } from '../features/ask/ask'
import { useVoice } from '../lib/useVoice'

/** Thông báo nhỏ khi Bông tự ghi thông tin từ tin nhắn / ghi chú, có nút Hoàn tác. */
export default function AutoFiledNotice() {
  const v = useVoice()
  const [n, setN] = useState<{ done: string[]; undo: Undo } | null>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(
    () =>
      onAutoFiled((r) => {
        setN({ done: r.done, undo: r.undo })
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setN(null), 9000)
      }),
    [],
  )
  if (!n) return null
  return (
    <div className="fixed inset-x-0 bottom-[calc(88px+env(safe-area-inset-bottom))] z-[55] flex justify-center px-4">
      <div className="pop-in card flex w-full max-w-md items-start gap-3 p-3" role="status">
        <Bong pose="hello" size={40} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold">Em tự ghi giúp {v.p} nè 🐰</p>
          <ul className="mt-0.5 text-[13px] text-ink-soft">
            {n.done.slice(0, 5).map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-1">
          <button
            className="btn btn-ghost !px-2.5 !py-1 text-[12px]"
            onClick={async () => {
              await undoFile(n.undo)
              setN(null)
            }}
          >
            Hoàn tác
          </button>
          <button className="text-[12px] font-bold text-ink-soft" onClick={() => setN(null)} aria-label="Đóng">
            Đóng
          </button>
        </div>
      </div>
    </div>
  )
}
