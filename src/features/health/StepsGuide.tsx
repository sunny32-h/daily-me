import { useState } from 'react'
import { updateDay } from '../../db/days'
import { todayKey } from '../../lib/date'
import { BongSays, SubPage, toast } from '../../components/ui'
import { useVoice } from '../../lib/useVoice'

/** Đọc số bước từ bảng tạm (Phím tắt "Sao chép vào bảng tạm"). */
export async function pasteSteps(): Promise<number | null> {
  try {
    const t = await navigator.clipboard.readText()
    const n = Math.round(Number(t.replace(/[^\d.,]/g, '').replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.')))
    if (!Number.isFinite(n) || n <= 0 || n > 200000) return null
    await updateDay(todayKey(), { steps: n })
    return n
  } catch {
    return null
  }
}

export default function StepsGuide() {
  const v = useVoice()
  const [copied, setCopied] = useState(false)
  const base = `${location.origin}${location.pathname}`
  const url = `${base}#/import?date=`
  return (
    <SubPage title="Kết nối bước chân 👟" back="/suc-khoe">
      <BongSays pose="gym" size={72}>
        Web app không tự đọc app Sức khoẻ được, nên mình nhờ <b>Phím tắt</b> (Shortcuts) của iPhone chuyển số bước sang nha {v.p}.
      </BongSays>

      <section className="card mt-4 p-4">
        <h2 className="font-extrabold">Cách 1 — Dán số bước (khuyên dùng)</h2>
        <p className="mt-1 text-sm text-ink-soft">Chạy được với app trên màn hình chính.</p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px]">
          <li>
            Mở app <b>Phím tắt</b> → bấm <b>+</b> để tạo phím tắt mới, đặt tên “Bước chân Daily Me”.
          </li>
          <li>
            Thêm tác vụ <b>Tìm mẫu sức khoẻ</b>: Loại = <b>Bước</b>, Ngày bắt đầu = <b>Hôm nay</b>.
          </li>
          <li>
            Thêm tác vụ <b>Tính thống kê</b>: chọn <b>Tổng</b>.
          </li>
          <li>
            Thêm tác vụ <b>Sao chép vào bảng tạm</b>.
          </li>
          <li>Chạy phím tắt, rồi mở Daily Me và bấm nút dưới đây:</li>
        </ol>
        <button
          className="btn btn-primary mt-3 w-full"
          onClick={async () => {
            const n = await pasteSteps()
            toast(n ? `Lưu ${n.toLocaleString('vi-VN')} bước cho hôm nay rồi 👟✨` : `Em chưa thấy số bước trong bảng tạm nè ${v.p}`)
          }}
        >
          📋 Dán số bước hôm nay
        </button>
      </section>

      <section className="card mt-4 p-4">
        <h2 className="font-extrabold">Cách 2 — Mở link tự lưu</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Tiện khi chạy tự động, nhưng iPhone sẽ mở link bằng <b>Safari</b>. Dữ liệu trong Safari và trong app ở màn hình chính là <b>2 kho riêng</b>, nên cách này chỉ hợp nếu {v.p} dùng Daily Me trong Safari.
        </p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px]">
          <li>Làm bước 1–3 như trên.</li>
          <li>
            Thêm tác vụ <b>Văn bản</b>, dán link này rồi chèn biến <b>Ngày hiện tại</b> (định dạng yyyy-MM-dd) và <b>Thống kê</b>:
          </li>
        </ol>
        <code className="mt-2 block rounded-2xl bg-lilac-soft px-3 py-2 text-[13px] break-all">
          {url}
          <i>[Ngày]</i>&steps=<i>[Thống kê]</i>
        </code>
        <button
          className="btn btn-soft mt-2 w-full !py-2 text-sm"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(`${url}&steps=`)
              setCopied(true)
            } catch {
              toast('Em chưa sao chép được, ' + v.p + ' giữ tay vào link để chép nha')
            }
          }}
        >
          {copied ? 'Chép rồi ✓' : 'Chép link mẫu'}
        </button>
        <ol start={3} className="mt-3 list-decimal space-y-2 pl-5 text-[15px]">
          <li>
            Thêm tác vụ <b>Mở URL</b>.
          </li>
        </ol>
      </section>

      <section className="card mt-4 p-4">
        <h2 className="font-extrabold">⏰ Cho chạy mỗi tối</h2>
        <p className="mt-1 text-[15px]">
          Trong Phím tắt → tab <b>Tự động hoá</b> → <b>+</b> → <b>Thời gian trong ngày</b> (vd 21:30) → chọn <b>Chạy ngay</b> → chọn phím tắt vừa tạo. Tối nào mở Daily Me chỉ cần bấm “Dán số bước” là xong.
        </p>
        <p className="mt-2 text-sm text-ink-soft">Không thích rườm rà thì cứ nhập tay ở màn Hôm nay nha, em không chê đâu ♡</p>
      </section>
    </SubPage>
  )
}
