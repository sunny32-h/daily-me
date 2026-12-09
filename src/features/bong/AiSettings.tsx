import { useEffect, useState } from 'react'
import { setSetting, type AiShare, type Settings } from '../../db/settings'
import { checkKey, getModel, useHasKey } from '../../lib/ai'
import { sb } from '../../sync/supabase'

const SHARE: { id: keyof AiShare; icon: string; label: string }[] = [
  { id: 'mood', icon: '🌈', label: 'Mood & điều vui' },
  { id: 'journal', icon: '📔', label: 'Nội dung nhật ký' },
  { id: 'health', icon: '🩺', label: 'Ngủ, nước, bước chân, gym, ăn uống' },
  { id: 'tasks', icon: '✅', label: 'Việc, thói quen, mục tiêu' },
  { id: 'money', icon: '💰', label: 'Chi tiêu' },
  { id: 'study', icon: '📚', label: 'Lịch học' },
  { id: 'period', icon: '🌸', label: 'Kinh nguyệt' },
  { id: 'photos', icon: '📸', label: 'Ảnh (Bông xem ảnh, đọc chữ, chú thích & địa điểm)' },
]

/** Phần Cài đặt: trạng thái Bông AI + chọn dữ liệu Bông được xem. */
export default function AiSettings({ settings }: { settings: Settings }) {
  const ready = useHasKey()
  const [used, setUsed] = useState<number | null>(null)
  const [model, setModel] = useState(getModel())
  const [busy, setBusy] = useState(false)

  const repick = async () => {
    setBusy(true)
    try {
      setModel(await checkKey())
    } catch {
      /* lỗi mạng: giữ model cũ */
    }
    setBusy(false)
  }

  // Mỗi ngày hỏi thử 1 lần để biết model nào trong chuỗi đang dùng được
  useEffect(() => {
    const day = new Date().toLocaleDateString('sv-SE')
    if (ready && localStorage.getItem('dm-ai-checked') !== day) {
      localStorage.setItem('dm-ai-checked', day)
      repick()
    }
  }, [ready])

  useEffect(() => {
    if (!ready) return
    const day = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' })
    sb()
      .from('ai_usage')
      .select('n')
      .eq('day', day)
      .maybeSingle()
      .then(({ data }) => setUsed(data?.n ?? 0))
  }, [ready])

  const share = settings.aiShare
  return (
    <>
      <div className="flex items-center gap-3 py-3">
        <span className="text-2xl">{ready ? '✨' : '🔑'}</span>
        <div className="min-w-0 flex-1">
          <p className="font-bold">{ready ? 'Bông AI đã sẵn sàng' : 'Đăng nhập để dùng Bông AI'}</p>
          <p className="text-[13px] text-ink-soft">
            {ready
              ? `Hôm nay đã hỏi ${used ?? '…'} lượt · đang dùng ${busy ? '…' : model}`
              : 'Đăng nhập ở mục Tài khoản ngay bên trên là Bông nói chuyện được liền, không cần cài gì thêm.'}
          </p>
        </div>
      </div>

      <div className="py-3">
        <p className="font-bold">Bông được xem gì?</p>
        <p className="mb-2 text-[13px] text-ink-soft">
          Khi Bông trả lời (lúc mình hỏi, hoặc lời Bông tự nói mỗi ngày ở các trang), phần được bật mới được gửi qua máy chủ của app tới Google Gemini.
        </p>
        <div className="grid gap-1">
          {SHARE.map((x) => (
            <label key={x.id} className="flex items-center gap-3 py-1.5">
              <span className="text-xl">{x.icon}</span>
              <span className="flex-1 text-[15px]">{x.label}</span>
              <input
                type="checkbox"
                className="h-5 w-5 accent-[var(--pink)]"
                checked={share[x.id]}
                onChange={(e) => setSetting('aiShare', { ...share, [x.id]: e.target.checked })}
              />
            </label>
          ))}
        </div>
        <p className="mt-2 text-[13px] leading-snug text-ink-soft">
          Lưu ý: nếu app dùng gói Gemini miễn phí, Google có thể dùng nội dung gửi lên để cải thiện dịch vụ. Chuyện quá riêng tư thì cân nhắc tắt bớt nha.
        </p>
      </div>

    </>
  )
}
