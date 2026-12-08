import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { format } from 'date-fns'
import { setSetting, type NagLevel, type Pronoun, type Settings, type ThemeMode } from '../../db/settings'
import { Confirm, PageTitle, toast } from '../../components/ui'
import { IconBack } from '../../components/icons'
import { nagLine, voiceOf } from '../../lib/bong'
import AiSettings from '../bong/AiSettings'
import AccountSection from '../../sync/AccountSection'
import { BackupError, downloadBlob, exportZip, fmtBytes, importZip, storageUsage, wipeAll } from '../../lib/backup'

export default function SettingsPage({ settings }: { settings: Settings }) {
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const backupRef = useRef<HTMLElement>(null)
  const v = voiceOf(settings)

  useEffect(() => {
    if (sp.get('muc') === 'backup') backupRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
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
          <div className="flex items-center justify-between">
            <span className="font-bold">Độ gắt khi nhắc</span>
            <Choice<NagLevel>
              value={settings.nagLevel}
              onChange={(n) => setSetting('nagLevel', n)}
              options={[
                ['hien', 'Hiền'],
                ['vua', 'Vừa'],
                ['lay', 'Lầy'],
              ]}
            />
          </div>
          <p className="mt-2 rounded-2xl bg-lilac-soft px-3 py-2 text-sm">
            “{nagLine(v, 'đi gym', settings.nagLevel === 'hien' ? 1 : settings.nagLevel === 'vua' ? 2 : 3, settings.nagLevel)}”
          </p>
        </div>
      </Section>


      <section ref={backupRef} className="scroll-mt-4">
        <BackupSection settings={settings} />
      </section>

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
          <li>Dù có lưu lên mây, thỉnh thoảng xuất backup vẫn là thói quen tốt nha.</li>
          <li>Nhắc nhở chỉ hiện khi mở app. Không có widget màn hình chính.</li>
          <li>Bước chân lấy qua Phím tắt iPhone; screen time nhập tay. Bản đồ cần mạng.</li>
        </ul>
      </Section>

      <DangerSection />

      <p className="mt-6 text-center font-hand text-lg text-ink-soft">Daily Me · little steps, big changes ♡</p>
    </div>
  )
}

/* ---------------- Backup ---------------- */
function BackupSection({ settings }: { settings: Settings }) {
  const [usage, setUsage] = useState<Awaited<ReturnType<typeof storageUsage>>>(null)
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<File | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const v = voiceOf(settings)

  useEffect(() => {
    storageUsage().then(setUsage)
  }, [busy])

  return (
    <Section title="Backup">
      <p className="pt-3 text-[15px] text-ink-soft">
        {settings.lastBackupAt
          ? `Lần backup gần nhất: ${format(settings.lastBackupAt, 'HH:mm dd/MM/yyyy')}`
          : `${v.P} chưa backup lần nào nè. Làm một bản cho chắc nha 📦`}
      </p>
      {usage && (
        <p className="pt-1 text-[15px] text-ink-soft">
          Đang dùng {fmtBytes(usage.used)} trên máy{usage.persisted ? ' · đã được giữ lâu dài ✓' : ''}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 py-3">
        <button
          className="btn btn-primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              const { blob, filename } = await exportZip()
              const r = await downloadBlob(blob, filename)
              if (r !== 'cancelled') {
                await setSetting('lastBackupAt', Date.now())
                toast('Xuất backup xong rồi nè 📦')
              }
            } catch (e) {
              console.warn(e)
              toast('Em xuất chưa được, thử lại nha 🥺')
            } finally {
              setBusy(false)
            }
          }}
        >
          {busy ? 'Đang gói…' : '⬇️ Xuất .zip'}
        </button>
        <button className="btn btn-soft" disabled={busy} onClick={() => fileRef.current?.click()}>
          ⬆️ Nhập .zip
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".zip,application/zip"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) setPending(f)
            e.target.value = ''
          }}
        />
      </div>
      <p className="pb-3 text-sm text-ink-soft">
        Trên iPhone, bấm Xuất rồi chọn “Lưu vào Tệp” để cất vào iCloud Drive hoặc máy.
      </p>
      <Confirm
        open={!!pending}
        title="Nhập backup này?"
        message={
          <>
            Toàn bộ dữ liệu hiện tại trên máy sẽ bị <b>thay bằng</b> dữ liệu trong file
            <br />
            <span className="text-sm">{pending?.name}</span>
          </>
        }
        okText="Ghi đè"
        danger
        onCancel={() => setPending(null)}
        onOk={async () => {
          const f = pending!
          setPending(null)
          setBusy(true)
          try {
            await importZip(f)
            toast('Khôi phục xong rồi nè ♡')
          } catch (e) {
            toast(e instanceof BackupError ? e.message : 'Em đọc file chưa được, thử lại nha 🥺')
            console.warn(e)
          } finally {
            setBusy(false)
          }
        }}
      />
    </Section>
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
        message="Nhật ký, việc, mood… trên máy này sẽ mất hết. Nếu chưa backup thì không lấy lại được đâu."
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
          className={`bounce rounded-full px-3.5 py-1.5 text-[14px] font-extrabold transition-colors ${
            value === k ? 'bg-pink text-on-pink shadow-soft' : 'text-ink-soft'
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  )
}
