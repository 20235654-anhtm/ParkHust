# Component hiện tại

Trạng thái code ở giai đoạn **khung bố cục tĩnh**: đủ màn hình và component, dữ liệu giả, chưa có logic nghiệp vụ và backend. Tìm `TODO:` trong code để thấy việc còn lại.

## Component

| Component | File | Chức năng | Dựng từ |
| --- | --- | --- | --- |
| MapView | `map/map-view.tsx`, `map/map-canvas.tsx` | 1 | react-leaflet + OpenStreetMap; `map-view` chỉ lo tải bản đồ ở trình duyệt |
| ParkingMarker | `map/parking-marker.tsx` | 1, 5 | Leaflet `divIcon`; viền nét đứt khi dự đoán |
| BuildingMarker | `map/building-marker.tsx` | 3 | Leaflet `CircleMarker`; tòa đang chọn luôn hiện tên |
| UserLocationMarker | `map/user-location-marker.tsx` | 7 | Leaflet `Circle` + `CircleMarker` |
| MapLegend | `map/map-legend.tsx` | 1 | Popover + Badge |
| LastUpdated | `map/last-updated.tsx` | 1 | Text |
| LocateButton | `map/locate-button.tsx` | 7 | Button |
| ParkingPreview | `parking/parking-preview.tsx` | 2 | Card trong Leaflet `Popup`, tự né mép màn hình |
| ParkingDetailSheet | `parking/parking-detail-sheet.tsx` | 2 | Khung `section` (không dùng Drawer) |
| CapacityBar | `parking/capacity-bar.tsx` | 2 | Progress |
| GateStatus | `parking/gate-status.tsx` | 2 | Badge + text |
| ParkingInfoList | `parking/parking-info-list.tsx` | 2 | `dl` |
| CrowdForecastChart | `parking/crowd-forecast-chart.tsx` | 5 | Cột `div` cao theo % |
| PredictionBadge | `parking/prediction-badge.tsx` | 5 | Badge outline |
| RecommendationSheet | `recommendation/recommendation-sheet.tsx` | 3 | Khung `section` 3 nấc (hỗ trợ cả kéo hoặc bấm tay nắm) |
| RecommendationCard | `recommendation/recommendation-card.tsx` | 3 | Card + Badge (kèm phút + mét đi bộ tới tòa đích) |
| ClassTimeChips | `recommendation/class-time-chips.tsx` | 3 | ToggleGroup (tự chọn sẵn giờ vào lớp sắp tới) |
| TopBar | `building/top-bar.tsx` | chung | Input chỉ đọc |
| BuildingPicker | `building/building-picker.tsx` | 3 | Drawer + Command (tìm tòa, lưu ★ vào `localStorage`, bỏ chọn) |
| ReportPrompt | `report/report-prompt.tsx` | 4 | Card |
| ReportThanksToast | (không có file) | 4 | `toast()` của sonner, gọi trong `page.tsx` |
| DirectionsBar | `directions/directions-bar.tsx` | 6 | Card |
| RouteLayer | `directions/route-layer.tsx` | 6 | Leaflet `Polyline`, nối thẳng các điểm |
| DirectionsSteps | `directions/directions-steps.tsx` | 6 | Khung tóm tắt (chưa có danh sách từng bước) |
| WalkTimeLabel | `directions/walk-time-label.tsx` | 7 | Text + icon |
| EmptyState / ErrorState | `common/empty-state.tsx`, `common/error-state.tsx` | chung | Card + Button |
| LoadingSkeleton | `common/loading-skeleton.tsx` | chung | Skeleton |

## State trong `page.tsx`

| State | Điều khiển |
| --- | --- |
| `selectedBuildingId`, `savedBuildingIds` | Tòa đang chọn / đã lưu; `null` → EmptyState |
| `buildingPickerOpen` | Mở BuildingPicker (2.6) |
| `classTime` | Chip giờ vào lớp |
| `previewParkingId` | Popup nhà xe (2.3) |
| `detailParkingId` | ParkingDetailSheet thay RecommendationSheet (2.4) |
| `sheetSnap` | 3 nấc sheet: `collapsed` / `half` / `full` (bấm tay nắm) |
| `directionsParkingId` | Chế độ chỉ đường: DirectionsBar thay TopBar, RouteLayer, DirectionsSteps (2.7) |
| `reportVisible` | Thẻ báo cáo (2.5) |
| `DEMO_STATE` (hằng số) | Xem màn 2.8: `loading`, `offline`, `no-location` |

Bố cục: điện thoại thì `aside` phủ lên bản đồ (trên: TopBar, chip, thẻ báo cáo; dưới: sheet). Từ `lg` (1024px) `aside` thành panel trái rộng `w-96`.

## Dữ liệu

- `lib/services/recommendation.ts` + `/api/buildings` + `/api/recommendations`: đã triển khai trọn vẹn logic & API cho **Chức năng 3** (26 tòa học HUST, tính khoảng cách đi bộ theo tòa đích, chấm điểm đề xuất dựa trên đi bộ + chỗ trống + tình trạng cổng, tính giờ *Có mặt trước*, lưu tòa đã chọn/đã đánh dấu ★ trong `localStorage`).
- `lib/contracts/campus.ts`: nơi duy nhất khai báo 7 nhà xe, 26 tòa học, tọa độ, diện tích và diện tích trung bình 1 xe. Nguồn OpenStreetMap, chưa đo thực địa.
- `lib/mock-data.ts`: tình trạng và chỗ trống giả của 7 nhà xe, mức đông theo giờ, tóm tắt chỉ đường.
- `lib/status.ts`: kiểu `ParkingStatus` và nhãn + class màu của 4 trạng thái. Ngưỡng chưa chốt.

## Chỗ khác thiết kế

- **Đường đi giả**: nối thẳng người dùng → nhà xe → tòa.
- **shadcn dùng Base UI** (style `base-nova`), không phải Radix/vaul. Dùng prop `render` thay cho `asChild`; ToggleGroup nhận giá trị dạng mảng. Hàm `cn` lấy từ gói `cn` của shadcn.
- **Sheet đề xuất và chi tiết** là khung `div` để dễ thành panel trái trên máy tính; đổi nấc bằng bấm, chưa kéo được.
- **Biểu đồ** dựng bằng `div`, chưa cài Recharts.
- **Mức đông theo giờ** viết sẵn, giống nhau cho mọi nhà xe.
- **Thẻ báo cáo** hiện ngay khi mở trang; chưa có điều kiện 5–20 phút.
- Chưa làm: bản đồ "bay" tới nhà xe, nút định vị, nút menu trên TopBar.
