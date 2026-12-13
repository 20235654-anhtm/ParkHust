# ParkHust

Web giúp sinh viên HUST chọn nhà để xe **còn chỗ và vào nhanh**: bản đồ OpenStreetMap khuôn viên Bách Khoa hiển thị màu tình trạng từng nhà xe, chạm để xem chi tiết cổng & dự đoán mức đông, đề xuất nhà xe theo tòa học đã lưu, chỉ đường kèm tính thời gian đi bộ và báo cáo 1 chạm sau khi gửi xe.

## Chạy thử

```bash
npm install
npm run dev        # mở http://localhost:3000
```

- **Giả lập thêm luồng quẹt thẻ trực tiếp ở cổng** (mở terminal thứ 2 khi đang chạy `npm run dev`):
  ```bash
  npm run simulate
  # hoặc giả lập cổng nhà xe C7 đang xếp hàng quẹt sát nhau:
  node scripts/simulate-swipes.mjs --parking=c --mode=jam
  ```
- **Thử nhanh 7 chức năng trên trình duyệt**:
  1. **Bản đồ tổng quan & 4 màu**: Mở trang để thấy 5 nhà xe HUST đủ 4 trạng thái (**Còn chỗ**, **Sắp tắc**, **Đang tắc**, **Đã đầy**) kèm giờ cập nhật và bảng **Chú thích**.
  2. **Chi tiết nhà xe**: Chạm huy hiệu `[P]` để mở popup → bấm **Xem chi tiết** để xem thanh chỗ trống/tổng chỗ, tình trạng từng cổng + số xe/phút + giờ cập nhật, biểu đồ mức đông theo giờ, giá vé, giờ mở cửa.
  3. **Đề xuất theo tòa học đã lưu**: Chạm thanh trên cùng (`Đến tòa: D8`) để tìm, đánh dấu ★ lưu tòa và đổi tòa; đổi chip giờ vào lớp để nhận **1 Đề xuất + 2 Dự phòng** (ẩn nhà xe đã đầy).
  4. **Báo cáo 1 chạm khi mở lại web**: Bấm **Chỉ đường** vào một nhà xe → tải lại trang (F5) hoặc chuyển tab rồi quay lại (trong vòng 20 phút) → thẻ *"Lúc nãy vào ... thế nào?"* xuất hiện ngay trên màn chính.
  5. **Mức đông dự đoán**: Xem **Nhà xe Parabol (Giải Phóng)** (chưa có quẹt thẻ mới) có huy hiệu **viền nét đứt** và nhãn **Dự đoán** theo Thứ & khung giờ.
  6. **Chỉ đường trên bản đồ**: Bấm **Chỉ đường** để xem đường đi thực tế trong khuôn viên HUST từ vị trí đang đứng → nhà xe → tòa học.
  7. **Tính thời gian đi bộ từ vị trí đang đứng**: Bấm nút định vị góc phải dưới để lấy GPS thật, hoặc **chạm trực tiếp vào bất kỳ vị trí nào trên bản đồ** để đặt điểm đang đứng và xem thời gian + quãng đường đi bộ cập nhật tức thì.
- Giao diện luôn hiển thị chuẩn **điện thoại**: khi mở trên máy tính sẽ tự động nằm trong khung điện thoại (`~412px`) căn giữa màn hình (hỗ trợ giữ chuột kéo hoặc vuốt tay nắm để mở rộng/thu gọn bottom sheet); mở trên điện thoại thật sẽ full màn hình.
- Xem các màn đặc biệt: đổi `DEMO_STATE` đầu file `src/app/page.tsx` (`loading`, `offline`, `no-location`).
- Trước khi đẩy code: `npm run build` và `npm run lint` phải sạch lỗi.

## Tài liệu

| File | Nội dung |
| --- | --- |
| [docs/tong-quan.md](docs/tong-quan.md) | Ý tưởng, công thức cốt lõi, 7 tính năng, nguồn dữ liệu |
| [docs/user-flow.md](docs/user-flow.md) | Luồng người dùng và chuyển màn hình |
| [docs/thiet-ke-bo-cuc-man-hinh.md](docs/thiet-ke-bo-cuc-man-hinh.md) | Bố cục từng màn, danh sách component (nguồn chuẩn) |
| [docs/component-hien-tai.md](docs/component-hien-tai.md) | Component hiện có, state và luồng dữ liệu |
| [docs/kien-truc.md](docs/kien-truc.md) | Công nghệ, cấu trúc API/service và schema Supabase |
