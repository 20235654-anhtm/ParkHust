# Tổng quan

## Mục tiêu

Giúp sinh viên HUST chọn nhà để xe **còn chỗ và vào nhanh** để kịp giờ vào lớp. Người dùng chủ yếu dùng điện thoại.

Vấn đề: có nhà xe còn nhiều chỗ nhưng cổng quẹt thẻ xếp hàng dài. Vì vậy web theo dõi riêng 2 thứ: **chỗ trống** và **mức tắc ở cổng**.

## Cốt lõi tính toán

Mọi số liệu tính từ dữ liệu quẹt thẻ ở cổng.

1. **Chỗ trống**
   - Số xe đang đỗ = lượt vào − lượt ra.
   - Chỗ trống = (diện tích đỗ − số xe đang đỗ × diện tích 1 xe) ÷ diện tích 1 xe.
   - Tổng chỗ = diện tích đỗ ÷ diện tích 1 xe.
2. **Mức tắc ở cổng**: dựa trên khoảng cách giữa các lần quẹt liên tiếp trong vài phút gần nhất.
   - Quẹt sát nhau liên tục, gần tốc độ tối đa (~5–6 giây/xe) → **đang tắc**.
   - Quẹt thưa, không đều → **rảnh**.
   - Tốc độ tối đa ước lượng từ các khoảng cách ngắn nhất trong dữ liệu.
   - Số xe/phút chỉ hiển thị kèm, không dùng một mình để kết luận tắc.
3. **Dự đoán**: khi chưa có dữ liệu mới, lấy trung bình cùng thứ trong tuần và cùng khung giờ các tuần trước. Luôn gắn nhãn "Dự đoán".

4 trạng thái hiển thị: **Hết chỗ** (xám) · **Tắc** (đỏ) · **Đông** (vàng) · **Thoáng** (xanh lá).

## 7 tính năng

| # | Tính năng | Nội dung |
| --- | --- | --- |
| 1 | Bản đồ tổng quan | Mỗi nhà xe 1 màu tình trạng, kèm giờ cập nhật |
| 2 | Chi tiết nhà xe | Cổng, xe/phút, chỗ trống / tổng, giá vé, giờ mở cửa |
| 3 | Đề xuất nhà xe | Theo tòa đã lưu: danh sách mọi nhà xe xếp theo độ phù hợp (đi bộ, chỗ trống, cổng) |
| 4 | Báo cáo 1 chạm | Mở lại web sau khi gửi xe: "Vào nhanh / Phải chờ lâu", có nút bỏ qua |
| 5 | Mức đông dự đoán | Theo thứ và khung giờ, nhãn "Dự đoán" |
| 6 | Chỉ đường | Vẽ đường đi đến nhà xe / tòa |
| 7 | Thời gian đi bộ | Từ vị trí hiện tại đến đích |

Mỗi tính năng làm trọn FE, BE, API.

## Nguồn dữ liệu

1. **Quẹt thẻ ở cổng** (vào/ra, thời điểm). Hiện giả lập bằng script: dữ liệu lịch sử và dữ liệu chạy trực tiếp khi demo.
2. **Báo cáo 1 chạm** của sinh viên, hiệu lực khoảng 15 phút.
3. **Dữ liệu nền** nhập một lần: vị trí, diện tích nhà xe, cổng, giá vé, giờ mở cửa, vị trí tòa. Bản đồ nền OpenStreetMap.

## Nhóm tự quyết sau

- Công thức xếp hạng đề xuất.
- Ngưỡng màu (bao nhiêu % là sắp tắc, bao nhiêu giây là đang tắc); để trong file cấu hình.
- Thiết kế cơ sở dữ liệu.
- Tài khoản người dùng hay chỉ lưu tòa trong trình duyệt.
- Thiết bị quẹt thẻ thật (Arduino / Android), gửi vào cùng API với script giả lập.
