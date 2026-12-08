import { useEffect, useState } from 'react'

/** Bàn phím số 4 chữ số, tự gửi khi đủ 4 số. */
export default function PinPad({
  onComplete,
  error,
}: {
  onComplete: (pin: string) => void | Promise<void>
  /** đổi giá trị mỗi lần sai để rung và xoá */
  error?: number
}) {
  const [pin, setPin] = useState('')
  const [shake, setShake] = useState(false)

  useEffect(() => {
    if (!error) return
    setShake(true)
    setPin('')
    const t = setTimeout(() => setShake(false), 450)
    return () => clearTimeout(t)
  }, [error])

  const press = (d: string) => {
    if (pin.length >= 4) return
    const next = pin + d
    setPin(next)
    if (next.length === 4) setTimeout(() => onComplete(next), 120)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key)
      else if (e.key === 'Backspace') setPin((p) => p.slice(0, -1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="flex flex-col items-center">
      <div className={`mb-8 flex gap-4 ${shake ? 'shake' : ''}`} aria-live="polite" aria-label={`Đã nhập ${pin.length} số`}>
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`h-4 w-4 rounded-full border-2 border-pink transition-colors ${i < pin.length ? 'bg-pink' : ''}`}
          />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-4">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <Key key={d} onClick={() => press(d)}>
            {d}
          </Key>
        ))}
        <span />
        <Key onClick={() => press('0')}>0</Key>
        <button
          className="bounce flex h-[70px] w-[70px] items-center justify-center rounded-full text-sm font-bold text-ink-soft"
          onClick={() => setPin((p) => p.slice(0, -1))}
          aria-label="Xoá một số"
        >
          Xoá
        </button>
      </div>
    </div>
  )
}

function Key({ children, onClick }: { children: string; onClick: () => void }) {
  return (
    <button
      className="bounce card flex h-[70px] w-[70px] items-center justify-center rounded-full text-2xl font-extrabold"
      onClick={onClick}
    >
      {children}
    </button>
  )
}
