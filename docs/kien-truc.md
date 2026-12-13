# Kiến trúc

Toàn bộ viết bằng **TypeScript**, deploy được lên **Vercel** (có HTTPS cho định vị GPS). Frontend và Backend chung một repo Next.js 16.

## Công nghệ

| Phần | Công nghệ | Trạng thái |
| --- | --- | --- |
| Frontend | Next.js 16 (App Router) + Tailwind CSS 4 | Đã có |
| Giao diện | shadcn/ui (Base UI) + lucide-react, sonner | Đã có |
| Bản đồ | Leaflet (`react-leaflet`) + OpenStreetMap | Đã có |
| Biểu đồ | Biểu đồ cột `div` nhẹ theo % (có thể nâng lên Recharts sau) | Đã có |
| API | Next.js Route Handlers (`src/app/api/...`) | Đã có |
| Kho dữ liệu chạy thử | In-memory store (`globalThis`) + tự động mô phỏng luồng thẻ HUST | Đã có |
| Cơ sở dữ liệu SQL | Schema & seed SQL sẵn cho Supabase (`supabase/`) | Đã có file SQL |
| Giả lập quẹt thẻ | Script Node.js (`scripts/simulate-swipes.mjs` / `npm run simulate`) | Đã có |

## Cấu trúc thư mục Backend & Services

```
src/
  app/api/
    parkings/route.ts                GET danh sách nhà xe + tình trạng
    parkings/[id]/route.ts           GET chi tiết 1 nhà xe
    parkings/[id]/forecast/route.ts  GET mức đông dự đoán theo giờ trong ngày
    buildings/route.ts               GET danh sách tòa học HUST
    recommendations/route.ts         GET ?building=d8&time=06:45
    directions/route.ts              GET ?parking=c&building=d8&time=06:45&lat=...&lng=...
    reports/route.ts                 POST báo cáo 1 chạm ("fast" | "slow")
    swipes/route.ts                  POST sự kiện quẹt thẻ ("in" | "out")
  lib/
    config.ts                        Ngưỡng chỗ trống, mức tắc cổng, vận tốc đi bộ/đi xe
    status.ts                        4 trạng thái + màu chuẩn duy nhất
    services/
      campus-data.ts                 Tọa độ tòa học, nhà xe, cổng & đồ thị lối đi HUST
      store.ts                       Kho lưu sự kiện quẹt thẻ & báo cáo 1 chạm (local)
      parking-status.ts              Tính chỗ trống, mức tắc cổng & fallback dự đoán
      forecast.ts                    Tính mức đông dự đoán theo Thứ & khung giờ
      recommendation.ts              Xếp hạng 1 đề xuất + 2 dự phòng theo tòa & giờ học
      routing.ts                     Dijkstra tìm đường nội bộ HUST & tính thời gian đi bộ
  types/
    parking.ts                       Kiểu dữ liệu dùng chung FE + BE
supabase/
  migrations/001_init.sql            SQL tạo bảng PostgreSQL / Supabase
  seed.sql                           Dữ liệu nền khuôn viên HUST
scripts/
  simulate-swipes.mjs                Giả lập quẹt thẻ trực tiếp gửi vào /api/swipes
```

## Lưu ý kỹ thuật

- Dự án bật `cacheComponents: true` trong `next.config.ts`: các `GET` Route Handler gọi `await connection()` từ `next/server` để luôn tính toán dữ liệu thời gian thực theo từng request, không dùng `export const dynamic`.
- Leaflet chỉ chạy trên trình duyệt: `MapView` tải `MapCanvas` qua `next/dynamic(..., { ssr: false })` và bọc `isolate z-0` để các lớp nổi (`aside z-30`, `Drawer`) luôn hiển thị phía trên bản đồ.
