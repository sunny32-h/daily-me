import { useState } from 'react'
import { setSetting, type AiShare, type Settings } from '../../db/settings'
import { Confirm, toast } from '../../components/ui'
import { AiError, checkKey, getModel, setKey, useHasKey } from '../../lib/ai'

const SHARE: { id: keyof AiShare; icon: string; label: string }[] = [
  { id: 'mood', icon: '🌈', label: 'Mood & điều vui' },
  { id: 'journal', icon: '📔', label: 'Nội dung nhật ký' },
  { id: 'health', icon: '🩺', label: 'Ngủ, nước, bước chân, gym' },
  { id: 'tasks', icon: '✅', label: 'Việc, thói quen, mục tiêu' },
  { id: 'money', icon: '💰', label: 'Chi tiêu' },
  { id: 'study', icon: '📚', label: 'Lịch học' },
  { id: 'period', icon: '🌸', label: 'Kinh nguyệt' },
  { id: 'photos', icon: '📸', label: 'Chú thích & địa điểm ảnh' },
]

/** Phần Cài đặt: dán Gemini API key + chọn dữ liệu Bông được xem. */
export default function AiSettings({ settings }: { settings: Settings }) {
  const has = useHasKey()
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [model, setModel] = useState(has ? getModel() : '')
  const [askRemove, setAskRemove] = useState(false)

  async function save() {
    const k = draft.trim()
    if (!k) return
    setBusy(true)
    setKey(k)
    try {
      setModel(await checkKey())
      setDraft('')
      toast('Bông kết nối được rồi nè 🐰✨')
    } catch (e) {
      setKey('')
      toast(e instanceof AiError ? e.message : 'Có lỗi lạ quá, thử lại nha')
    } finally {
      setBusy(false)
    }
  }

  const share = settings.aiShare
  return (
    <>
      <div className="py-3">
        {has ? (
          <div className="flex items-center gap-3">
            <span className="text-2xl">🔑</span>
            <div className="min-w-0 flex-1">
              <p className="font-bold">Đã có key</p>
              <p className="truncate text-[13px] text-ink-soft">Đang dùng {model || getModel()}</p>
            </div>
            <button className="btn btn-ghost !px-3 !py-1.5 text-sm" onClick={() => setAskRemove(true)}>
              Xoá key
            </button>
          </div>
        ) : (
          <>
            <p className="mb-2 text-[15px]">
              Dán Gemini API key vào đây để Bông biết nói chuyện và phân tích cho mình nha. Lấy key miễn phí ở{' '}
              <a className="font-bold text-pink underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
                Google AI Studio
              </a>
              .
            </p>
            <div className="flex gap-2">
              <input
                className="field flex-1 !py-2 font-mono text-sm"
                type="password"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder="AIza…"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
              <button className="btn btn-primary !px-4 !py-2" disabled={!draft.trim() || busy} onClick={save}>
                {busy ? '…' : 'Lưu'}
              </button>
            </div>
          </>
        )}
        <p className="mt-2 text-[13px] leading-snug text-ink-soft">
          Key chỉ lưu trên máy này, không nằm trong file backup, không gửi đi đâu ngoài Google. Đổi máy thì dán lại nha.
        </p>
      </div>

      <div className="py-3">
        <p className="font-bold">Bông được xem gì?</p>
        <p className="mb-2 text-[13px] text-ink-soft">
          Chỉ khi mình hỏi Bông, phần được bật mới gửi tới Google Gemini để trả lời. Không có gì gửi đi tự động.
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
          Lưu ý: với key miễn phí, Google có thể dùng nội dung gửi lên để cải thiện dịch vụ. Chuyện quá riêng tư thì cân nhắc tắt bớt nha.
        </p>
      </div>

      <Confirm
        open={askRemove}
        title="Xoá key khỏi máy này?"
        message="Bông sẽ tạm không nói chuyện được tới khi mình dán key mới. Dữ liệu khác không sao hết."
        okText="Xoá key"
        danger
        onOk={() => {
          setKey('')
          setModel('')
          setAskRemove(false)
          toast('Xoá key rồi nha')
        }}
        onCancel={() => setAskRemove(false)}
      />
    </>
  )
}
