# User flow

Bản đồ luôn là nền; mọi thứ khác nổi lên trên (thanh trên cùng, popup, bottom sheet). Mã màn (2.1…) theo [thiet-ke-bo-cuc-man-hinh.md](thiet-ke-bo-cuc-man-hinh.md).

## Sơ đồ chuyển màn

```
2.1 Màn chính ──chạm TopBar──────────> 2.6 Chọn tòa ──chọn tòa──> 2.1
     │  ├──kéo sheet lên─────────────> 2.2 Danh sách nhà xe ──chạm card──> 2.4
     │  ├──chạm huy hiệu [P]─────────> 2.3 Popup ──Xem chi tiết──> 2.4 Chi tiết
     │  └──mở lại web sau khi gửi xe─> 2.5 Báo cáo 1 chạm ──> 2.1
     │
2.2 [Chỉ đường] / 2.4 [Chỉ đường đến đây] ──> 2.7 Chỉ đường ──Kết thúc──> 2.1
```

## Luồng chính

**1. Mở web và đi tới nhà xe được đề xuất**
1. Mở web → thấy tòa đã lưu, giờ vào lớp gần nhất, bản đồ màu các nhà xe, nhà xe đề xuất ở đáy (2.1).
2. Đổi giờ vào lớp bằng chip nếu cần.
3. Kéo sheet lên → xem danh sách mọi nhà xe xếp theo độ phù hợp (2.2).
4. Bấm "Chỉ đường" → đường đi trên bản đồ, thời gian đi xe + đi bộ, giờ cần có mặt (2.7) → "Kết thúc" về 2.1.

**2. Xem một nhà xe bất kỳ**
1. Chạm huy hiệu [P] → popup nhỏ: tình trạng, chỗ trống, cổng, đi bộ đến tòa (2.3).
2. "Xem chi tiết" → sheet chi tiết: thanh chỗ trống, từng cổng, biểu đồ mức đông hôm nay, giá vé, giờ mở (2.4).
3. "Chỉ đường đến đây" → 2.7.

**3. Đổi / lưu tòa học**
1. Chạm TopBar → danh sách "Đã lưu" và "Tất cả tòa", có ô tìm (2.6).
2. Bấm ★ để lưu / bỏ lưu; chọn một tòa → về 2.1, đề xuất cập nhật theo tòa mới.

**4. Báo cáo sau khi gửi xe**
1. Mở lại web 5–20 phút sau khi chọn nhà xe → thẻ "Lúc nãy vào Nhà xe C thế nào?" (2.5).
2. Bấm "Vào nhanh" / "Phải chờ lâu" → thẻ biến mất, toast "Cảm ơn bạn đã báo cáo".
3. Bấm ✕ → không hỏi lại cho lần gửi xe đó.

## Trạng thái đặc biệt (2.8)

| Tình huống | Hiển thị |
| --- | --- |
| Chưa chọn tòa | "Bạn học ở tòa nào?" + nút Chọn tòa học |
| Không lấy được vị trí | Thông báo + Thử lại / Bỏ qua; chỉ đường chỉ còn đoạn nhà xe → tòa |
| Đang tải | Khung xám (skeleton) |
| Mất kết nối | "Đang hiện dữ liệu lúc 06:35" + Thử lại |
| Chưa có dữ liệu thời gian thực | Số liệu kèm nhãn "Dự đoán", huy hiệu viền nét đứt |

## Máy tính (≥ 1024px)

Bottom sheet thành panel trái cố định; chạm nhà xe thì panel chuyển sang chi tiết, có nút quay lại.
