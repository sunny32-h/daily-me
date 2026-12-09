/** Đồ dùng chung cho các trò chơi rèn não: kỷ lục, âm thanh, khung chơi, màn kết quả. */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import Bong, { type BongPose } from '../../components/Bong'
import { burstHearts } from '../../components/ui'
import { useVoice } from '../../lib/useVoice'

export type GameId = 'pairs' | 'math' | 'stroop' | 'simon' | 'schulte' | 'slide' | 'odd' | 'spot' | 'catch' | 'berry' | 'candy' | 'balloon'

/* ---------- ngẫu nhiên ---------- */
export const rand = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1))
export function shuffle<T>(xs: T[]): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/* ---------- kỷ lục + lịch sử chơi (lưu trên máy) ---------- */
const STORE = 'dm-games'
interface Store {
  best: Partial<Record<string, number>>
  /** ngày (yyyy-mm-dd) → các game đã chơi hôm đó */
  days: Record<string, GameId[]>
  plays: number
}
function load(): Store {
  try {
    return { best: {}, days: {}, plays: 0, ...JSON.parse(localStorage.getItem(STORE) ?? '{}') }
  } catch {
    return { best: {}, days: {}, plays: 0 }
  }
}
export const today = () => new Date().toLocaleDateString('sv-SE')
const subs = new Set<() => void>()
export function useGameStore() {
  const [s, set] = useState(load)
  useEffect(() => {
    const f = () => set(load())
    subs.add(f)
    return () => {
      subs.delete(f)
    }
  }, [])
  return s
}

/**
 * Lưu một ván. `key` = id game (+ cấp độ nếu có). `lowerIsBetter` cho game tính giây / số bước.
 * Trả về true nếu là kỷ lục mới.
 */
export function saveResult(game: GameId, key: string, score: number, lowerIsBetter = false): boolean {
  const s = load()
  const old = s.best[key]
  const isBest = old === undefined || (lowerIsBetter ? score < old : score > old)
  if (isBest) s.best[key] = score
  const d = today()
  s.days[d] = Array.from(new Set([...(s.days[d] ?? []), game]))
  // chỉ giữ 60 ngày gần nhất
  for (const k of Object.keys(s.days).sort().slice(0, -60)) delete s.days[k]
  s.plays++
  localStorage.setItem(STORE, JSON.stringify(s))
  subs.forEach((f) => f())
  return isBest
}

/** Ghi là hôm nay có chơi (ván không có điểm). */
export function markPlayed(game: GameId) {
  const s = load()
  const d = today()
  s.days[d] = Array.from(new Set([...(s.days[d] ?? []), game]))
  s.plays++
  localStorage.setItem(STORE, JSON.stringify(s))
  subs.forEach((f) => f())
}

/** Số ngày liên tiếp có chơi (tính tới hôm nay hoặc hôm qua). */
export function streak(days: Record<string, GameId[]>) {
  let n = 0
  const d = new Date()
  if (!days[today()]) d.setDate(d.getDate() - 1)
  while (days[d.toLocaleDateString('sv-SE')]?.length) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}

/* ---------- âm thanh nhỏ xinh (tự tạo, không cần file) ---------- */
const MUTE = 'dm-games-mute'
let ctx: AudioContext | null = null
export const isMuted = () => localStorage.getItem(MUTE) === '1'
export const setMuted = (m: boolean) => localStorage.setItem(MUTE, m ? '1' : '0')
function tone(freq: number, dur = 0.12, type: OscillatorType = 'sine', vol = 0.08, delay = 0) {
  if (isMuted()) return
  try {
    ctx ??= new AudioContext()
    const t = ctx.currentTime + delay
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = type
    o.frequency.value = freq
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(vol, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(ctx.destination)
    o.start(t)
    o.stop(t + dur + 0.02)
  } catch {
    /* máy không hỗ trợ âm thanh thì thôi */
  }
}
export const sfx = {
  tap: () => tone(660, 0.06, 'triangle', 0.05),
  good: () => {
    tone(784, 0.1, 'sine', 0.07)
    tone(1047, 0.14, 'sine', 0.06, 0.07)
  },
  bad: () => tone(196, 0.18, 'triangle', 0.06),
  /** nốt nhạc cho game nhớ dãy */
  note: (i: number) => tone([523, 587, 659, 784, 880, 988, 1047, 1175, 1319][i % 9], 0.32, 'sine', 0.08),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'sine', 0.07, i * 0.1)),
}
export const buzz = (ms = 30) => navigator.vibrate?.(ms)

/* ---------- đồng hồ đếm ngược ---------- */
export function useCountdown(seconds: number, running: boolean, onEnd: () => void) {
  const [left, setLeft] = useState(seconds)
  const end = useRef(onEnd)
  end.current = onEnd
  useEffect(() => {
    if (!running) return
    const started = Date.now()
    const base = left
    const id = setInterval(() => {
      const l = Math.max(0, base - (Date.now() - started) / 1000)
      setLeft(l)
      if (l <= 0) {
        clearInterval(id)
        end.current()
      }
    }, 100)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running])
  return { left, reset: () => setLeft(seconds) }
}

/** Đồng hồ đếm lên (giây, 1 chữ số thập phân). */
export function useStopwatch(running: boolean) {
  const [t, setT] = useState(0)
  useEffect(() => {
    if (!running) return
    const s = Date.now() - t * 1000
    const id = setInterval(() => setT((Date.now() - s) / 1000), 100)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running])
  return { t, reset: () => setT(0) }
}

