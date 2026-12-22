# Kiến trúc (`feat/tich-hop-he-thong`)

Toàn bộ viết bằng **TypeScript**, deploy được lên **Vercel** (HTTPS cho GPS). Frontend và Backend chung một repo Next.js 16, hợp nhất từ `origin/main` (7 nhà xe thật + 26 tòa + đề xuất), `origin/feat/du-doan` (API dự đoán), `feat/parking-db-demo` (schema Supabase + RLS), `feat/demo-he-thong` (API thời gian thực + Dijkstra + GPS) và `feat/arduino-gate` (Arduino Uno + Serial Bridge).

## Công nghệ

| Phần | Công nghệ | Trạng thái |
| --- | --- | --- |
| Frontend | Next.js 16 (App Router, Turbopack) + Tailwind CSS 4 | Đã có |
| Giao diện | shadcn/ui (Base UI) + lucide-react, sonner | Đã có |
| Bản đồ | Leaflet (react-leaflet) + OpenStreetMap | Chưa, đang dùng bản đồ giả |
| Biểu đồ | shadcn Chart (Recharts) | Chưa, đang dùng `div` |
| API | Next.js Route Handlers | Đã có `/api/buildings`, `/api/recommendations`, `/api/parkings`, `/api/parkings/[id]/forecast`, `/api/directions`, `/api/reports`, `/api/swipes` |
| Cơ sở dữ liệu | Supabase (PostgreSQL) | Đã nối server-side qua PostgREST (`src/lib/supabase/server.ts`), 10 bảng và 2 view, schema & seed ở `supabase/`. Thiếu cấu hình thì dùng mock |
| Cập nhật trực tiếp | Supabase Realtime | Chưa |
| Tính trạng thái mỗi phút | Supabase Cron (pg_cron) | Đã có hàm SQL `refresh_parking_status_snapshots()` trong `supabase/migrations/` |
| Tài khoản (tùy chọn) | Supabase Auth | Chưa |
| Giả lập quẹt thẻ | Script Node.js/TypeScript | Chưa |

## Database dùng chung

Nhóm A làm chức năng 1–4. Nhóm B làm chức năng 5–7 và DB. Hai migration đã chạy trực tiếp trên ParkHust, chưa ghi lịch sử Supabase CLI. Không chạy lại trên DB đã có bảng.

### Dựng DB Supabase trống

1. Chạy [schema](../supabase/migrations/20261218000100_parkhust.sql), [cờ dữ liệu mẫu](../supabase/migrations/20261218000200_demo_sources.sql) rồi [danh mục](../supabase/seed.sql).
2. Trước khi nạp lịch sử, chạy [kiểm thử](../supabase/tests/parking.sql) giữa `BEGIN;` và `ROLLBACK;` trong cùng phiên SQL.
3. Chỉ với môi trường demo, chạy [lịch sử giả lập](../supabase/demo-history.sql) giữa `BEGIN;` và `COMMIT;` trong cùng phiên. Script từ chối chạy nếu bốn bãi đã có lịch sử. Các bản ghi mẫu dùng source = simulator hoặc is_demo = true.

Script tạo 28 ngày trước ngày chạy theo giờ Việt Nam. Mỗi ngày có 31 khung nửa giờ từ 06:00 đến trước 21:30. Mỗi khung chỉ mô phỏng biến động ròng bằng lượt quẹt cách đều. Lưu lượng và ngưỡng cổng chỉ để thử giao diện. Có thể kiểm tra bằng `select * from public.parking_forecasts order by parking_id, day_of_week, time_slot;`. Khi vừa nạp có 868 dự đoán, mỗi dự đoán dựa trên 4 ngày. Cửa sổ lịch sử trượt theo ngày, số mẫu sẽ giảm nếu chưa bổ sung dữ liệu. Ngoài giờ hoặc khi thiếu mẫu, trạng thái có thể là unknown.

### Thêm nhà xe C5 để nhận lượt quẹt thẻ

Chạy [campus-lots.sql](../supabase/campus-lots.sql) trong SQL Editor của Supabase. File thêm nhà xe C5, một cổng, và đặt C5 còn 12 chỗ. Chạy lại trước mỗi lần demo. Tên và tọa độ nhà xe trên web luôn lấy từ `src/lib/contracts/campus.ts`, không lấy từ database.

### Quẹt thẻ và tự cập nhật (chức năng 1, 2)

- `POST /api/swipes` nhận `{ id, parkingId, gateId, direction: "in" | "out", source }`. Lưu lượt quẹt, tính lại số chỗ vào `parking_status_history` (`lib/services/swipes.ts`), rồi báo tin qua Supabase Broadcast. Gửi lại cùng `id` thì chỉ tính một lần.
- Trang web nghe tin (`lib/supabase/browser.ts`) rồi gọi lại `/api/parkings` và `/api/recommendations`. Tin không chứa dữ liệu.
- Trình duyệt cần `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_ANON_KEY` (khóa công khai anon hoặc publishable). Thiếu hai biến này thì web vẫn chạy, chỉ không tự cập nhật.
- API không có mật khẩu vì chỉ để demo. TODO: thêm trước khi dùng thật.
- Lỗi 400 khi sai định dạng, 422 khi database chưa có nhà xe hoặc cổng, 502 khi Supabase lỗi, 503 khi thiếu cấu hình.

### Dữ liệu cho API

