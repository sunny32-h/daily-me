# Daily Me 🐰♡

*little steps, big changes ♡*

App cá nhân để theo dõi và chăm sóc bản thân, có bé thỏ **Bông** đi cùng. Chạy trên điện thoại như một app (PWA), không có server, không đăng nhập. **Mọi dữ liệu chỉ nằm trên máy.**

> Trạng thái: **Đợt 1 — Nền móng & Hôm nay** (onboarding, mã PIN, theme sáng/tối, màn Hôm nay, nhật ký tâm trạng, backup).

---

## Chạy thử trên máy Mac

Node.js được cài ở `~/.local/node` (không cần mật khẩu máy). Mở **Terminal** và chạy:

```bash
export PATH="$HOME/.local/node/bin:$PATH"
```

```bash
cd ~/Documents/daily-me
```

```bash
npm run dev
```

Mở trình duyệt vào **http://localhost:5173**. Muốn dừng: quay lại Terminal bấm `Ctrl + C`.

> Lệnh `export PATH=…` phải chạy lại mỗi lần mở cửa sổ Terminal mới. Muốn khỏi phải gõ, thêm dòng đó vào cuối file `~/.zshrc`.

### Thử trên điện thoại cùng Wi-Fi
Khi `npm run dev` đang chạy, Terminal in ra dòng `Network: http://192.168.…:5173`. Gõ địa chỉ đó vào Safari trên iPhone. Cách này **không** cài lên màn hình chính được (vì không có HTTPS), chỉ để xem giao diện.

---

## Đưa lên mạng & cài lên iPhone

App cần HTTPS để cài lên màn hình chính, nên đưa lên **GitHub Pages** (miễn phí):

1. Tạo repo `daily-me` trên GitHub và đẩy code lên nhánh `main`.
2. Vào repo → **Settings → Pages → Source** chọn **GitHub Actions**.
3. Mỗi lần đẩy code lên `main`, GitHub tự build và đăng app (xem tiến độ ở tab **Actions**). App nằm ở `https://<tên-github>.github.io/daily-me/`.

Cài lên iPhone: mở link bằng **Safari** → nút **Chia sẻ** → **Thêm vào MH chính**.

---

## Dữ liệu & backup

- Dữ liệu lưu trong IndexedDB của trình duyệt. **Điện thoại và laptop là 2 kho riêng**, không tự đồng bộ.
- Vào **Khác → Cài đặt → Backup → Xuất .zip** để lưu một bản (trên iPhone chọn “Lưu vào Tệp”). File gồm `data.json` + thư mục `photos/`.
- Nhập lại bằng **Nhập .zip** (dữ liệu hiện tại sẽ bị thay thế, app hỏi lại trước).
- Xoá app khỏi màn hình chính = mất dữ liệu trên máy đó. Nhớ backup!

## Giới hạn đã biết
- Không có widget màn hình chính.
- Nhắc nhở chỉ hiện khi mở app.
- Bước chân phải qua Phím tắt iPhone (đợt 3); screen time nhập tay.
- Bản đồ cần mạng (đợt 4).

---

## Ảnh của Bông

Bông hiện được vẽ bằng SVG. Thả ảnh PNG vào `src/assets/bong/` với đúng tên tư thế (xem `src/assets/bong/README.md`) là app tự dùng ảnh đó.

Đổi icon app: sửa Bông trong `src/components/Bong.tsx`, rồi chạy `node scripts/make-icon.mjs`. Icon và màn hình chờ iPhone được tạo tự động khi build.

## Cấu trúc code

| Thư mục | Nội dung |
|---|---|
| `src/db/` | Cơ sở dữ liệu (Dexie): bảng, cài đặt, ngày, việc |
| `src/lib/` | Giọng nói của Bông, ngày giờ, mood, PIN, backup, theme |
| `src/components/` | Bông, thanh điều hướng, bảng trượt, icon |
| `src/features/today` | Màn Hôm nay, check-in, chế độ nhẹ nhàng, random date |
| `src/features/journal` | Nhật ký tâm trạng, lịch mood |
| `src/features/onboarding`, `lock`, `settings`, … | Các màn còn lại |

## Lệnh hay dùng

| Lệnh | Làm gì |
|---|---|
| `npm run dev` | Chạy thử trên máy |
| `npm run build` | Build bản chính thức vào `dist/` |
| `npm run preview` | Xem bản build (có chế độ offline) |
