# ParkHust

Web giúp sinh viên HUST chọn nhà để xe **còn chỗ và vào nhanh**: bản đồ OpenStreetMap khuôn viên Bách Khoa với **7 nhà xe thật & 26 tòa học** (`src/lib/contracts/campus.ts`), chạm để xem chi tiết cổng & dự đoán mức đông, đề xuất nhà xe theo tòa học đã lưu, chỉ đường Dijkstra kèm thời gian đi bộ/GPS, báo cáo 1 chạm và kết nối trực tiếp với cổng quẹt thẻ **Arduino Uno** + **Supabase**.

## Chạy thử

```bash
npm install
npm run dev        # mở http://localhost:3000
```

- Bản điện thoại: `F12` → `Ctrl+Shift+M` → chọn rộng `390px`. Bản máy tính: cửa sổ `≥ 1024px` (panel trái cố định `w-96` + bản đồ bên phải).
- Xem các màn đặc biệt: đổi `DEMO_STATE` đầu file `src/app/page.tsx` (`loading`, `offline`, `no-location`).
- **Giả lập quẹt thẻ ở cổng** (mở terminal thứ 2 khi đang chạy `npm run dev`):
  ```bash
  npm run simulate
  # gửi 3 lượt rồi dừng (test ghi Supabase / API):
  npm run simulate -- --parking=c5 --count=3
  # hoặc gây tắc cổng Nhà xe C5 (kèm khóa nếu bật DEVICE_API_KEY):
  node scripts/simulate-swipes.mjs --parking=c5 --mode=jam --key=YOUR_KEY
  ```
- **Kết nối cổng quẹt thẻ ESP32 Wi-Fi *(khuyên dùng, không cần script bridge)*** (`parkhust_gate_esp32/parkhust_gate_esp32.ino`):
  1. Mở `parkhust_gate_esp32/parkhust_gate_esp32.ino` bằng Arduino IDE, điền `WIFI_SSID`, `WIFI_PASS` (Wi-Fi **2.4GHz**) và `API_URL` (`http://<IP-LAN>:3000/api/swipes` khi test local, hoặc URL Vercel `https://.../api/swipes`).
  2. Chọn **Tools → Board → esp32 → ESP32 Dev Module** và cổng **COM** → **Upload**.
  3. Quẹt thẻ (hoặc gõ `t` trong Serial Monitor 115200 baud) → ESP32 gửi thẳng `POST /api/swipes` (`source: "device"`), không cần cắm máy tính làm cầu nối.
- **Kết nối Arduino Uno thật qua USB Bridge** (`parkhust_gate/parkhust_gate.ino`):
  1. Nạp `parkhust_gate/parkhust_gate.ino` (đã cấu hình `PARKING_ID = "c5"`, `GATE_ID = "c5-main"`), rồi **đóng Serial Monitor** trong Arduino IDE.
  2. Chạy bridge ở terminal thứ 2:
     ```bash
     npm run bridge -- --list     # xem cổng COM
     npm run bridge               # tự dò Arduino và gửi lên POST /api/swipes
     ```
- **Lưu dữ liệu thật lên Supabase (không cấu hình vẫn tự fallback RAM)**:
  1. Chạy lần lượt SQL trong Supabase SQL Editor:
     - `supabase/migrations/20261218000100_parkhust.sql`
     - `supabase/migrations/20261218000200_demo_sources.sql`
     - `supabase/seed.sql`
     - `supabase/seed-hust-campus.sql` *(đồng bộ 7 nhà xe thật, 9 cổng & 26 tòa học theo `contracts/campus.ts`)*
     - `supabase/demo-history-hust.sql` *(sinh lịch sử mẫu 4 tuần cho 7 nhà xe thật để biểu đồ dự đoán chạy ngay)*
  2. Sao chép `.env.example` thành `.env.local`, điền `SUPABASE_URL` và `SUPABASE_SECRET_KEY` (hoặc `SUPABASE_SERVICE_ROLE_KEY`), tùy chọn `DEVICE_API_KEY`. Khởi động lại `npm run dev`.
- **Kiểm tra trước khi đẩy code**:
  ```bash
  node --test tests/forecast.test.mjs
  npm run lint
  npm run build
  ```

## Tài liệu

| File | Nội dung |
| --- | --- |
| [docs/tong-quan.md](docs/tong-quan.md) | Ý tưởng, công thức cốt lõi, 7 tính năng, nguồn dữ liệu |
| [docs/user-flow.md](docs/user-flow.md) | Luồng người dùng và chuyển màn hình |
| [docs/thiet-ke-bo-cuc-man-hinh.md](docs/thiet-ke-bo-cuc-man-hinh.md) | Bố cục từng màn, danh sách component (nguồn chuẩn) |
| [docs/component-hien-tai.md](docs/component-hien-tai.md) | Code hiện có, state, chỗ còn thiếu/TODO |
| [docs/kien-truc.md](docs/kien-truc.md) | Công nghệ, cấu trúc API/service, Supabase & Arduino Bridge |
