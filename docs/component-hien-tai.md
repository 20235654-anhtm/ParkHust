# Component hiện tại

Hệ thống đã hoạt động đầy đủ **7 tính năng** trên bản đồ thực **OpenStreetMap (Leaflet)** kết hợp **Next.js Route Handlers** và các service tính toán cốt lõi.

## Component

| Component | File | Chức năng | Dựng từ |
| --- | --- | --- | --- |
| MapView | `map/map-view.tsx` | 1 | `next/dynamic` (`ssr: false`) bọc `MapCanvas` |
| MapCanvas | `map/map-canvas.tsx` | 1, 6, 7 | `react-leaflet` `MapContainer` + `TileLayer` OpenStreetMap |
| MapViewportController | `map/map-viewport-controller.tsx` | 1, 6, 7 | `useMap` (`flyTo`, `fitBounds`) + `useMapEvents` |
| ParkingMarker | `map/parking-marker.tsx` | 1, 2, 5 | Leaflet `Marker` (`divIcon`) + `Popup`; viền nét đứt khi dự đoán |
| BuildingMarker | `map/building-marker.tsx` | 3 | Leaflet `Marker` (`divIcon`), tô nổi bật tòa đang chọn |
| UserLocationMarker | `map/user-location-marker.tsx` | 7 | Leaflet `Circle` (vòng sai số theo mét) + `Marker` chấm xanh |
| MapLegend | `map/map-legend.tsx` | 1 | Popover + Badge |
| LastUpdated | `map/last-updated.tsx` | 1 | Text |
| LocateButton | `map/locate-button.tsx` | 7 | Button bật `watchPosition` theo dõi di chuyển trực tiếp (đổi màu xanh khi đang bám vị trí) |
| ParkingPreview | `parking/parking-preview.tsx` | 2 | Card hiển thị trong Popup của `ParkingMarker` |
| ParkingDetailSheet | `parking/parking-detail-sheet.tsx` | 2 | Bottom sheet chi tiết nhà xe (hỗ trợ kéo xuống để đóng) |
| CapacityBar | `parking/capacity-bar.tsx` | 2 | Progress |
| GateStatus | `parking/gate-status.tsx` | 2 | Badge + số xe/phút + thời điểm cập nhật từng cổng |
| ParkingInfoList | `parking/parking-info-list.tsx` | 2, 7 | `dl` (giá vé, mở cửa, loại xe, đi bộ đến tòa & từ chỗ đứng) |
| CrowdForecastChart | `parking/crowd-forecast-chart.tsx` | 5 | Biểu đồ cột `div` theo % mức đông từng giờ của thứ hôm nay |
| PredictionBadge | `parking/prediction-badge.tsx` | 5 | Badge outline nhãn `"Dự đoán"` |
| RecommendationSheet | `recommendation/recommendation-sheet.tsx` | 3 | Bottom sheet 3 nấc (`collapsed` / `half` / `full`), bấm hoặc vuốt kéo |
| RecommendationCard | `recommendation/recommendation-card.tsx` | 3 | Card + Badge |
| ClassTimeChips | `recommendation/class-time-chips.tsx` | 3 | ToggleGroup (tự chọn sẵn giờ vào lớp sắp tới) |
| TopBar | `building/top-bar.tsx` | chung | Input chỉ đọc mở `BuildingPicker` |
| BuildingPicker | `building/building-picker.tsx` | 3 | Drawer + Command (tìm & đánh dấu sao lưu `localStorage`) |
| ReportPrompt | `report/report-prompt.tsx` | 4 | Card hỏi 1 chạm khi mở lại web sau khi gửi xe |
| ReportThanksToast | (trong `page.tsx`) | 4 | `toast()` của sonner + gửi `POST /api/reports` |
| DirectionsBar | `directions/directions-bar.tsx` | 6, 7 | Card thanh tóm tắt lộ trình trên cùng |
| RouteLayer | `directions/route-layer.tsx` | 6 | Leaflet `Polyline` (chặng tới nhà xe + chặng đi bộ tới tòa) |
| DirectionsSteps | `directions/directions-steps.tsx` | 6, 7 | Thời gian đi xe, đi bộ tới tòa, đi bộ thẳng từ chỗ đứng, giờ cần có mặt |
| WalkTimeLabel | `directions/walk-time-label.tsx` | 7 | Text + icon số phút và số mét đi bộ |
| EmptyState / ErrorState | `common/empty-state.tsx`, `common/error-state.tsx` | chung | Card + Button |
| LoadingSkeleton | `common/loading-skeleton.tsx` | chung | Skeleton |

## State & Luồng dữ liệu trong `page.tsx`

- Chỉ `src/app/page.tsx` gọi API (`/api/buildings`, `/api/parkings`, `/api/recommendations`, `/api/parkings/[id]/forecast`, `/api/directions`, `/api/reports`), tự động làm mới định kỳ mỗi 20 giây và lưu tòa học + phiên gửi xe trong `localStorage`.
- Tạm thời người dùng cũng có thể **chạm trực tiếp lên nền bản đồ** (khi không mở popup) để đổi nhanh vị trí đang đứng và kiểm thử tính thời gian đi bộ tới tòa đích / nhà xe.
- Hằng số `DEMO_STATE` ở đầu `page.tsx` vẫn được giữ để kiểm tra nhanh các màn hình trạng thái đặc biệt (`loading`, `offline`, `no-location`).
