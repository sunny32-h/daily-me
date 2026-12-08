import { useState } from 'react'
import { format } from 'date-fns'
import { Confirm, toast } from '../components/ui'
import { cloudReady } from './supabase'

/** Đăng nhập Google chỉ hiện khi đã bật Google trong Supabase (biến VITE_GOOGLE_LOGIN=1). */
const GOOGLE = import.meta.env.VITE_GOOGLE_LOGIN === '1'
import { resetPassword, resolveFirstSync, setNewPassword, signInEmail, signInGoogle, signOut, signUpEmail, syncNow, useSyncStatus } from './sync'

/** Phần Cài đặt: đăng nhập để lưu dữ liệu lên mây + đồng bộ nhiều máy. */
export default function AccountSection() {
  const st = useSyncStatus()
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [waitConfirm, setWaitConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [askOut, setAskOut] = useState(false)
  const [choice, setChoice] = useState<'cloud' | 'local' | null>(null)

  if (!cloudReady)
    return (
      <p className="py-3 text-[15px] text-ink-soft">
        ☁️ Đăng nhập & lưu lên mây sẽ bật khi app được nối với Supabase. Giờ dữ liệu vẫn nằm an toàn trong máy.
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

  if (st.recovering)
    return (
      <form
        className="grid gap-2 py-3"
        onSubmit={(e) => {
          e.preventDefault()
          act(() => setNewPassword(pw), 'Đổi mật khẩu xong rồi nè 🔑')
        }}
      >
        <p className="font-bold">Đặt mật khẩu mới nha</p>
        <input className="field !py-2" type={showPw ? 'text' : 'password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="new-password" placeholder="Mật khẩu mới (ít nhất 6 ký tự)" value={pw} onChange={(e) => setPw(e.target.value)} />
        <button className="btn btn-primary" disabled={busy || pw.length < 6}>
          Lưu mật khẩu
        </button>
      </form>
    )

  if (st.state === 'signed-out')
    return (
      <div className="grid gap-3 py-3">
        <p className="text-[15px]">Đăng nhập để dữ liệu được lưu lên mây: đổi máy hay lỡ xoá app vẫn còn nguyên, điện thoại với laptop dùng chung được.</p>
        {waitConfirm ? (
          <div className="rounded-2xl bg-lilac-soft p-3 text-[15px]">
            <p className="font-bold">Em gửi email xác nhận tới {email} rồi 📮</p>
            <p className="mt-1 text-sm">
              Mở email, bấm link xác nhận (mở ở đâu cũng được), rồi quay lại đây bấm <b>Đăng nhập</b> bằng email + mật khẩu vừa đặt nha.
            </p>
            <button
              className="btn btn-primary mt-2 w-full !py-2 text-sm"
              onClick={() => {
                setWaitConfirm(false)
                setMode('in')
              }}
            >
              Mình xác nhận rồi, đăng nhập
            </button>
          </div>
        ) : (
          <form
            className="grid gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (mode === 'in') act(() => signInEmail(email.trim(), pw), 'Đăng nhập rồi nè 🐰☁️')
              else
                act(async () => {
                  const r = await signUpEmail(email.trim(), pw)
                  if (r === 'confirm') setWaitConfirm(true)
                  else toast('Tạo tài khoản xong rồi nè 🐰☁️')
                })
            }}
          >
            <div className="flex rounded-full bg-pink-soft p-1 text-sm font-extrabold">
              {(['in', 'up'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`flex-1 rounded-full py-1.5 ${mode === m ? 'bg-card-solid' : 'text-ink-soft'}`}
                  onClick={() => setMode(m)}
                >
                  {m === 'in' ? 'Đăng nhập' : 'Tạo tài khoản'}
                </button>
              ))}
            </div>
            <input
              className="field !py-2"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <div className="relative">
              <input
                className="field !py-2 w-full pr-12"
                type={showPw ? 'text' : 'password'}
                autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder={mode === 'in' ? 'Mật khẩu' : 'Đặt mật khẩu (ít nhất 6 ký tự)'}
                value={pw}
                onChange={(e) => setPw(e.target.value)}
              />
              <button
                type="button"
                className="absolute right-2 top-1/2 -translate-y-1/2 px-2 text-lg"
                aria-label={showPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                onClick={() => setShowPw((v) => !v)}
              >
                {showPw ? '🙈' : '👁'}
              </button>
            </div>
            <button className="btn btn-primary" disabled={busy || !/\S+@\S+\.\S+/.test(email) || pw.length < 6}>
              {busy ? '…' : mode === 'in' ? 'Đăng nhập' : 'Tạo tài khoản'}
            </button>
            {mode === 'in' && (
              <button
                type="button"
                className="text-sm font-bold text-ink-soft underline"
                disabled={busy || !/\S+@\S+\.\S+/.test(email)}
                onClick={() => act(() => resetPassword(email.trim()), 'Em gửi link đặt lại mật khẩu vào email rồi nha 📮')}
              >
                Quên mật khẩu?
              </button>
            )}
          </form>
        )}
        {GOOGLE && (
          <>
        <div className="flex items-center gap-2 text-xs text-ink-soft">
          <span className="h-px flex-1 bg-line" />
          hoặc
          <span className="h-px flex-1 bg-line" />
        </div>
        <button className="btn btn-soft" disabled={busy} onClick={() => act(signInGoogle)}>
          <span className="font-black">G</span> Đăng nhập bằng Google
        </button>
        <p className="text-[12px] leading-snug text-ink-soft">
          Trên iPhone, nếu app đã thêm ra màn hình chính thì nên dùng email + mật khẩu: đăng nhập Google có thể mở sang Safari.
        </p>
          </>
        )}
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
            ? 'Dữ liệu đang có trên máy này sẽ được thay bằng dữ liệu trên mây.'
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
