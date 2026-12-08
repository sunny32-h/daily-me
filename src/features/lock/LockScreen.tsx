import { useState } from 'react'
import Bong from '../../components/Bong'
import PinPad from './PinPad'
import { checkPin } from '../../lib/pin'
import type { Settings } from '../../db/settings'
import { voiceOf } from '../../lib/bong'

export default function LockScreen({ settings, onUnlock }: { settings: Settings; onUnlock: () => void }) {
  const [err, setErr] = useState(0)
  const [forgot, setForgot] = useState(false)
  const v = voiceOf(settings)

  return (
    <div className="safe-top flex min-h-dvh flex-col items-center justify-center px-6 pb-10">
      <Bong pose={err ? 'thinking' : 'hello'} size={110} className="bob" />
      <h1 className="mt-3 text-xl font-extrabold">Chào {v.you} ♡</h1>
      <p className="mt-1 mb-8 text-ink-soft">{err ? 'Chưa đúng rồi, chị thử lại nha' : 'Nhập mã PIN để mở sổ nè'}</p>
      <PinPad
        error={err}
        onComplete={async (pin) => {
          if (await checkPin(pin, settings.pinHash!, settings.pinSalt!)) onUnlock()
          else setErr((e) => e + 1)
        }}
      />
      <button className="btn btn-ghost mt-6 text-sm" onClick={() => setForgot((f) => !f)}>
        Quên mã PIN?
      </button>
      {forgot && (
        <p className="card mt-2 max-w-sm px-4 py-3 text-sm text-ink-soft">
          Mã PIN chỉ nằm trên máy này nên em không lấy lại được. Nếu thật sự quên, {v.p} xoá app Daily Me khỏi màn hình
          chính (dữ liệu trên máy sẽ mất theo), cài lại rồi khôi phục từ file backup gần nhất nha.
        </p>
      )}
    </div>
  )
}
