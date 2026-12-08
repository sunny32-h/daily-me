import { useState } from 'react'
import { format } from 'date-fns'
import { Confirm, toast } from '../components/ui'
import { cloudReady } from './supabase'
import { resolveFirstSync, sendEmailCode, signInGoogle, signOut, syncNow, useSyncStatus, verifyEmailCode } from './sync'

/** Phần Cài đặt: đăng nhập để lưu dữ liệu lên mây + đồng bộ nhiều máy. */
export default function AccountSection() {
  const st = useSyncStatus()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [askOut, setAskOut] = useState(false)
  const [choice, setChoice] = useState<'cloud' | 'local' | null>(null)

  if (!cloudReady)
    return (
      <p className="py-3 text-[15px] text-ink-soft">
        ☁️ Đăng nhập & lưu lên mây sẽ bật khi app được nối với Supabase. Giờ dữ liệu vẫn nằm an toàn trong máy, nhớ backup nha.
      </p>
    )

  async function act(f: () => Promise<void>, ok?: string) {
    setBusy(true)
    try {
      await f()
      if (ok) toast(ok)
    } catch (e) {
      toast(`Chưa được rồi 🥺 ${(e as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  if (st.state === 'signed-out')
    return (
      <div className="grid gap-3 py-3">
        <p className="text-[15px]">Đăng nhập để dữ liệu được lưu lên mây: đổi máy hay lỡ xoá app vẫn còn nguyên, điện thoại với laptop dùng chung được.</p>
        {!sent ? (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              act(async () => {
                await sendEmailCode(email.trim())
                setSent(true)
              }, 'Em gửi mã vào email rồi nè 📮')
            }}
          >
            <input
              className="field flex-1 !py-2"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="Email của mình"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button className="btn btn-primary !px-4 !py-2" disabled={busy || !/\S+@\S+\.\S+/.test(email)}>
              Gửi mã
            </button>
          </form>
        ) : (
          <form
            className="grid gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              act(() => verifyEmailCode(email.trim(), code.trim()), 'Đăng nhập rồi nè 🐰☁️')
            }}
          >
            <p className="text-sm text-ink-soft">Mở email {email} lấy mã số rồi nhập vào đây nha.</p>
            <div className="flex gap-2">
              <input
                className="field flex-1 !py-2 text-center font-mono text-lg tracking-[0.3em]"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={10}
                placeholder="••••••"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              />
              <button className="btn btn-primary !px-4 !py-2" disabled={busy || code.length < 6}>
                Vào
              </button>
            </div>
            <button type="button" className="text-sm font-bold text-ink-soft underline" onClick={() => setSent(false)}>
              Đổi email / gửi lại mã
            </button>
          </form>
        )}
        <div className="flex items-center gap-2 text-xs text-ink-soft">
          <span className="h-px flex-1 bg-line" />
          hoặc
          <span className="h-px flex-1 bg-line" />
        </div>
        <button className="btn btn-soft" disabled={busy} onClick={() => act(signInGoogle)}>
          <span className="font-black">G</span> Đăng nhập bằng Google
        </button>
        <p className="text-[12px] leading-snug text-ink-soft">
          Trên iPhone, nếu app đã thêm ra màn hình chính thì nên dùng mã email: đăng nhập Google có thể mở sang Safari.
        </p>
      </div>
    )

  const label =
    st.state === 'syncing'
      ? 'Đang đồng bộ…'
      : st.state === 'error'
        ? `Chưa đồng bộ được: ${st.error}`
        : st.lastAt
          ? `Đã đồng bộ lúc ${format(st.lastAt, 'HH:mm')}${st.pending ? ` · còn ${st.pending} món chờ gửi` : ''}`
          : 'Đã đăng nhập'

  return (
    <div className="grid gap-3 py-3">
      <div className="flex items-center gap-3">
        <span className="text-2xl">☁️</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{st.email}</p>
          <p className={`text-[13px] ${st.state === 'error' ? 'text-warn' : 'text-ink-soft'}`}>{label}</p>
        </div>
        <button className="btn btn-ghost !px-3 !py-1.5 text-sm" disabled={st.state === 'syncing'} onClick={() => void syncNow()}>
          🔄
        </button>
      </div>

      {st.state === 'need-choice' && (
        <div className="rounded-2xl bg-warn-soft p-3 text-[15px]">
          <p className="font-bold">Máy này và trên mây đều có dữ liệu 🤔</p>
          <p className="mt-1 text-sm">Trên mây đang có {st.remoteCount} mục. Mình dùng bên nào nè?</p>
          <div className="mt-2 grid gap-2">
            <button className="btn btn-primary !py-2 text-sm" onClick={() => setChoice('cloud')}>
              ☁️ Lấy dữ liệu trên mây về máy này
            </button>
            <button className="btn btn-soft !py-2 text-sm" onClick={() => setChoice('local')}>
              📱 Dùng dữ liệu máy này, thay cho trên mây
            </button>
          </div>
        </div>
      )}

      <button className="btn btn-ghost !py-2 text-sm" onClick={() => setAskOut(true)}>
        Đăng xuất
      </button>

      <Confirm
        open={!!choice}
        title={choice === 'cloud' ? 'Lấy dữ liệu trên mây?' : 'Dùng dữ liệu máy này?'}
        message={
          choice === 'cloud'
            ? 'Dữ liệu đang có trên máy này sẽ được thay bằng dữ liệu trên mây. Muốn chắc ăn thì xuất backup máy này trước nha.'
            : 'Dữ liệu trên mây sẽ được thay bằng dữ liệu của máy này. Máy khác đồng bộ lại cũng sẽ thấy giống máy này.'
        }
        okText="Đồng ý"
        danger
        onOk={() => {
          const c = choice!
          setChoice(null)
          void resolveFirstSync(c)
        }}
        onCancel={() => setChoice(null)}
      />
      <Confirm
        open={askOut}
        title="Đăng xuất khỏi máy này?"
        message="Dữ liệu vẫn còn trong máy và trên mây. Đăng nhập lại là đồng bộ tiếp."
        okText="Đăng xuất"
        onOk={() => {
          setAskOut(false)
          act(signOut, 'Đăng xuất rồi nha')
        }}
        onCancel={() => setAskOut(false)}
      />
    </div>
  )
}
