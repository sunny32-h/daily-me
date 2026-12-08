# Nối Daily Me với Supabase (đăng nhập + lưu lên mây)

Làm một lần, khoảng 10–15 phút. Mọi thứ đều miễn phí.

## 1. Tạo tài khoản và dự án
1. Vào https://supabase.com → **Start your project** → đăng nhập bằng GitHub hoặc Google.
2. Bấm **New project**:
   - Name: `daily-me`
   - Database Password: bấm **Generate** rồi lưu lại ở chỗ an toàn (app không cần mật khẩu này).
   - Region: **Southeast Asia (Singapore)** cho nhanh.
3. Chờ khoảng 1–2 phút cho dự án chạy.

## 2. Tạo bảng và kho ảnh
1. Menu trái → **SQL Editor** → **New query**.
2. Mở file [`supabase/setup.sql`](supabase/setup.sql) trong repo, copy hết, dán vào rồi bấm **Run**.
3. Thấy "Success" là xong.

## 3. Cho phép đăng nhập bằng mã email
1. **Authentication → Sign In / Providers**: kiểm tra **Email** đang bật (mặc định là bật).
2. **Authentication → Emails → Magic Link**: thêm dòng sau vào nội dung email để email có mã số:
   ```
   <p>Mã đăng nhập Daily Me: <b>{{ .Token }}</b></p>
   ```
   Bấm **Save**.
3. **Authentication → URL Configuration**:
   - Site URL: `https://sunny32-h.github.io/daily-me/`
   - Redirect URLs: thêm `https://sunny32-h.github.io/daily-me/**`

## 4. Đưa địa chỉ Supabase cho app (không cần đưa cho ai)
1. Trong Supabase: **Project Settings → API Keys** (hoặc **Data API**), copy:
   - **Project URL** (dạng `https://xxxx.supabase.co`)
   - **Publishable key** (hoặc `anon` key). Đây là khoá công khai, mọi dữ liệu vẫn được khoá theo từng tài khoản.
   - ⚠️ **Không** dùng `service_role` / `secret` key.
2. Trên GitHub: repo **daily-me → Settings → Secrets and variables → Actions → New repository secret**, tạo 2 secret:
   - `SUPABASE_URL` = Project URL
   - `SUPABASE_KEY` = Publishable key
3. Báo Claude để build lại app (hoặc vào tab **Actions → Deploy lên GitHub Pages → Run workflow**).

## 5. Dùng thử
Mở app → **Khác → Cài đặt → Tài khoản ☁️** → nhập email → **Gửi mã** → nhập mã trong email → **Vào**.
Máy mới thì ngay màn chào có nút "Mình có tài khoản rồi".

## Cần biết
- Email đăng nhập của gói miễn phí chỉ gửi được vài email mỗi giờ. Đăng nhập một lần là nhớ luôn, không cần gửi lại.
- Gói miễn phí: 500MB dữ liệu + 1GB ảnh. Bỏ không dùng 7 ngày thì dự án tạm ngủ, vào supabase.com bấm **Restore** là chạy lại, không mất gì.
- Đăng nhập Google (tuỳ chọn) cần tạo thêm OAuth trong Google Cloud. Trên iPhone, app ngoài màn hình chính dùng mã email ổn định hơn.
