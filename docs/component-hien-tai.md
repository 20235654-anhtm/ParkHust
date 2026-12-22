# Component hiện tại

Trạng thái code ở giai đoạn **khung bố cục tĩnh**: đủ màn hình và component, dữ liệu giả, chưa có logic nghiệp vụ và backend. Tìm `TODO:` trong code để thấy việc còn lại.

## Component

| Component | File | Chức năng | Dựng từ |
| --- | --- | --- | --- |
| MapView | `map/map-view.tsx`, `map/map-canvas.tsx` | 1 | react-leaflet + OpenStreetMap; `map-view` chỉ lo tải bản đồ ở trình duyệt |
| ParkingMarker | `map/parking-marker.tsx` | 1, 5 | Leaflet `divIcon`; nhìn xa hiện P + ký hiệu, từ mức phóng 17 hiện hình xe, số chỗ (màu theo % chỗ trống còn lại), tên (viền trắng đồng nhất) |
| BuildingMarker | `map/building-marker.tsx` | 3 | Leaflet `divIcon`: ghim xanh + tô hình tòa đang chọn, nhãn ★ tòa đã lưu, nhãn chữ các tòa khác từ mức phóng 17; chạm để chọn. Vị trí nhãn do `lib/building-labels.ts` xếp, đường viền ở `contracts/campus-outlines.ts` |
| UserLocationMarker | `map/user-location-marker.tsx` | 7 | Leaflet `Circle` + `Marker` (chấm xanh kéo thả được để hiệu chỉnh vị trí thủ công) |
| MapLegend | `map/map-legend.tsx` | 1 | Popover + Badge (đã bỏ dòng viền nét đứt dự đoán) |
| LastUpdated | `map/last-updated.tsx` | 1 | (Đã gỡ khỏi màn chính vì từng nhà xe đã hiển thị thời gian cập nhật riêng) |
| LocateButton | `map/locate-button.tsx` | 7 | Button |
| ParkingPreview | `parking/parking-preview.tsx` | 2 | Card trong Leaflet `Popup`, tự né mép màn hình |
| ParkingDetailSheet | `parking/parking-detail-sheet.tsx` | 2, 4, 5 | Khung `section`: chỗ trống, lưu lượng xe vào 120s, tình hình hàng chờ (5 phút báo cáo gần nhất hoặc dự đoán theo lưu lượng 2 phút) |
| CapacityBar | `parking/capacity-bar.tsx` | 2 | Progress |
| GateStatus | `parking/gate-status.tsx` | 2 | (Đã thay bằng khối Lưu lượng vào cổng 2 phút trong `ParkingDetailSheet`) |
| ParkingInfoList | `parking/parking-info-list.tsx` | 2 | `dl` |
| CrowdForecastChart | `parking/crowd-forecast-chart.tsx` | 5 | (Đã gỡ khỏi `ParkingDetailSheet`, thay bằng khối Tình hình hàng chờ) |
| PredictionBadge | `parking/prediction-badge.tsx` | 5 | Badge outline |
| RecommendationSheet | `recommendation/recommendation-sheet.tsx` | 3 | Khung `section` 3 nấc (hỗ trợ cả kéo hoặc bấm tay nắm) |
| RecommendationCard | `recommendation/recommendation-card.tsx` | 3 | Một dòng nhà xe: thứ tự, tên, trạng thái, phút đi bộ, chỗ trống (hết chỗ thì làm mờ) |
| ClassTimeChips | `recommendation/class-time-chips.tsx` | 3 | (Đã ẩn khỏi màn chính — web luôn gợi ý theo thời điểm hiện tại) |
| TopBar | `building/top-bar.tsx` | chung | Thanh chọn tòa nổi trên cùng, hiện huy hiệu tòa đang chọn và nút đổi ngôn ngữ bên phải |
| BuildingPicker | `building/building-picker.tsx` | 3 | Drawer + tìm kiếm (lưới 3 cột theo nhóm Yêu thích, Dãy nhà C, Dãy nhà D, Khác; lưu ★ vào `localStorage`, bỏ chọn) |
| ReportPrompt | `report/report-prompt.tsx` | 4 | Card nổi bật (viền + header xanh dương) gồm 2 bước: hỏi thời gian để xe (<5p / >5p) → hỏi hàng chờ (Thoáng <4 xe, Đông 4–10 xe, Tắc >10 xe) |
| ReportThanksToast | (không có file) | 4 | `toast()` của sonner, gọi trong `page.tsx` |
| DirectionsBar | `directions/directions-bar.tsx` | 6 | Card |
| RouteLayer | `directions/route-layer.tsx` | 6 | Leaflet `Polyline` theo mạng đường thật (`ridePoints` liền xanh dương, `walkPoints` đứt xanh lá) |
| DirectionsSteps | `directions/directions-steps.tsx` | 6 | Khung tóm tắt kèm mẫu nét vẽ và danh sách các chặng đi xe / đi bộ |
| DirectionsButton | `directions/directions-button.tsx` | 6 | Nút tròn hình mũi tên, dùng ở sheet thu gọn và card đề xuất |
| WalkTimeLabel | `directions/walk-time-label.tsx` | 7 | Text + icon |
| EmptyState / ErrorState | `common/empty-state.tsx`, `common/error-state.tsx` | chung | Card + Button |
| LoadingSkeleton | `common/loading-skeleton.tsx` | chung | Skeleton |
| DemoSwitcher | `common/demo-switcher.tsx` | chung | Popover gắn vào nút `[=]` của `TopBar` với 3 chế độ demo: `Mặc định`, `Giờ cao điểm`, `Sau khi gửi xe` |
| LanguageSwitcher | `common/language-switcher.tsx` | chung | Popover trên `TopBar` chuyển đổi 3 ngôn ngữ: Tiếng Việt (`vi`, mặc định), Tiếng Nhật (`ja`), Tiếng Anh (`en`) |

