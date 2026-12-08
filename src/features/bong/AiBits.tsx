/** Mấy chỗ nhỏ Bông AI xuất hiện: nhận xét nhật ký, phân loại Inbox. */
import { useState } from 'react'
import { db, type InboxItem, type InboxType } from '../../db/db'
import { updateDay } from '../../db/days'
import { loadSettings, useSettings } from '../../db/settings'
import { toast } from '../../components/ui'
import Bong from '../../components/Bong'
import { AiError, ask, parseJson, useHasKey } from '../../lib/ai'
import { moodInfo } from '../../lib/mood'
import { todayKey } from '../../lib/date'
import { persona } from './context'
import Md from './Md'

const oops = (e: unknown) => toast(e instanceof AiError ? e.message : 'Em bị lỗi xíu, thử lại nha 🥺')

/* ---------------- Bông đọc nhật ký ---------------- */
export function JournalComment({
  date,
  mood,
  journal,
  happy,
  comment,
}: {
  date: string
  mood?: number
  journal: string
  happy: string[]
  comment?: string
}) {
  const has = useHasKey()
  const s = useSettings()
  const [busy, setBusy] = useState(false)
  if (!has || !s) return null
  const allowed = s.aiShare.journal
  const enough = journal.trim().length >= 15

  async function run() {
    setBusy(true)
    try {
      const st = await loadSettings()
      const sys = `${persona(st)}

Nhiệm vụ: đọc trang nhật ký ngày ${date === todayKey() ? 'hôm nay' : date} rồi viết vài dòng phản hồi như một người bạn nhỏ: đồng cảm với cảm xúc, nhắc lại một chi tiết cụ thể trong bài, khen một điều nhỏ. Nếu buồn thì ôm an ủi, không khuyên dồn dập. Tối đa 3–4 câu, không gạch đầu dòng.`
      const msg = [
        mood ? `Mood: ${moodInfo(mood)!.label}` : '',
        `Nhật ký:\n${journal.trim().slice(0, 3000)}`,
        happy.some((h) => h.trim()) ? `3 điều vui: ${happy.filter((h) => h.trim()).join('; ')}` : '',
      ]
        .filter(Boolean)
        .join('\n\n')
      const out = await ask(sys, [{ role: 'user', text: msg }], { temperature: 0.9 })
      await updateDay(date, { bongComment: out })
    } catch (e) {
      oops(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card mt-4 p-4">
      {comment ? (
        <div className="flex items-start gap-2">
          <Bong pose="reading" size={48} />
          <div className="min-w-0 flex-1 text-[15px] leading-relaxed">
            <p className="mb-1 text-sm font-extrabold text-ink-soft">Bông đọc rồi nè</p>
            <Md text={comment} />
            <button className="mt-2 text-sm font-bold text-ink-soft underline" disabled={busy || !enough} onClick={run}>
              {busy ? 'Bông đang đọc lại…' : 'Đọc lại bài mới'}
            </button>
          </div>
        </div>
      ) : allowed ? (
        <button className="btn btn-soft w-full" disabled={busy || !enough} onClick={run}>
          {busy ? 'Bông đang đọc…' : enough ? '🐰 Cho Bông đọc với' : '🐰 Viết thêm xíu là Bông đọc được nè'}
        </button>
      ) : (
        <p className="text-center text-[13px] text-ink-soft">Muốn Bông đọc nhật ký thì bật “Nội dung nhật ký” trong Cài đặt → Bông AI nha.</p>
      )}
    </section>
  )
}

/* ---------------- Bông phân loại Inbox ---------------- */
export function InboxSortButton({ items }: { items: InboxItem[] }) {
  const has = useHasKey()
  const [busy, setBusy] = useState(false)
  const todo = items.filter((i) => !i.suggestedType)
  if (!has || todo.length === 0) return null

  async function run() {
    setBusy(true)
    try {
      const st = await loadSettings()
      const sys = `${persona(st)}

Nhiệm vụ: phân loại từng dòng ghi chú nhanh vào một trong các loại:
"task" (việc cần làm), "event" (lịch hẹn có giờ/ngày cụ thể), "money" (khoản tiền chi/thu/phải trả), "goal" (mục tiêu dài hạn), "wish" (điều ước, món muốn mua, chỗ muốn đi), "note" (chỉ là ghi chú/ý tưởng).
Trả về đúng JSON dạng {"items":[{"i":0,"type":"task"}]} theo đúng số thứ tự.`
      const list = todo.slice(0, 40)
      const out = await ask(sys, [{ role: 'user', text: list.map((x, i) => `${i}. ${x.text}`).join('\n') }], { json: true, temperature: 0.2 })
      const parsed = parseJson<{ items?: { i: number; type: InboxType }[] }>(out)
      const ok: InboxType[] = ['task', 'event', 'money', 'goal', 'wish', 'note']
      let n = 0
      for (const r of parsed?.items ?? []) {
        const item = list[r.i]
        if (item && ok.includes(r.type)) {
          await db.inboxItems.update(item.id!, { suggestedType: r.type })
          n++
        }
      }
      toast(n ? `Bông đoán xong ${n} dòng rồi, ${st.pronoun} xem lại nha ✨` : 'Em chưa đoán được, thử lại nha 🥺')
    } catch (e) {
      oops(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <button className="btn btn-soft mb-2 w-full !py-2 text-sm" disabled={busy} onClick={run}>
      {busy ? 'Bông đang đọc…' : `✨ Nhờ Bông đoán loại (${todo.length} dòng)`}
    </button>
  )
}
