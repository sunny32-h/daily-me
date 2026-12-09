import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import Bong, { type BongPose } from './Bong'
import { moodInfo } from '../lib/mood'
import { useNavigate } from 'react-router-dom'
import { IconBack } from './icons'
import Md, { stripJson } from '../features/bong/Md'
import { EmoLabel, iconPic } from './Emo'

/* ---------- Bảng trượt từ dưới lên ---------- */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title?: ReactNode
  children: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true">
      <button
        aria-label="Đóng"
        className="fade-in absolute inset-0 cursor-default bg-[#2a1f38]/35"
        onClick={onClose}
      />
      <div className="sheet-up relative max-h-[88dvh] w-full max-w-[480px] overflow-y-auto rounded-t-[28px] bg-card-solid px-5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))] shadow-soft">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" />
        {title && <h2 className="mb-4 text-center text-lg font-extrabold">{title}</h2>}
        {children}
      </div>
    </div>,
    document.body,
  )
}

/* ---------- Hộp xác nhận ---------- */
export function Confirm({
  open,
  title,
  message,
  okText = 'Đồng ý',
  cancelText = 'Thôi',
  danger,
  onOk,
  onCancel,
}: {
  open: boolean
  title: string
  message?: ReactNode
  okText?: string
  cancelText?: string
  danger?: boolean
  onOk: () => void
  onCancel: () => void
}) {
  return (
    <Sheet open={open} onClose={onCancel} title={title}>
      {message && <div className="mb-5 text-center text-ink-soft">{message}</div>}
      <div className="flex gap-3">
        <button className="btn btn-soft flex-1" onClick={onCancel}>
          {cancelText}
        </button>
        <button
          className={`btn flex-1 ${danger ? 'bg-warn text-[#4d2a14]' : 'btn-primary'}`}
          onClick={onOk}
        >
          {okText}
        </button>
      </div>
    </Sheet>
  )
}

/* ---------- Thông báo nhỏ ---------- */
let pushToast: ((t: string) => void) | null = null
export function toast(text: string) {
  pushToast?.(text)
}
export function ToastHost() {
  const [items, setItems] = useState<{ id: number; text: string }[]>([])
  useEffect(() => {
    pushToast = (text) => {
      const id = Date.now() + Math.random()
      setItems((s) => [...s, { id, text }])
      setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), 2600)
    }
    return () => {
      pushToast = null
    }
  }, [])
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[max(12px,env(safe-area-inset-top))] z-[60] flex flex-col items-center gap-2 px-4">
      {items.map((t) => (
        <div key={t.id} className="pop-in card px-4 py-2.5 text-sm font-bold" role="status">
          {t.text}
        </div>
      ))}
    </div>
  )
}

/* ---------- Tim bay lên ---------- */
export function burstHearts(x: number, y: number, n = 5) {
  const symbols = ['♡', '💗', '✨', '♡', '💖']
  for (let i = 0; i < n; i++) {
    const el = document.createElement('span')
    el.className = 'float-heart'
    el.textContent = symbols[i % symbols.length]
    el.style.left = `${x}px`
    el.style.top = `${y - 10}px`
    el.style.color = '#F28DB2'
    el.style.setProperty('--dx', `${(i - (n - 1) / 2) * 16}px`)
    el.style.animationDelay = `${i * 50}ms`
    document.body.appendChild(el)
    setTimeout(() => el.remove(), 1200)
  }
}

/* ---------- Bông nói ---------- */
/** Những câu Bông đã "gõ" xong trong lần mở app này (mở lại trang thì hiện luôn, khỏi gõ lại). */
const typedOnce = new Set<string>()
function useTyping(text?: string): number {
  const done = !text || typedOnce.has(text) || matchMedia('(prefers-reduced-motion: reduce)').matches
  const [n, setN] = useState(done ? Infinity : 0)
  useEffect(() => {
    if (!text) return
    if (typedOnce.has(text) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setN(Infinity)
      return
    }
    let i = 0
    setN(0)
    const id = setInterval(() => {
      i += 2
      if (i >= text.length) {
        clearInterval(id)
        typedOnce.add(text)
        setN(Infinity)
      } else setN(i)
    }, 30)
    return () => clearInterval(id)
  }, [text])
  return n
}

/**
 * Bông nói: bé Bông + ô thoại có đuôi chỉ vào Bông.
 * `say` = lời Bông (chữ hiện dần như đang nói, Bông nhún nhún theo); `children` = phần thêm bên dưới / câu soạn sẵn.
 * `thinking` = đang nghĩ → ba chấm nhảy nhảy.
 */
