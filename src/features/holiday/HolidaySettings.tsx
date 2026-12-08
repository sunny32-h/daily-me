import Bong from '../../components/Bong'
import { setSetting, type Settings } from '../../db/settings'
import { HOLIDAYS, holidayOn } from './holidays'

/** Cài đặt → Trang trí lễ: tự động theo ngày / tắt / chọn 1 dịp để xem thử. */
export default function HolidaySettings({ settings }: { settings: Settings }) {
  const cur = settings.holiday || 'auto'
  const now = holidayOn(new Date(), settings.birthday)
  const opt = (val: string, label: string, sub: string) => (
    <button
      className={`flex-1 rounded-2xl border-2 px-3 py-2 text-left ${cur === val ? 'border-pink bg-pink-soft' : 'border-line'}`}
      onClick={() => setSetting('holiday', val)}
    >
      <span className="block text-[15px] font-extrabold">{label}</span>
      <span className="block text-[12px] text-ink-soft">{sub}</span>
    </button>
  )
  return (
    <div className="py-3">
      <div className="flex gap-2">
        {opt('auto', '📅 Tự động', now ? `Đang: ${now.emoji} ${now.name}` : 'Tới dịp lễ là tự trang trí')}
        {opt('off', '🚫 Tắt', 'Không trang trí')}
      </div>
      <p className="mt-3 mb-2 text-[13px] text-ink-soft">Hoặc bấm 1 dịp để xem thử (bấm lại Tự động để trở về):</p>
      <div className="grid grid-cols-3 gap-2">
        {HOLIDAYS.map((h) => (
          <button
            key={h.id}
            className={`flex flex-col items-center rounded-2xl border-2 px-1 pt-1 pb-2 ${cur === h.id ? 'border-pink bg-pink-soft' : 'border-line'}`}
            onClick={() => setSetting('holiday', h.id)}
            title={h.desc}
          >
            <Bong pose="hello" size={58} wear={h.wear} />
            <span className="mt-0.5 text-center text-[12px] leading-tight font-bold">
              {h.emoji} {h.name}
            </span>
          </button>
        ))}
      </div>
      <label className="mt-3 flex items-center gap-3">
        <span className="flex-1 text-[15px]">❄️ Hiệu ứng rơi (tuyết, cánh hoa, tim…)</span>
        <input type="checkbox" className="h-5 w-5 accent-[var(--pink)]" checked={settings.holidayFx !== false} onChange={(e) => setSetting('holidayFx', e.target.checked)} />
      </label>
    </div>
  )
}
