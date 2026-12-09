# Ảnh của bé Bông

Đợt đầu Bông được vẽ bằng SVG trong `src/components/Bong.tsx`.

Khi có ảnh PNG tự tạo, chỉ cần thả file vào thư mục này với **đúng tên** dưới đây
(nền trong suốt, hình vuông, khoảng 512×512). App sẽ tự dùng ảnh thay cho SVG, không cần sửa code.

| File | Dùng khi |
|---|---|
| `hello.png` | Chào hỏi, mặc định |
| `sleep.png` | Buổi tối, ngày nghỉ |
| `study.png` | Học tập, Pomodoro |
| `eat.png` | Ăn uống |
| `drink-water.png` | Nhắc uống nước |
| `gym.png` | Gym |
| `sad-hug.png` | Mood buồn, chế độ nhẹ nhàng |
| `happy-jump.png` | Mood vui, xong hết việc |
| `crown.png` | Bé vương miện, thành tích |
| `piggy-bank.png` | Tiền, tiết kiệm |
| `flower.png` | Self-care |
| `reading.png` | Nhật ký, sách |
| `thinking.png` | Đang suy nghĩ, tính năng sắp có |
| `star-cloud.png` | Màn chào đầu tiên |

**Đã có đủ (vẽ bằng ChatGPT):** 14 tư thế, khó chịu (hello/thinking/sad-hug), giận (hello/thinking/sad-hug), 7 ảnh ngày lễ. Biểu tượng app: `public/bong-icon.png`.

Thêm (không cần sửa code):
- Tính khí: `<tư-thế>--kho-chiu.png`, `<tư-thế>--gian.png` (thiếu thì dùng `hello--<tính-khí>.png`, không có nữa thì dùng hình vẽ code).
- Ngày lễ: `holiday-santa|tet|party|hearts|flowers|lantern|witch.png` (dùng cho tư thế chào / nhảy). Chưa có thì cài biểu tượng nhỏ 🎄🧧… cạnh Bông.
