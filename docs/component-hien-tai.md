# Component hiện tại (`feat/tich-hop-he-thong`)

Bản hợp nhất giữa `origin/main` (giao diện responsive mobile/desktop, bản đồ Leaflet thật, 7 nhà xe & 26 tòa học từ `contracts/campus.ts`, đề xuất nhà xe), `origin/feat/du-doan` (API dự đoán theo thứ/khung giờ), `feat/parking-db-demo` (schema Supabase + RLS), `feat/demo-he-thong` (API thời gian thực, Dijkstra, GPS) và `feat/arduino-gate` (Arduino Uno + Serial Bridge).

## Luồng dữ liệu trong `page.tsx`

- **Bố cục:** điện thoại phủ nổi lên bản đồ; từ `lg` (`≥ 1024px`) panel trái cố định rộng `w-96`.
- **Tải dữ liệu live:** poll `GET /api/parkings` và `GET /api/recommendations` mỗi **2 giây** (khi chưa điền `.env.local` backend tự fallback RAM).
- **Hiển thị số xe đang gửi:** `ParkingDetailSheet`, `ParkingPreview` và `RecommendationCard` đều hiển thị rõ số xe `Đang gửi` (`total - free`, cộng `+1` mỗi khi quẹt vào) kèm số chỗ còn trống.
- **Thông báo trực tiếp (Live Toast):** `page.tsx` dùng `sonner` tự bật toast `+X xe vào` / `-X xe ra` mỗi khi số xe đang gửi của nhà xe thay đổi trong dữ liệu live.
- **Chi tiết & Dự đoán:** mở `ParkingDetailSheet` gọi `GET /api/parkings/[id]/forecast` (quy đổi khung 30 phút sang cột giờ, tự fallback `crowdForecast` nếu Supabase trả 503/trống) và gọi `flyTo` tới nhà xe.
- **Chỉ đường & Báo cáo 1 chạm:** bấm `Chỉ đường` lưu phiên gửi xe vào `localStorage` (kích hoạt `ReportPrompt` khi mở lại trang, gửi `POST /api/reports`) và gọi `GET /api/directions` vẽ đường Dijkstra thật.
- **Định vị GPS:** nút `LocateButton` kích hoạt `navigator.geolocation.watchPosition` và đổi màu xanh khi đang theo dõi.
- **Chế độ đặc biệt (2.8):** giữ hằng số `DEMO_STATE` (`normal`, `loading`, `offline`, `no-location`).

## Những phần còn TODO / thiếu

- Chưa cấu hình `.env.local` và chưa chạy SQL trên project Supabase thật (đã sẵn đủ `seed-hust-campus.sql` và `demo-history-hust.sql` cho 7 nhà xe thật).
- Biểu đồ `CrowdForecastChart` vẫn dựng bằng `div` (chưa cài Recharts).
- Nút menu `[=]` trên `TopBar` chưa gắn hành động.
- `DirectionsSteps` mới hiện tóm tắt, chưa có danh sách từng bước rẽ.
- Chưa khảo sát thực địa giá vé, giờ mở cửa, số cổng thật và mạng đường đi bộ trong Supabase (`map_nodes`, `map_edges`, `walking_routes`).
