import HolidaySettings from '../holiday/HolidaySettings'
import { MusicPanel } from '../../components/MusicButton'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { setSetting, type Pronoun, type Settings, type ThemeMode } from '../../db/settings'
import { MOOD_INFO, setMoodMode, useBongMood, type MoodMode } from '../../lib/bongMood'
import { Confirm, PageTitle } from '../../components/ui'
import { IconBack } from '../../components/icons'
import { nagLine, voiceOf } from '../../lib/bong'
import Bong from '../../components/Bong'
import AiSettings from '../bong/AiSettings'
import AccountSection from '../../sync/AccountSection'
import { wipeAll } from '../../lib/backup'

export default function SettingsPage({ settings }: { settings: Settings }) {
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const v = voiceOf(settings)
  const moodNow = useBongMood()

  useEffect(() => {
  }, [sp])

  return (
    <div className="pop-in">
      <button className="bounce -ml-2 mb-1 rounded-full p-2" aria-label="Quay lại" onClick={() => nav('/khac')}>
        <IconBack />
      </button>
      <PageTitle>Cài đặt</PageTitle>

      <Section title="Về mình">
        <Row label="Tên">
          <input
            className="field !py-2 text-right font-bold"
            defaultValue={settings.name}
            maxLength={30}
            onBlur={(e) => e.target.value.trim() && setSetting('name', e.target.value.trim())}
          />
        </Row>
        <Row label="Bông gọi mình là">
          <Choice<Pronoun>
            value={settings.pronoun}
            onChange={(p) => setSetting('pronoun', p)}
            options={[
              ['chị', 'Chị'],
              ['anh', 'Anh'],
              ['bạn', 'Bạn'],
            ]}
          />
        </Row>
        <Row label="Giao diện">
          <Choice<ThemeMode>
            value={settings.theme}
            onChange={(t) => setSetting('theme', t)}
            options={[
              ['light', '☀️'],
              ['dark', '🌙'],
              ['system', '📱'],
            ]}
          />
        </Row>
        <div className="py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold whitespace-nowrap">Tính khí Bông</span>
            <Choice<MoodMode>
              value={moodNow.mode}
              onChange={setMoodMode}
              options={[
                ['auto', '✨ Tự động'],
                ['hien', '🐰'],
                ['kho-chiu', '😤'],
                ['gian', '💢'],
              ]}
            />
          </div>
          <div className="mt-2 flex items-center gap-2 rounded-2xl bg-lilac-soft px-3 py-2 text-sm">
            <Bong pose="hello" size={44} />
            <p>
              <b>
                {MOOD_INFO[moodNow.mood].emoji} {MOOD_INFO[moodNow.mood].chip}
                {moodNow.why ? `: ${moodNow.why}` : ''}
              </b>
              <br />“{nagLine(v, 'đi gym', 2, moodNow.mood)}”
            </p>
          </div>
          <p className="mt-1.5 text-[13px] text-ink-soft">
            Tự động: Bông tự xem {v.p} sống mấy ngày qua (thức khuya, deadline, việc để dành…) rồi hiền / khó chịu / giận. Khi {v.p} buồn hay đang ở chế độ nhẹ nhàng, Bông luôn hiền lại.
          </p>
        </div>
      </Section>



      <Section title="Nhạc nền 🎵">
        <MusicPanel />
      </Section>

      <Section title="Trang trí lễ 🎄">
        <HolidaySettings settings={settings} />
      </Section>

      <Section title="Tài khoản ☁️">
        <AccountSection />
      </Section>

      <Section title="Bông AI 🐰✨">
        <AiSettings settings={settings} />
      </Section>

      <Section title="Cần biết nè">
        <ul className="grid list-disc gap-1.5 py-3 pl-5 text-[15px] text-ink-soft">
          <li>
            <b className="text-ink">Chưa đăng nhập thì dữ liệu chỉ nằm trên máy này.</b> Đăng nhập ở mục Tài khoản để lưu lên mây
            và dùng chung nhiều máy.
          </li>
          <li>Nhắc nhở chỉ hiện khi mở app. Không có widget màn hình chính.</li>
          <li>Bước chân lấy qua Phím tắt iPhone; screen time nhập tay. Bản đồ cần mạng.</li>
        </ul>
      </Section>

      <DangerSection />

      <p className="mt-6 text-center font-hand text-lg text-ink-soft">Daily Me · little steps, big changes ♡</p>
    </div>
  )
}

/* ---------------- Xoá toàn bộ ---------------- */
function DangerSection() {
  const [step, setStep] = useState(0)
  return (
    <Section title="Xoá dữ liệu">
      <button className="btn my-3 w-full bg-warn-soft text-ink" onClick={() => setStep(1)}>
        Xoá toàn bộ dữ liệu
      </button>
      <Confirm
        open={step === 1}
        title="Xoá hết thật hả?"
        message="Nhật ký, việc, mood… trên máy này sẽ mất hết. Nếu đã đăng nhập thì dữ liệu trên mây vẫn còn, đăng nhập lại là lấy về được. Chưa đăng nhập thì mất luôn đó."
        okText="Tiếp tục"
        danger
        onCancel={() => setStep(0)}
        onOk={() => setStep(2)}
      />
      <Confirm
        open={step === 2}
        title="Lần cuối nha 🥺"
        message="Em hỏi lại lần nữa cho chắc: xoá vĩnh viễn toàn bộ dữ liệu?"
        okText="Xoá vĩnh viễn"
        cancelText="Thôi, giữ lại"
        danger
        onCancel={() => setStep(0)}
        onOk={async () => {
          await wipeAll()
          window.location.replace(window.location.pathname)
        }}
      />
    </Section>
  )
}

/* ---------------- Khối dùng chung ---------------- */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-4">
      <h2 className="mb-2 px-1 text-sm font-extrabold tracking-wide text-ink-soft uppercase">{title}</h2>
      <div className="card divide-y divide-line px-4">{children}</div>
    </section>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <span className="shrink-0 font-bold">{label}</span>
      <div className="flex min-w-0 justify-end">{children}</div>
    </div>
  )
}

function Choice<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (v: T) => void
  options: [T, string][]
}) {
  return (
    <div className="flex rounded-full bg-pink-soft p-1">
      {options.map(([k, l]) => (
        <button
          key={k}
          aria-pressed={value === k}
          onClick={() => onChange(k)}
          className={`bounce rounded-full px-3.5 py-1.5 whitespace-nowrap text-[14px] font-extrabold transition-colors ${
            value === k ? 'bg-pink text-on-pink shadow-soft' : 'text-ink-soft'
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  )
}
