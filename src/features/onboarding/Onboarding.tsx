import { useState } from 'react'
import Bong from '../../components/Bong'
import { setSettings, type Pronoun, type ThemeMode } from '../../db/settings'
import { seedDefaults } from '../../db/db'
import { applyTheme } from '../../lib/theme'
import { todayKey } from '../../lib/date'
import { Sheet, ToastHost } from '../../components/ui'
import AccountSection from '../../sync/AccountSection'
import { cloudReady } from '../../sync/supabase'

type Step = 'welcome' | 'name' | 'pronoun' | 'theme'

export default function Onboarding({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState<Step>('welcome')
  const [name, setName] = useState('')
  const [pronoun, setPronoun] = useState<Pronoun>('chị')
  const [theme, setTheme] = useState<ThemeMode>('system')
  const [login, setLogin] = useState(false)

  const P = pronoun.charAt(0).toUpperCase() + pronoun.slice(1)
  const you = name ? `${pronoun} ${name.trim()}` : pronoun

  const finish = async () => {
    await seedDefaults()
    await setSettings({
      name: name.trim(),
      pronoun,
      theme,
      firstUseDate: todayKey(),
      onboarded: true,
    })
    onDone()
  }

  // 3 chấm cho 3 bước: tên · xưng hô · giao diện
  const idx = { welcome: -1, name: 0, pronoun: 1, theme: 2 }[step]
  const dots = (
    <div className="mb-6 flex justify-center gap-2">
      {[0, 1, 2].map((i) => (
        <span key={i} className={`h-2 rounded-full transition-all ${i === idx ? 'w-6 bg-pink' : 'w-2 bg-line'}`} />
      ))}
    </div>
  )

  return (
    <div className="safe-top mx-auto flex min-h-dvh max-w-[480px] flex-col px-6 pb-[max(24px,env(safe-area-inset-bottom))]">
      {step === 'welcome' && (
        <div className="pop-in flex flex-1 flex-col items-center justify-center text-center">
          <Bong pose="star-cloud" size={210} className="bob" />
          <h1 className="mt-6 text-4xl font-extrabold">Daily Me</h1>
          <p className="mt-2 font-hand text-2xl text-pink">little steps, big changes ♡</p>
          <p className="mt-6 max-w-xs text-ink-soft">
            Em là Bông nè! Em sẽ cùng giữ lại những ngày bình thường của mình, từng chút một ✨
          </p>
          <button className="btn btn-primary mt-10 w-full max-w-xs text-lg" onClick={() => setStep('name')}>
            Bắt đầu
          </button>
          {cloudReady && (
            <button className="mt-4 text-sm font-bold text-ink-soft underline" onClick={() => setLogin(true)}>
              Mình có tài khoản rồi, đăng nhập để lấy lại dữ liệu
            </button>
          )}
          <ToastHost />
          <Sheet open={login} onClose={() => setLogin(false)} title="Đăng nhập ☁️">
            <AccountSection />
            <p className="mt-2 text-center text-[13px] text-ink-soft">Đăng nhập xong em tự lấy dữ liệu về, đợi em xíu nha.</p>
          </Sheet>
        </div>
      )}

      {step === 'name' && (
        <form
          className="pop-in flex flex-1 flex-col justify-center"
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim()) setStep('pronoun')
          }}
        >
          {dots}
          <Bong pose="hello" size={120} className="mx-auto" />
          <h1 className="mt-4 text-center text-2xl font-extrabold">Em gọi mình là gì nè?</h1>
          <input
            className="field mt-6 text-center text-lg font-bold"
            placeholder="Tên của mình"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={30}
            autoFocus
          />
          <button className="btn btn-primary mt-6" disabled={!name.trim()}>
            Tiếp nha
          </button>
        </form>
      )}

      {step === 'pronoun' && (
        <div className="pop-in flex flex-1 flex-col justify-center">
          {dots}
          <Bong pose="happy-jump" size={120} className="mx-auto" />
          <h1 className="mt-4 text-center text-2xl font-extrabold">Em gọi {name.trim()} là…</h1>
          <div className="mt-6 grid grid-cols-3 gap-3">
            {(['chị', 'anh', 'bạn'] as Pronoun[]).map((p) => (
              <button
                key={p}
                aria-pressed={pronoun === p}
                className={`bounce card py-4 text-lg font-extrabold ${pronoun === p ? '!border-pink !bg-pink-soft' : ''}`}
                onClick={() => setPronoun(p)}
              >
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </button>
            ))}
          </div>
          <p className="mt-5 text-center text-ink-soft">
            “Chào {you} ♡ Hôm nay {pronoun} cũng đã làm rất tốt rồi đó!”
          </p>
          <button className="btn btn-primary mt-6" onClick={() => setStep('theme')}>
            Tiếp nha
          </button>
        </div>
      )}

      {step === 'theme' && (
        <div className="pop-in flex flex-1 flex-col justify-center">
          {dots}
          <Bong pose="sleep" size={110} className="mx-auto" />
          <h1 className="mt-4 text-center text-2xl font-extrabold">{P} thích sáng hay tối?</h1>
          <div className="mt-6 grid gap-3">
            {(
              [
                ['light', '☀️ Sáng', 'Hồng pastel nhẹ nhàng'],
                ['dark', '🌙 Tối', 'Tím than êm mắt'],
                ['system', '📱 Theo máy', 'Tự đổi theo iPhone'],
              ] as [ThemeMode, string, string][]
            ).map(([m, label, sub]) => (
              <button
                key={m}
                aria-pressed={theme === m}
                className={`bounce card flex items-center justify-between px-5 py-4 text-left ${theme === m ? '!border-pink !bg-pink-soft' : ''}`}
                onClick={() => {
                  setTheme(m)
                  applyTheme(m)
                }}
              >
                <span className="text-lg font-extrabold">{label}</span>
                <span className="text-sm text-ink-soft">{sub}</span>
              </button>
            ))}
          </div>
          <button className="btn btn-primary mt-8 text-lg" onClick={finish}>
            Vào app thôi ♡
          </button>
        </div>
      )}
    </div>
  )
}