- `parking_lots`, `parking_gates`, `buildings` dùng mã text khớp mock. 4 bãi, 5 cổng, 3 tòa đều là mẫu. GPS để null chờ khảo sát. Không dùng tọa độ % của giao diện làm GPS.
- Nhóm A đọc `current_parking_status` theo parking_id. `status` theo src/lib/status.ts, ưu tiên full. Khi source là unknown, hiển thị chưa có thông tin. Khi is_prediction là true, gắn nhãn dự đoán. Không dùng giờ tính dự đoán thay cho last_observed_at.
- `reports` nhận quick hoặc wait một lần mỗi session_id UUID do ứng dụng cấp. recent_feedback phản ánh phản hồi gần nhất dưới 15 phút, độc lập với số chỗ. `swipe_events` lưu in/out theo gate_id, dùng cùng id UUID khi gửi lại một sự kiện.
- Tác vụ tổng hợp cần ghi `parking_status_history` và `gate_status_history` theo phút. Chỉ ghi số liệu quan sát, không ghi ngược dự đoán. Bản ghi cấp bãi dùng sức chứa hiện tại và last_observed_at cách hiện tại dưới 15 phút. TODO: triển khai tác vụ, ngưỡng cổng và quy tắc kết hợp báo cáo.
- `parking_forecasts` lấy trung bình tỷ lệ lấp đầy theo ngày rồi theo 4 tuần trước, thứ ISO 1–7 và khung 30 phút theo Asia/Ho_Chi_Minh. Mức cổng lấy giá trị phổ biến, ưu tiên mức nặng khi hòa. Thiếu mẫu thì không có dòng. Dữ liệu simulator được đánh dấu simulated, cần tách khỏi lịch sử thật trước khi chạy thực tế.
- `map_nodes` và `map_edges` mô tả mạng đường. `walking_routes` lưu một tuyến mỗi cặp bãi–tòa theo mét và giây. TODO: khảo sát, nạp tuyến, tính đường từ GPS.
- Bật RLS trên tất cả bảng. Hai view dùng security_invoker. Trình duyệt gọi API Next.js, không có quyền trực tiếp. Chỉ backend giữ khóa service_role để đọc và ghi sự kiện, báo cáo, lịch sử. Không gửi khóa xuống client.

### API dự đoán (chức năng 5)

Trong `.env.local` đặt `SUPABASE_URL=https://ukiabjgbifnlkkroogpi.supabase.co` và `SUPABASE_SECRET_KEY` hoặc khóa cũ `SUPABASE_SERVICE_ROLE_KEY`. Hai khóa này chỉ đặt trên server, không dùng tiền tố NEXT_PUBLIC. Khởi động lại Next sau khi đổi biến môi trường.

- Route trả hai dạng theo mã bãi. Mã trên bản đồ (`c5`, `b1`, `d3-d5`…) trả `hours` theo giờ cho giao diện, chỉ nhận `day`, thiếu dữ liệu thì dùng mẫu (`parking-db.ts`). Mã trong DB (`a`, `hust-c7`…) trả `selected` và `slots` khung 30 phút như mô tả dưới đây (`forecast-slots.ts`).
- `GET /api/parkings/a/forecast?day=1&time=06:45` lấy thứ Hai, khung 06:30–07:00 của bãi mẫu a. Thứ ISO 1–7, giờ HH:mm. Bỏ tham số nào thì dùng thứ hoặc giờ hiện tại tại Việt Nam. Khung giờ tính cả đầu, loại cuối.
- `GET /api/parkings/hust-c7/forecast` lấy dữ liệu hiện tại của C7. Khi chưa có mẫu, trả 200 với `selected.source = "unknown"`, `level = null` và `slots = []`. Không thay bằng 0% hoặc lịch sử của bãi mẫu.
- Dùng `selected` cho thẻ và bản đồ. Đúng khung hiện tại, ưu tiên quan sát còn hiệu lực (device hoặc simulator), rồi phản hồi còn hiệu lực (report), sau đó dự đoán (forecast). View DB xác định hạn 15 phút. Phản hồi chỉ có quick/wait nên không tự suy ra số chỗ hay màu. Hiển thị `lastReportAt` riêng. Lần gọi sau có dữ liệu mới sẽ tự đổi nguồn.
- Dùng `slots` cho biểu đồ dự đoán cả ngày, kể cả khi thẻ đang hiện báo cáo mới. Mỗi điểm có `timeSlot`, `level` (0–100%), `sampleDays`, `simulated`, `availableSpaces`, `status`, `isPrediction` và `label`. Bỏ trống khung thiếu dữ liệu. Dùng `src/lib/status.ts` khi có status.
- Lỗi 400 khi sai định dạng, 404 khi không có bãi, 502 khi Supabase lỗi, 503 khi thiếu cấu hình. Kiểm thử độc lập bằng `node --test tests/forecast.test.mjs` với Node 24.

```ts
const response = await fetch("/api/parkings/a/forecast?day=1&time=06:45");
if (!response.ok) throw new Error("Không tải được dự đoán");
const { selected, slots, lastReportAt } = await response.json();
```

## Luồng dữ liệu dự kiến

```
Script giả lập / thiết bị quẹt thẻ ──POST──> /api/swipes ──> bảng swipe_events
Sinh viên báo cáo 1 chạm ──────────POST──> /api/reports ──> bảng reports
                                                              │
                         Supabase Cron mỗi phút: tính chỗ trống, mức tắc cổng
                                                              v
                                                     bảng trạng thái theo phút
                                                              │
                         Frontend ──GET /api/...──> đọc trạng thái, đề xuất, dự đoán
                         Frontend <──Realtime──── trạng thái đổi → bản đồ đổi màu
```

## Cấu trúc backend gợi ý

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