/* ---------- giao diện chung ---------- */

/** Dải thông số phía trên khu chơi: điểm, thời gian… */
export function Hud({ items }: { items: { label: string; value: ReactNode; tone?: 'pink' | 'lilac' | 'ok' | 'warn' }[] }) {
  const bg = { pink: 'bg-pink-soft', lilac: 'bg-lilac-soft', ok: 'bg-ok-soft', warn: 'bg-warn-soft' }
  return (
    <div className="mb-3 flex gap-2">
      {items.map((it) => (
        <div key={it.label} className={`flex-1 rounded-2xl px-3 py-2 text-center ${bg[it.tone ?? 'pink']}`}>
          <p className="text-[11px] font-bold text-ink-soft uppercase">{it.label}</p>
          <p className="text-xl leading-tight font-extrabold tabular-nums">{it.value}</p>
        </div>
      ))}
    </div>
  )
}

/** Thanh thời gian chạy ngang. */
export function TimeBar({ left, total }: { left: number; total: number }) {
  const pct = Math.max(0, Math.min(1, left / total)) * 100
  const low = left / total < 0.25
  return (
    <div className="mb-3 h-2.5 overflow-hidden rounded-full bg-line">
      <div
        className="h-full rounded-full transition-[width] duration-100 ease-linear"
        style={{ width: `${pct}%`, background: low ? 'var(--warn)' : 'linear-gradient(90deg, var(--lilac), var(--pink))' }}
      />
    </div>
  )
}

/** Màn chào trước khi chơi: luật + chọn cấp độ. */
export function Intro<L extends string>({
  pose = 'thinking',
  rules,
  levels,
  level,
  onLevel,
  onStart,
  best,
}: {
  pose?: BongPose
  rules: ReactNode
  levels?: { id: L; label: string }[]
  level?: L
  onLevel?: (l: L) => void
  onStart: () => void
  best?: ReactNode
}) {
  return (
    <div className="card pop-in flex flex-col items-center px-5 py-6 text-center">
      <Bong pose={pose} size={104} className="bob" />
      <div className="mt-3 text-[15px] leading-relaxed font-semibold">{rules}</div>
      {levels && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {levels.map((l) => (
            <button key={l.id} className="chip" aria-pressed={l.id === level} onClick={() => onLevel?.(l.id)}>
              {l.label}
            </button>
          ))}
        </div>
      )}
      {best && <p className="mt-3 text-sm font-bold text-ink-soft">🏆 Kỷ lục: {best}</p>}
      <button className="btn btn-primary mt-5 w-full max-w-[240px] text-lg" onClick={onStart}>
        Bắt đầu ✨
      </button>
    </div>
  )
}

/** Màn kết quả sau mỗi ván. */
export function Result({
  title,
  score,
  detail,
  best,
  isBest,
  onAgain,
  good = true,
}: {
  title?: string
  score: ReactNode
  detail?: ReactNode
  best?: ReactNode
  isBest?: boolean
  onAgain: () => void
  /** ván này chơi tốt không (đổi tư thế Bông) */
  good?: boolean
}) {
  const v = useVoice()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (isBest) sfx.win()
    const r = ref.current?.getBoundingClientRect()
    if (r && (isBest || good)) burstHearts(r.left + r.width / 2, r.top + 60, isBest ? 9 : 5)
  }, [isBest, good])
  const cheer = isBest
    ? `Kỷ lục mới luôn! ${v.P} giỏi quá trời 🎉`
    : good
      ? `Não ${v.p} đang chạy vù vù nè ✨`
      : `Chơi thêm ván nữa là quen tay liền nha ${v.p} 💪`
  return (
    <div ref={ref} className="card pop-in flex flex-col items-center px-5 py-6 text-center">
      <Bong pose={isBest ? 'crown' : good ? 'happy-jump' : 'hello'} size={110} className="bob" />
      <p className="mt-2 text-sm font-extrabold tracking-wide text-ink-soft uppercase">{title ?? 'Kết quả'}</p>
      <p className="text-4xl font-extrabold tabular-nums">{score}</p>
      {detail && <p className="mt-1 text-sm font-semibold text-ink-soft">{detail}</p>}
      {isBest && <p className="mt-2 rounded-full bg-warn-soft px-3 py-1 text-sm font-extrabold">🏆 Kỷ lục mới</p>}
      {!isBest && best !== undefined && <p className="mt-2 text-sm font-bold text-ink-soft">🏆 Kỷ lục: {best}</p>}
      <p className="mt-3 font-semibold">{cheer}</p>
      <button className="btn btn-primary mt-5 w-full max-w-[240px]" onClick={onAgain}>
        Chơi lại 🔁
      </button>
    </div>
  )
}

/** Đếm 3-2-1 trước khi vào ván. */
export function CountIn({ onDone }: { onDone: () => void }) {
  const [n, setN] = useState(3)
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    sfx.tap()
    if (n === 0) {
      done.current()
      return
    }
    const id = setTimeout(() => setN(n - 1), 650)
    return () => clearTimeout(id)
  }, [n])
  return (
    <div className="grid h-[320px] place-items-center">
      <span key={n} className="pop-in text-7xl font-extrabold text-pink">
        {n || 'Đi!'}
      </span>
    </div>
  )
}

export const fmtSec = (s: number) => `${s.toFixed(1)}s`