## State trong `page.tsx`

| State | Điều khiển |
| --- | --- |
| `locale` | Ngôn ngữ giao diện hiện tại (`vi` \| `ja` \| `en`), đồng bộ `document.documentElement.lang` |
| `selectedBuildingId`, `savedBuildingIds` | Tòa đang chọn / đã lưu; `null` → EmptyState |
| `buildingPickerOpen` | Mở BuildingPicker (2.6) |
| `now` | Giờ hiện tại (cập nhật mỗi phút) để xác định ngày hôm nay theo giờ Việt Nam |
| `previewParkingId` | Popup nhà xe (2.3) |
| `detailParkingId` | ParkingDetailSheet thay RecommendationSheet (2.4) |
| `sheetSnap` | 3 nấc sheet: `collapsed` / `half` / `full` (bấm tay nắm) |
| `directionsParkingId` | Chế độ chỉ đường: DirectionsBar thay TopBar, RouteLayer, DirectionsSteps (2.7) |
| `pendingReportParkingId` | Nhà xe đang chờ báo cáo 1 chạm (2.5) khi mở lại web sau 5–20 phút (`localStorage`) |
| `demoState`, `rushHourActive`, `rushHourSince` | 3 chế độ demo (`default`, `rush-hour`, `after-parking`) qua `DemoSwitcher` hoặc `?demo=`; chế độ `rush-hour` cô lập theo mốc thời gian `since` của từng trình duyệt và cộng/trừ lượt quẹt thẻ thật từ `swipe_events` |

Bố cục: điện thoại thì `aside` phủ lên bản đồ (trên: TopBar, chip, thẻ báo cáo; dưới: sheet). Từ `lg` (1024px) `aside` thành panel trái rộng `w-96`.

## Dữ liệu

