# Daily Me 🐰♡

*little steps, big changes ♡*

App cá nhân để theo dõi và chăm sóc bản thân, có bé thỏ **Bông** đi cùng. Chạy trên điện thoại như một app (PWA), không có server, không đăng nhập. **Mọi dữ liệu chỉ nằm trên máy.**

> Trạng thái: **Đợt 5 — Bông AI** xong (cả 5 đợt đã xong).
> - Đợt 1: onboarding, theme sáng/tối, màn Hôm nay, nhật ký tâm trạng.
> - Đợt 2: nhật ký ảnh (lưới/lịch/story), lịch ngày/tuần/tháng, việc, thói quen + chuỗi 🔥, nhắc nhở tăng dần, chia nhỏ việc bị dời, Inbox, "Đã làm được".
> - Đợt 3: sức khoẻ + biểu đồ tuần, bước chân qua Phím tắt, screen time, gym, kinh nguyệt (dự đoán), body diary, sổ tiền (ngân sách, khoản cố định, heo đất, thống kê), học tập (TKB, deadline, GPA, Pomodoro). Bỏ mã PIN theo ý chủ app.
> - Đợt 4: sách/phim, mục tiêu năm, wish jar + bucket list, người quen + nhắc sinh nhật, bản đồ ký ức, thư gửi tương lai, Bông lớn lên theo số ngày dùng, 19 huy hiệu.
> - Đợt 5: Bông AI (Gemini, chạy qua máy chủ Supabase, cần đăng nhập): chat 3 chế độ (Tâm sự / Phân tích / Lên kế hoạch, thêm việc thẳng vào lịch), Bông đọc nhật ký, Bông đoán loại Inbox, Tổng kết tuần/tháng/năm + thư của Bông, tự tìm quy luật trong dữ liệu, Reset tháng.
> - Thêm: Bông AI tự nói theo dữ liệu ở Hôm nay, Tiền, Sức khoẻ, Kinh nguyệt, Thói quen, Học tập, Gym (1 lần/ngày mỗi trang). Đăng nhập + lưu lên mây bằng Supabase (cách nối: xem [SUPABASE.md](SUPABASE.md)).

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

## Dữ liệu & đăng nhập

- Dữ liệu lưu ngay trong máy (IndexedDB), nên không có mạng vẫn dùng được.
- Đăng nhập (**Khác → Cài đặt → Tài khoản ☁️**) thì dữ liệu và ảnh tự lưu lên mây (Supabase) và đồng bộ giữa điện thoại với laptop. Cách cài: xem [SUPABASE.md](SUPABASE.md).
- Chưa đăng nhập mà xoá app khỏi màn hình chính thì mất dữ liệu trên máy đó.

## Tin tức & chứng khoán
- **Khác → 📰 Tin tức & chứng khoán**, và một thẻ trên màn Hôm nay. Mỗi sáng (sau 5h) máy chủ lấy tin mới từ các chuyên mục RSS của VnExpress, Bông (Gemini) đọc rồi tóm tắt; bấm vào nguồn để mở bài gốc.
- Chứng khoán: VN-Index, HNX và các mã mình tự thêm, giá đóng cửa theo ngày lấy từ VNDirect (số thật, không qua AI). Chỉ để tham khảo, Bông không khuyên mua bán.
- **Khác → 🍿 Gợi ý phim & sách**: Bông chọn 6 phim từ bảng Netflix Top 10 toàn cầu tuần này, và 5 cuốn sách theo nhận xét của Bông về mình. Tên phim/sách được tra lại trên Wikipedia (và Open Library cho sách) để chắc là có thật, đúng tên, kèm ảnh bìa và tóm tắt nội dung ngắn; cuốn nào tra không ra thì Bông bỏ, không bịa. Bấm "+ Muốn xem/đọc" để thêm vào Sách/Phim.
- **🙋 Bông hỏi nè** (thẻ trên Hôm nay hoặc mục Khác): Bông hỏi những gì hôm nay còn thiếu + vài câu để hiểu mình hơn. Trả lời tự nhiên một chỗ, Bông tự ghi vào mood, giấc ngủ, nước, chi tiêu, việc, thói quen, sách/phim, người quen, điều ước… Có nút Hoàn tác. Những điều Bông biết về mình xem/xoá được ở cuối trang.
- Máy chủ chỉ lấy giùm từ 3 trang (VnExpress, VNDirect, Netflix Top 10) (danh sách `FEED_HOSTS` trong `supabase/functions/bong-ai/index.ts`).

## Trang chủ theo tâm trạng ✨

