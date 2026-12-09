import { useEffect, useState, type ReactNode } from 'react'
import { BongSays, toast } from '../../components/ui'
import type { BongPose } from '../../components/Bong'
import { loadSettings, useSettings } from '../../db/settings'
import { AiError, ask, inCooldown, useHasKey } from '../../lib/ai'
import { todayKey } from '../../lib/date'
import { persona, todaySig } from './context'
import { bongMood, useBongMood } from '../../lib/bongMood'
import { PAGES, type PageKey } from './pageTalk'
import Md from './Md'

// mỗi tính khí một lời riêng: Bông đổi tính khí là nói lại liền
const cacheKey = (page: PageKey) => `dm-bong-${page}-${bongMood()}-${todayKey()}`
const running = new Map<PageKey, Promise<string>>()

/** Dọn lời nói cũ của các ngày trước cho nhẹ máy. */
function sweep() {
  const today = todayKey()
  for (const k of Object.keys(localStorage)) if (k.startsWith('dm-bong-') && !k.endsWith(today) && !k.endsWith(today + '-sig')) localStorage.removeItem(k)
}

async function generate(page: PageKey): Promise<string> {
  const s = await loadSettings()
  const def = PAGES[page]
  const sys = `${persona(s)}

${def.task}
Chỉ viết đúng lời Bông nói (không tiêu đề, không gạch đầu dòng), tối đa 60 chữ.

# Dữ liệu
${await def.data(s)}`
  const sig = await todaySig()
  const out = await ask(sys, [{ role: 'user', text: 'Bông nói gì với mình nè?' }], { temperature: 0.9 })
  localStorage.setItem(cacheKey(page), out)
  localStorage.setItem(cacheKey(page) + '-sig', sig)
  return out
}

/**
 * Bông nói ở đầu trang. Có key + được phép xem dữ liệu → AI tự nói 1 lần/ngày (giữ lại cả ngày).
 * Không có key, mất mạng hay lỗi → hiện câu soạn sẵn (children).
 */
export default function BongLive({ page, pose, size, children }: { page: PageKey; pose: BongPose; size?: number; children: ReactNode }) {
  const has = useHasKey()
  const s = useSettings()
  const mood = useBongMood().mood
  const [text, setText] = useState<string | null>(() => localStorage.getItem(cacheKey(page)))
  const [busy, setBusy] = useState(false)
  const allowed = !!s && PAGES[page].share.every((k) => s.aiShare[k])
  const on = has && allowed

  async function run(manual: boolean) {
    setBusy(true)
    try {
      let p = running.get(page)
      if (!p) {
        p = generate(page)
        running.set(page, p)
      }
      setText(await p)
    } catch (e) {
      if (manual) toast(e instanceof AiError ? e.message : 'Em bị lỗi xíu, thử lại nha 🥺')
    } finally {
      running.delete(page)
      setBusy(false)
    }
  }

  useEffect(() => {
    if (!on) return
    sweep()
    const cached = localStorage.getItem(cacheKey(page))
    setText(cached)
    if (cached) {
      // chị ghi thêm gì mới (vd vừa ngủ dậy) → Bông đọc lại rồi nói lại cho hợp
      if (page === 'today')
        todaySig().then((sig) => {
          const old = localStorage.getItem(cacheKey(page) + '-sig')
          if (old !== null && old !== sig && navigator.onLine && !inCooldown()) run(false)
        })
    } else if (navigator.onLine && !inCooldown()) run(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, page, mood])

  if (!on || (!text && !busy)) return <BongSays pose={pose} size={size}>{children}</BongSays>
  return (
    <BongSays pose={busy && !text ? 'thinking' : pose} size={size}>
      {text ? (
        <div className="grid gap-1">
          <Md text={text} />
          <button
            className="justify-self-end text-[12px] font-bold text-ink-soft disabled:opacity-50"
            disabled={busy}
            onClick={() => run(true)}
            aria-label="Bông nói lại"
          >
            {busy ? 'Bông đang nghĩ…' : '✨ nói lại'}
          </button>
        </div>
      ) : (
        <span className="text-ink-soft">Bông đang đọc dữ liệu của {s?.pronoun ?? 'chị'}…</span>
      )}
    </BongSays>
  )
}
