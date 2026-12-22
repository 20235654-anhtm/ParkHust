# ParkHust

Web giúp sinh viên HUST chọn nhà để xe **còn chỗ và vào nhanh**: bản đồ OpenStreetMap khuôn viên Bách Khoa với **7 nhà xe thật & 26 tòa học** (`src/lib/contracts/campus.ts`), chạm để xem chi tiết cổng & dự đoán mức đông, đề xuất nhà xe theo tòa học đã lưu, chỉ đường Dijkstra kèm thời gian đi bộ/GPS, báo cáo 1 chạm và kết nối trực tiếp với cổng quẹt thẻ **Arduino Uno** + **Supabase**.

## Chạy thử

```bash
npm install
npm run dev        # mở http://localhost:3000
```

- Bản điện thoại: F12 → Ctrl+Shift+M → chọn rộng 390px. Bản máy tính: cửa sổ ≥ 1024px.
- Xem các màn đặc biệt: bấm nút menu `[=]` trên thanh trên cùng để chuyển trạng thái (`normal`, `no-building`, `loading`, `offline`, `no-location`), bật nhãn Dự đoán hoặc giả lập thẻ báo cáo sau gửi xe (cũng hỗ trợ query `?demo=...`, `?prediction=1`, `?report=1`).
- Trước khi đẩy code: `npm run build` và `npm run lint` phải sạch lỗi.

## Thư mục

```
src/
  app/page.tsx       Màn chính: ghép bản đồ + lớp nổi, giữ mọi useState, đọc dữ liệu giả
  components/
    ui/              Component shadcn (do CLI tạo, không sửa tay)
    map/             Bản đồ giả, huy hiệu, chú thích, nút định vị
    parking/         Popup + chi tiết nhà xe
    recommendation/  Sheet đề xuất, card, chip giờ vào lớp
    building/        TopBar, chọn tòa
    report/          Thẻ báo cáo 1 chạm
    directions/      Chỉ đường, thời gian đi bộ
    common/          Trạng thái trống / lỗi / đang tải
  lib/
    mock-data.ts     Dữ liệu giả
    status.ts        4 trạng thái + màu (khai báo duy nhất ở đây)
docs/                Tài liệu dự án
```

## Tài liệu

| File | Nội dung |
| --- | --- |
| [docs/tong-quan.md](docs/tong-quan.md) | Ý tưởng, công thức cốt lõi, 7 tính năng, nguồn dữ liệu |
| [docs/user-flow.md](docs/user-flow.md) | Luồng người dùng và chuyển màn hình |
| [docs/thiet-ke-bo-cuc-man-hinh.md](docs/thiet-ke-bo-cuc-man-hinh.md) | Bố cục từng màn, danh sách component (nguồn chuẩn) |
| [docs/component-hien-tai.md](docs/component-hien-tai.md) | Code hiện có, state, chỗ còn thiếu/TODO |
| [docs/kien-truc.md](docs/kien-truc.md) | Công nghệ, cấu trúc API/service, Supabase & Arduino Bridge |
