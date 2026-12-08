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

## 3. Đăng nhập bằng email + mật khẩu
1. **Authentication → Sign In / Providers**: **Email** bật, **Confirm email** bật (mặc định).
2. **Authentication → URL Configuration**:
   - Site URL: `https://sunny32-h.github.io/daily-me/`
   - Redirect URLs: thêm `https://sunny32-h.github.io/daily-me/**`

(Gói miễn phí không cho sửa nội dung email, nên app dùng email + mật khẩu: chỉ cần 1 email xác nhận lúc tạo tài khoản.)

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
Mở app → **Khác → Cài đặt → Tài khoản ☁️** → **Tạo tài khoản** (email + mật khẩu tự đặt) → bấm link xác nhận trong email → quay lại app bấm **Đăng nhập**.
Máy mới thì ngay màn chào có nút "Mình có tài khoản rồi".

## 6. Bật Bông AI (key Gemini của chủ app)
Mọi người dùng app đều xài chung key của chủ app, nên key chỉ nằm trên máy chủ Supabase.
1. Lấy key ở https://aistudio.google.com/apikey (thường bắt đầu bằng `AIza`).
2. Supabase → **Edge Functions → Secrets** → **Add new secret**:
   - Name: `GEMINI_API_KEY`, Value: dán key → **Save**.
   - (Tuỳ chọn) `DAILY_LIMIT` = số lượt mỗi người mỗi ngày. Không đặt = không giới hạn.
3. Hàm `bong-ai` (code ở `supabase/functions/bong-ai/index.ts`) đã được deploy, tắt "Verify JWT" vì hàm tự kiểm tra đăng nhập.
4. Đổi key: chỉ cần sửa secret, không cần build lại app.

## Cần biết
- Email của gói miễn phí chỉ gửi được vài email mỗi giờ (xác nhận, quên mật khẩu). Đăng nhập một lần là app nhớ luôn.
- Gói miễn phí: 500MB dữ liệu + 1GB ảnh. Bỏ không dùng 7 ngày thì dự án tạm ngủ, vào supabase.com bấm **Restore** là chạy lại, không mất gì.
- Đăng nhập Google (tuỳ chọn) cần tạo thêm OAuth trong Google Cloud rồi đặt biến `VITE_GOOGLE_LOGIN=1`. Trên iPhone, app ngoài màn hình chính dùng email + mật khẩu ổn định hơn.