Thẻ **"Hôm nay hợp với chị"** ở đầu màn Hôm nay: Bông AI đọc 14 ngày gần đây (mood, năng lượng, giấc ngủ, nhật ký, lịch học/việc, chỉ phần dữ liệu đã cho phép gửi AI) rồi chọn 3–4 việc hợp nhất lúc này (game nào, gym, tin tức, phim/sách, chăm mình, nhật ký, học…) kèm lý do, và xếp lại các thẻ bên dưới theo mức hợp. Bông nghĩ lại khi mình check-in mood/năng lượng/giấc ngủ mới hoặc sang buổi khác trong ngày; bấm 🔄 để nghĩ lại ngay. Không có AI thì Bông tự đoán theo vài quy tắc đơn giản (`src/features/today/homePlan.ts`).

## Trò chơi 🎮 & nhạc nền 🎵

**Khác → 🎮 Trò chơi** có 12 trò:
- Giải trí: Bông hứng sao, Hái dâu, Kẹo trái cây (ghép 3), Bong bóng tính.
- Rèn não: Lật thẻ nhớ, Tính nhanh, Màu chữ đánh lừa, Vườn hoa nhớ nhạc, Săn số, Trượt ô, Mắt tinh, Nhớ chỗ sao.

Mỗi ngày Bông chọn 3 trò rèn não làm "bài tập não hôm nay", có chuỗi ngày chơi và kỷ lục từng trò (lưu trên máy, không cần mạng, không tốn lượt AI).

**Nhạc nền**: nút 🎵 ở màn Hôm nay, trang Trò chơi và Cài đặt. 6 bài (hộp nhạc, lofi, vườn sáng sớm, mưa đêm, Giáng sinh, vui nhộn) do app tự chơi bằng Web Audio (`src/lib/music.ts`), không dùng file nhạc nên không lo bản quyền. "Tự chọn" đổi bài theo giờ trong ngày, dịp lễ, và khi vào game. Nhạc bắt đầu sau lần chạm đầu tiên (trình duyệt bắt vậy) và tự dừng khi tắt màn hình.

## Trang trí ngày lễ 🎄

App tự đổi trang trí theo dịp: Noel (cây thông, tuyết rơi, dây đèn, Bông đội mũ ông già Noel + khăn quàng), Năm mới (pháo hoa), Tết (lồng đèn, hoa mai, bánh chưng, lì xì), Valentine, 8/3, 20/10, Trung thu (trăng, lồng đèn ông sao), Halloween và sinh nhật mình. Có thiệp chúc trên màn Hôm nay (bấm ✕ để ẩn trong ngày). Chọn theme hoặc tắt hiệu ứng ở **Cài đặt → Trang trí lễ**. Ngày Tết và Trung thu âm lịch đã ghi sẵn đến 2032.

## Giới hạn đã biết
- Không có widget màn hình chính.
- Nhắc nhở chỉ hiện khi đang mở app (iPhone không cho web app gửi thông báo nền ổn định). Mỗi việc/thói quen có giờ: tới giờ nhắc lần 1, sau 30 phút chưa xong thì nhắc lần 2, rồi lần 3 tuỳ độ gắt.
- Ảnh được thu nhỏ còn tối đa 1600px để đỡ tốn bộ nhớ máy.
- Bước chân phải qua Phím tắt iPhone; screen time nhập tay. Phím tắt "Mở URL" sẽ mở bằng Safari — mà Safari và app trên màn hình chính là 2 kho dữ liệu riêng, nên với app trên màn hình chính hãy dùng cách "Sao chép vào bảng tạm" rồi bấm "Dán số bước" trong app (xem Khác → Sức khoẻ → Kết nối bước chân).
- Bản đồ cần mạng để tải nền bản đồ (OpenStreetMap). Ảnh và ghim vẫn lưu trong máy.
- Bông AI cần mạng và cần đăng nhập. Key Gemini nằm trong Secrets của Supabase (không ở trong code hay GitHub), app gọi qua hàm `bong-ai`. Bông dùng Gemini Flash Lite (bản mới nhất → 3.5 → 3.1, gói miễn phí mỗi bản 500 lượt/ngày) cho nhanh, hết lượt thì thử 3.8 Flash → 3.6 Flash → Gemini 4 Hydrogen (mỗi bản chỉ 20 lượt/ngày) (danh sách `MODEL_CHAIN` trong `src/lib/ai.ts`); model nào hết lượt thì tạm bỏ qua khoảng 1 tiếng. Không giới hạn lượt. Chỉ dữ liệu được bật mới gửi tới Google; kinh nguyệt và ảnh mặc định tắt.

---

## Ảnh của Bông

Bông hiện được vẽ bằng SVG. Thả ảnh PNG vào `src/assets/bong/` với đúng tên tư thế (xem `src/assets/bong/README.md`) là app tự dùng ảnh đó.

Đổi icon app: sửa Bông trong `src/components/Bong.tsx`, rồi chạy `node scripts/make-icon.mjs`. Icon và màn hình chờ iPhone được tạo tự động khi build.

## Cấu trúc code

| Thư mục | Nội dung |
|---|---|
| `src/db/` | Cơ sở dữ liệu (Dexie): bảng, cài đặt, ngày, việc |
| `src/lib/` | Giọng nói của Bông, ngày giờ, mood, theme |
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