export function BongSays({
  pose,
  children,
  size = 84,
  say,
  thinking,
  live,
}: {
  pose: BongPose
  children?: ReactNode
  size?: number
  say?: string
  thinking?: boolean
  live?: boolean
}) {
  const n = useTyping(say)
  const typing = !!say && n !== Infinity
  const plain = say ? stripJson(say).replace(/\*\*/g, '') : ''
  return (
    <div className="flex items-end gap-2.5">
      <Bong pose={pose} size={size} className="bob" talking={typing} live={live} />
      <div className="say-bubble pop-in card relative mb-3 flex-1 rounded-[20px] px-4 py-3 text-[15px] leading-snug font-semibold">
        {thinking && !say ? (
          <span className="typing-dots" aria-label="Bông đang nghĩ">
            <i />
            <i />
            <i />
          </span>
        ) : say ? (
          <div className="grid gap-1">
            {typing ? (
              <p className="whitespace-pre-line">
                {plain.slice(0, n)}
                <span className="say-caret" />
              </p>
            ) : (
              <Md text={say} />
            )}
            {!typing && children}
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  )
}

/* ---------- Mặt mood tròn ---------- */
export function MoodFace({ mood, size = 40 }: { mood: number; size?: number }) {
  const info = moodInfo(mood)!
  const face = iconPic(`mood-${mood}`)
  if (face)
    return (
      <span
        role="img"
        aria-label={info.label}
        className="inline-grid shrink-0 place-items-center overflow-hidden rounded-full"
        style={{ width: size, height: size, background: info.color }}
      >
        <img src={face} alt="" draggable={false} className="w-[96%] translate-y-[4%] object-contain select-none" />
      </span>
    )
  const ink = '#5A4862'
  const mouth: Record<number, string> = {
    5: 'M13 23 q7 9 14 0',
    4: 'M14 23 q6 5 12 0',
    3: 'M14 24 h12',
    2: 'M14 26 q6 -5 12 0',
    1: 'M13 27 q7 -8 14 0',
  }
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-label={info.label} role="img">
      <circle cx={20} cy={20} r={18} fill={info.color} />
      {mood === 5 ? (
        <g stroke={ink} strokeWidth={2.2} strokeLinecap="round" fill="none">
          <path d="M11 16 q3 -4 6 0" />
          <path d="M23 16 q3 -4 6 0" />
        </g>
      ) : (
        <g fill={ink}>
          <circle cx={14} cy={16} r={2.2} />
          <circle cx={26} cy={16} r={2.2} />
        </g>
      )}
      <path d={mouth[mood]} stroke={ink} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      {mood >= 4 && (
        <g fill="#F28DB2" opacity={0.55}>
          <ellipse cx={9.5} cy={22} rx={3} ry={2} />
          <ellipse cx={30.5} cy={22} rx={3} ry={2} />
        </g>
      )}
    </svg>
  )
}

/* ---------- Tab ngang ---------- */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={value === t.id}
          className={`bounce shrink-0 rounded-full px-4 py-2 text-[15px] font-extrabold transition-colors ${
            value === t.id ? 'bg-pink text-on-pink' : 'bg-card text-ink-soft'
          }`}
          onClick={() => onChange(t.id)}
        >
          <EmoLabel label={t.label} />
        </button>
      ))}
    </div>
  )
}

/* ---------- Tiêu đề trang ---------- */
export function PageTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h1 className="text-2xl font-extrabold">{children}</h1>
      {right}
    </div>
  )
}

/* ---------- Ô "sắp có" ---------- */
export function ComingSoon({ what, batch }: { what: string; batch: number }) {
  return (
    <div className="card flex flex-col items-center px-6 py-8 text-center">
      <Bong pose="thinking" size={96} />
      <p className="mt-3 font-extrabold">{what} đang được em chuẩn bị nè</p>
      <p className="mt-1 text-sm text-ink-soft">Có trong đợt {batch} nha ✨</p>
    </div>
  )
}

/* ---------- Trang con có nút quay lại ---------- */
export function SubPage({
  title,
  back = '/khac',
  right,
  children,
}: {
  title: ReactNode
  back?: string
  right?: ReactNode
  children: ReactNode
}) {
  const nav = useNavigate()
  return (
    <div className="pop-in">
      <button
        className="bounce -ml-2 mb-1 rounded-full p-2"
        aria-label="Quay lại"
        onClick={() => (window.history.length > 1 && window.history.state?.idx > 0 ? nav(-1) : nav(back))}
      >
        <IconBack />
      </button>
      <PageTitle right={right}>{title}</PageTitle>
      {children}
    </div>
  )
}

/* ---------- Nút chọn kiểu viên thuốc ---------- */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (v: T) => void
  options: [T, string][]
}) {
  return (
    <div className="flex rounded-full bg-card p-1" role="tablist">
      {options.map(([id, label]) => (
        <button
          key={id}
          role="tab"
          aria-selected={value === id}
          className={`flex-1 rounded-full py-2 text-sm font-extrabold ${value === id ? 'bg-pink-soft text-ink' : 'text-ink-soft'}`}
          onClick={() => onChange(id)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

/* ---------- Ô trống dễ thương ---------- */
export function Empty({ pose = 'thinking', title, sub }: { pose?: BongPose; title: string; sub?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-7 text-center">
      <Bong pose={pose} size={88} />
      <p className="mt-3 font-extrabold">{title}</p>
      {sub && <p className="mt-1 text-sm text-ink-soft">{sub}</p>}
    </div>
  )
}

/* ---------- Thanh tiến độ ---------- */
export function Bar({ value, color = 'var(--pink)' }: { value: number; color?: string }) {
  return (
    <div className="h-3 overflow-hidden rounded-full bg-pink-soft">
      <div className="h-full rounded-full transition-all" style={{ width: `${Math.max(0, Math.min(100, value * 100))}%`, background: color }} />
    </div>
  )
}
