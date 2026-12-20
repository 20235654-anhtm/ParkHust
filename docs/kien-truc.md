# Kiến trúc (`feat/tich-hop-he-thong`)

Toàn bộ viết bằng **TypeScript**, deploy được lên **Vercel** (HTTPS cho GPS). Frontend và Backend chung một repo Next.js 16, hợp nhất từ `origin/main` (7 nhà xe thật + 26 tòa + đề xuất), `origin/feat/du-doan` (API dự đoán), `feat/parking-db-demo` (schema Supabase + RLS), `feat/demo-he-thong` (API thời gian thực + Dijkstra + GPS) và `feat/arduino-gate` (Arduino Uno + Serial Bridge).

## Công nghệ

| Phần | Công nghệ | Trạng thái |
| --- | --- | --- |
| Frontend | Next.js 16 (App Router, Turbopack) + Tailwind CSS 4 | Đã có |
| Giao diện | shadcn/ui (Base UI) + lucide-react, sonner | Đã có |
| Bản đồ | Leaflet (`react-leaflet`) + OpenStreetMap (responsive mobile/desktop) | Đã có |
| Biểu đồ | Cột `div` theo % (nối API dự đoán thật, fallback dữ liệu mẫu khi chưa cấu hình Supabase) | Đã có |
| API | Next.js Route Handlers (`src/app/api/...`) | Đã có |
| Cơ sở dữ liệu | Supabase PostgreSQL (RLS chặt, chỉ `service_role` đọc/ghi; tự fallback RAM nếu thiếu `.env.local`) | Đã có schema & code nối |
| Dự đoán mức đông | `GET /api/parkings/[id]/forecast` + `tests/forecast.test.mjs` | Đã có |
| Giả lập & Phần cứng | `scripts/simulate-swipes.mjs`, `parkhust_gate_esp32/parkhust_gate_esp32.ino` (ESP32 Wi-Fi trực tiếp), `parkhust_gate/parkhust_gate.ino` + `scripts/serial-bridge.mjs` (Uno USB) | Đã có |
| Cập nhật tức thì (Realtime/Cron) | Hiện dùng poll 5s + ghi snapshot ngay trong `POST /api/swipes` | Chưa bật Supabase Realtime / Cron |

## Cấu trúc thư mục Backend & Tích hợp

```
parkhust_gate_esp32/
  parkhust_gate_esp32.ino            Firmware ESP32 DevKit (Wi-Fi trực tiếp POST /api/swipes, FreeRTOS queue)
parkhust_gate/
  parkhust_gate.ino                  Firmware Arduino Uno (c5 / c5-main, Serial JSON 115200)
scripts/
  serial-bridge.mjs                  Bridge USB Serial -> POST /api/swipes (source: "device")
  simulate-swipes.mjs                Giả lập quẹt thẻ (mặc định c5)
src/
  app/api/
    buildings/route.ts               GET danh sách 26 tòa học
    parkings/route.ts                GET danh sách 7 nhà xe + trạng thái live/Supabase
    parkings/[id]/route.ts           GET chi tiết 1 nhà xe
    parkings/[id]/forecast/route.ts  GET dự đoán theo thứ (1–7) và khung 30 phút (feat/du-doan)
    recommendations/route.ts         GET ?building=d8&time=06:45 (dùng trạng thái live)
    directions/route.ts              GET lộ trình Dijkstra & thời gian đi bộ/đi xe
    swipes/route.ts                  POST lượt quẹt thẻ ("in" | "out", hỗ trợ x-device-key)
    reports/route.ts                 POST báo cáo 1 chạm ("fast" | "slow")
  lib/
    contracts/campus.ts              Nguồn DUY NHẤT cho 7 nhà xe thật & 26 tòa (OSM)
    config.ts                        Ngưỡng chỗ trống, tắc cổng, vận tốc đi bộ/đi xe
    status.ts                        4 trạng thái + màu chuẩn
    supabase/server.ts               Supabase admin client (chỉ server)
    services/
      campus-gates.ts                Cấu hình cổng (c5-main..d7-d9-main) & đồ thị đường đi
      store.ts                       Kho RAM fallback cho 7 nhà xe
      supabase-parking.ts            Đọc current_parking_status & ghi swipe_events/history/reports
      parking-status.ts              Tính trạng thái live & phủ dữ liệu Supabase
      recommendation.ts              Chấm điểm 1 đề xuất + 2 dự phòng
      routing.ts                     Dijkstra tìm đường nội bộ HUST
  types/
    parking.ts                       Kiểu DTO chung
    recommendation.ts                Kiểu DTO đề xuất
supabase/
  migrations/20261218000100_parkhust.sql
  migrations/20261218000200_demo_sources.sql
  seed.sql                           4 bãi mẫu cũ (a..d)
  demo-history.sql                   Lịch sử 4 tuần mẫu cho bãi cũ (a..d)
  seed-hust-campus.sql               7 nhà xe thật + 9 cổng + 26 tòa học (contracts/campus.ts)
  demo-history-hust.sql              Lịch sử 4 tuần mẫu cho 7 nhà xe thật (1.519 dòng dự đoán)
  tests/parking.sql
tests/
  forecast.test.mjs                  Unit test API dự đoán (node --test)
```

## Lưu ý

- Next.js 16 bật `cacheComponents: true`: các `GET` route dùng `await connection()` (riêng `forecast/route.ts` giữ nguyên bản `origin/feat/du-doan` để tương thích trực tiếp `node --test`).
- `SUPABASE_SECRET_KEY` hoặc `SUPABASE_SERVICE_ROLE_KEY` chỉ đặt trong `.env.local` (server-side), không commit và không dùng tiền tố `NEXT_PUBLIC_`.
- Chưa có dữ liệu khảo sát thực địa cho diện tích, số cổng, giá vé, giờ mở cửa và mạng đường thật (`map_nodes`, `map_edges`, `walking_routes`).