- `lib/supabase/server.ts` + `lib/services/recommendation-db.ts` + `lib/services/recommendation.ts` + `/api/buildings` + `/api/recommendations`: đã triển khai trọn vẹn logic, API và nối **Supabase** cho **Chức năng 3** (đọc `buildings`, `parking_lots`, `current_parking_status`, `parking_forecasts`, `walking_routes` qua khóa server `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_SECRET_KEY`; ánh xạ sang 8 nhà xe & 26 tòa học trong `contracts/campus.ts` và fallback an toàn khi bãi chưa có dữ liệu khảo sát).
- `lib/services/parking-report.ts` + `/api/reports`: đã triển khai luồng **Chức năng 4** (ghi nhận nhà xe khi bấm chỉ đường, kiểm tra cửa sổ 5–20 phút qua `localStorage` khi mở/quay lại web, không hỏi lại khi đã trả lời hoặc bỏ qua, và gửi `POST /api/reports` lên Supabase kèm fallback an toàn).
- `lib/demo-state.ts`: định nghĩa 3 chế độ demo (`Mặc định`, `Giờ cao điểm`, `Sau khi gửi xe`), bộ số liệu `RUSH_HOUR_PRESETS` (gồm cả lưu lượng 2 phút gần nhất và báo cáo hàng chờ mẫu 5 phút gần nhất: riêng `b1`, `b6`, `b13` để trống báo cáo để dùng `Dự đoán`, các nhà xe còn lại đều có báo cáo).
- `lib/contracts/class-schedule.ts` + `lib/services/class-time.ts`: bảng 12 tiết, 8 giờ vào lớp, và hàm chọn các giờ hôm nay hiện trên chip. Hết giờ học hoặc ngày nghỉ thì không có giờ nào, đề xuất dùng tình trạng lúc này. Trong 10 phút đầu sau giờ vào lớp thì chọn sẵn giờ vừa qua; Chủ nhật nghỉ.
- `lib/contracts/campus.ts`: nơi duy nhất khai báo 8 nhà xe, 26 tòa học, tọa độ, diện tích và diện tích trung bình 1 xe. Nguồn OpenStreetMap, chưa đo thực địa.
- `lib/contracts/campus-paths.ts` + `lib/services/directions.ts`: mạng đường OpenStreetMap quanh trường (lưu sẵn, không gọi dịch vụ ngoài) và thuật toán tìm đường ngắn nhất A* / Dijkstra với Binary Min-Heap `O((V + E) log V)` kèm `typed array` và cache tuyến đi bộ/xe máy. Xe máy chỉ đi đường được phép, đúng chiều; đi bộ dùng thêm lối đi bộ, đi thẳng qua sân, và tới cửa gần nhất của tòa (tòa chưa có cửa trên OpenStreetMap thì tính mọi phía có lối đi sát tường). Số phút đi bộ ở popup, chi tiết và đề xuất cũng lấy từ đây. Vị trí cách đường quá 120 m coi như ngoài khu vực. Cổng nào mở cho sinh viên: chưa xác nhận thực địa.
- `lib/mock-data.ts`: tình trạng và chỗ trống giả của 8 nhà xe, mức đông theo giờ, tóm tắt chỉ đường.
- `lib/status.ts`: kiểu `ParkingStatus`, nhãn + class màu của 4 trạng thái (`getStatusLabel` hỗ trợ `vi` / `ja` / `en`) và hàm `getCapacityStatus` quy đổi màu nhãn chỗ trống (>40% xanh, >15% vàng, còn lại đỏ, hết chỗ xám).
- `lib/i18n.ts`: từ điển `MESSAGES` và hàm định dạng đa ngôn ngữ (`vi` / `ja` / `en`) cho toàn bộ UI.

## Chỗ khác thiết kế

- **Đường đi hai màu**: đi xe máy nét liền xanh dương, đi bộ nét đứt xanh lá (thiết kế ghi một nét liền xanh dương).
- **shadcn dùng Base UI** (style `base-nova`), không phải Radix/vaul. Dùng prop `render` thay cho `asChild`; ToggleGroup nhận giá trị dạng mảng. Hàm `cn` lấy từ gói `cn` của shadcn.
- **Sheet đề xuất và chi tiết** là khung `div` để dễ thành panel trái trên máy tính; đổi nấc bằng bấm, chưa kéo được.
- **Biểu đồ** dựng bằng `div`, chưa cài Recharts.
- **Mức đông theo giờ** viết sẵn, giống nhau cho mọi nhà xe.
- Chưa làm: bản đồ "bay" tới nhà xe, nút định vị. Nút menu `[=]` trên `TopBar` đang gắn `DemoSwitcher` phục vụ kiểm thử trạng thái.

## Tích hợp phần cứng & cập nhật trực tiếp (`feat/tich-hop-he-thong`)

- **Firmware cổng Arduino Uno (`parkhust_gate/parkhust_gate.ino`):** gắn demo **Nhà xe D3 – D5** (`d3-d5` / `d3-d5-main`), hỗ trợ song song đọc thẻ RC522 (tự nhận lại mỗi 1,5s) và nút bấm `D2` (bấm nhanh = quẹt xe, nhấn giữ 0,8s = đổi chiều `VÀO ↔ RA`).
- **Serial Bridge (`scripts/serial-bridge.mjs`):** cầu nối `COMx -> POST /api/swipes` hỗ trợ truyền lệnh test từ stdin (`t`/`i`/`o`/`r`/`?`), override `--parking`/`--gate`, tương thích cả response `{ ok, free, total }` mới của `origin/main`.
- **Hiển thị trực tiếp trên web:** `ParkingDetailSheet`, `ParkingPreview` và `RecommendationCard` hiển thị rõ số xe **`Đang gửi`** (`total - free`); `page.tsx` bật Live Toast (`sonner`) **`+X xe vào` / `-X xe ra`** và polling 2 giây/lần song song với Supabase Realtime (`listenParkingsChanged`).
