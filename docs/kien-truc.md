# Kiến trúc

Toàn bộ viết bằng **TypeScript**, deploy lên **Vercel** (có HTTPS, cần cho định vị). Frontend và backend chung một repo Next.js.

## Công nghệ

| Phần | Công nghệ | Trạng thái |
| --- | --- | --- |
| Frontend | Next.js 16 (App Router) + Tailwind CSS 4 | Đã có |
| Giao diện | shadcn/ui (Base UI) + lucide-react, sonner | Đã có |
| Bản đồ | Leaflet (react-leaflet) + OpenStreetMap | Chưa, đang dùng bản đồ giả |
| Biểu đồ | shadcn Chart (Recharts) | Chưa, đang dùng `div` |
| API | Next.js Route Handlers | Đã có `/api/buildings`, `/api/recommendations`, `/api/parkings`, `/api/parkings/[id]/forecast`, `/api/directions`, `/api/reports`, `/api/swipes` |
| Cơ sở dữ liệu | Supabase (PostgreSQL) | Đã nối server-side qua PostgREST (`src/lib/supabase/server.ts`), có schema & seed ở `supabase/` |
| Cập nhật trực tiếp | Supabase Realtime | Chưa |
| Tính trạng thái mỗi phút | Supabase Cron (pg_cron) | Đã có hàm SQL `refresh_parking_status_snapshots()` trong `supabase/migrations/` |
| Tài khoản (tùy chọn) | Supabase Auth | Chưa |
| Giả lập quẹt thẻ | Script Node.js/TypeScript | Chưa |

## Luồng dữ liệu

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
src/
  app/api/
    parkings/route.ts              GET danh sách + tình trạng
    parkings/[id]/route.ts         GET chi tiết (cổng, giá, giờ mở)
    parkings/[id]/forecast/route.ts  GET mức đông dự đoán theo giờ
    buildings/route.ts             GET danh sách tòa
    recommendations/route.ts       GET ?building=D8&time=06:45
    reports/route.ts               POST báo cáo 1 chạm
    swipes/route.ts                POST sự kiện quẹt thẻ
  lib/
    supabase/                      client Supabase (server, browser)
    services/                      logic nghiệp vụ: trạng thái, đề xuất, dự đoán
  types/                           kiểu dùng chung FE + BE
supabase/
  migrations/                      SQL tạo bảng
  seed.sql                         dữ liệu nền
scripts/                           giả lập quẹt thẻ
```

- Route handler chỉ nhận request → gọi service → trả JSON; logic để ở `lib/services/`.
- Thay dữ liệu giả: chỉ sửa `page.tsx` (gọi API thay vì import `mock-data.ts`); component giữ nguyên vì chỉ nhận props.
- Khóa Supabase để trong `.env.local`, không commit.

## Lưu ý

- Next.js 16 có thay đổi so với bản cũ; đối chiếu tài liệu trong `node_modules/next/dist/docs/` khi viết route handler.
- Leaflet chỉ chạy trên trình duyệt: tải component bản đồ bằng `dynamic(..., { ssr: false })`.
- Không dùng Vercel Cron cho việc tính mỗi phút (gói miễn phí chỉ chạy 1 lần/ngày); dùng Supabase Cron.
- Supabase miễn phí: giới hạn 500 MB, tự tạm dừng nếu 1 tuần không hoạt động. Chỉ giữ 1–2 tuần sự kiện quẹt thẻ thô; mở project vài ngày trước buổi thuyết trình.
