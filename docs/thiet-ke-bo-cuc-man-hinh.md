# Thiết kế bố cục màn hình – Web chọn nhà để xe cho sinh viên HUST

> Đây là nguồn chuẩn cho bố cục, tên component và luồng màn hình. Giai đoạn khung hiện tại dùng bản đồ giả và shadcn bản Base UI; những chỗ code đang khác file này xem [component-hien-tai.md](component-hien-tai.md).

Bản đồ khuôn viên HUST luôn là **nền** của web. Mọi thông tin khác hiện **nổi lên trên bản đồ** giống Google Maps: thanh tìm kiếm ở trên, thẻ trượt từ dưới lên (bottom sheet), popup nhỏ khi chạm vào nhà xe. Thiết kế ưu tiên **điện thoại** (khoảng 390 × 844); bản máy tính ở mục 4.

Quy ước trong các hình vẽ:

- `[P]` = huy hiệu nhà xe trên bản đồ, `(o)` = vị trí người dùng, `#` = tòa học đã chọn
- `[ ... ]` = nút bấm, `( ... )` = chip / nhãn
- Màu tình trạng: **Đã đầy** (xám) · **Đang tắc** (đỏ) · **Sắp tắc** (vàng) · **Còn chỗ** (xanh)

---

## 1. Bảng chức năng ↔ component

| # | Chức năng | Component | Nằm ở màn hình |
|---|---|---|---|
| 1 | Bản đồ tổng quan + màu tình trạng + giờ cập nhật | `MapView`, `ParkingMarker`, `MapLegend`, `LastUpdated` | Màn chính (2.1) |
| 2 | Chi tiết nhà xe | `ParkingPreview`, `ParkingDetailSheet`, `GateStatus`, `CapacityBar`, `ParkingInfoList` | 2.3, 2.4 |
| 3 | Đề xuất nhà xe theo tòa đã lưu | `BuildingPicker`, `ClassTimeChips`, `RecommendationSheet`, `RecommendationCard` | 2.1, 2.2, 2.6 |
| 4 | Yêu cầu báo cáo sau khi để xe | `ReportPrompt`, `ReportThanksToast` | 2.5 |
| 5 | Mức đông dự đoán (nhãn "Dự đoán") | `PredictionBadge`, `CrowdForecastChart` | 2.1, 2.2, 2.4 |
| 6 | Chỉ đường trên bản đồ | `RouteLayer`, `DirectionsBar`, `DirectionsSteps` | 2.7 |
| 7 | Thời gian đi bộ từ vị trí hiện tại | `LocateButton`, `UserLocationMarker`, `WalkTimeLabel` | 2.1, 2.2, 2.7 |
| – | Dùng chung | `TopBar`, `EmptyState`, `ErrorState`, `LoadingSkeleton` | Mọi màn |

### Danh sách component

| Component | Dựng từ (shadcn/ui hoặc thư viện) | Dữ liệu cần | Ghi chú |
|---|---|---|---|
| `MapView` | react-leaflet + OpenStreetMap | Danh sách nhà xe, tòa, vị trí người dùng | Luôn chiếm toàn màn hình, nằm dưới cùng |
| `ParkingMarker` | Leaflet `divIcon` | Tên, màu tình trạng, số chỗ trống, cờ dự đoán | Huy hiệu chữ P to, số chỗ trống bên dưới; viền nét đứt khi là dự đoán |
| `BuildingMarker` | Leaflet `circleMarker` | Tên tòa, tọa độ | Tòa đã chọn được tô nổi bật |
| `UserLocationMarker` | Leaflet `circle` | Tọa độ, sai số | Chấm xanh + vòng sai số |
| `MapLegend` | `Popover` + `Badge` | – | Nút nhỏ góc bản đồ, bấm mới mở chú thích 4 màu |
| `LastUpdated` | Text nhỏ | Thời điểm cập nhật | "Cập nhật 06:41" |
| `LocateButton` | `Button` (icon) | – | Nút tròn góc phải dưới, phía trên bottom sheet |
| `TopBar` | `Button` + `Input` | Tòa đang chọn | Thanh tìm kiếm nổi ở trên cùng |
| `BuildingPicker` | `Command` (trong `Drawer`) | Danh sách tòa, tòa đã lưu | Tìm tòa, đánh dấu sao để lưu |
| `ClassTimeChips` | `ToggleGroup` | Giờ bắt đầu các tiết | Hiện giờ vào lớp ngay trước và ngay sau lúc này, chọn sẵn giờ ngay sau (10 phút đầu sau giờ vào lớp thì chọn sẵn giờ vừa qua). Nút "Giờ khác" để tự nhập |
| `RecommendationSheet` | `Drawer` (vaul) | Danh sách đề xuất | Bottom sheet 3 nấc: thu gọn / nửa màn / toàn màn |
| `RecommendationCard` | `Card` + `Badge` | Tên, đi bộ (phút), chỗ trống, tình trạng cổng, giờ cần có mặt | Card đầu có nhãn "Đề xuất", 2 card sau "Dự phòng" |
| `ParkingPreview` | `Card` nổi | Tên, màu, chỗ trống, cổng | Popup nhỏ khi chạm huy hiệu, chạm tiếp để mở chi tiết |
| `ParkingDetailSheet` | `Drawer` | Toàn bộ thông tin nhà xe | Thay chỗ `RecommendationSheet` khi mở |
| `CapacityBar` | `Progress` | Chỗ trống / tổng chỗ | Thanh ngang đổi màu theo mức |
| `GateStatus` | `Badge` + text | Tình trạng từng cổng, số xe/phút, giờ cập nhật | Một dòng cho mỗi cổng |
| `ParkingInfoList` | Danh sách text | Giá vé, giờ mở/đóng cửa, loại xe nhận | |
| `CrowdForecastChart` | shadcn `Chart` (Recharts) | Mức đông theo giờ của thứ hôm nay | Cột giờ hiện tại được tô đậm |
| `PredictionBadge` | `Badge` (outline) | Cờ dự đoán | Chữ "Dự đoán", luôn đi kèm số liệu dự đoán |
| `ReportPrompt` | `Card` nổi hoặc `Alert` | Nhà xe người dùng vừa chọn | 2 nút lớn + nút ✕ bỏ qua |
| `ReportThanksToast` | `Sonner` (toast) | – | "Cảm ơn bạn đã báo cáo" |
| `RouteLayer` | Leaflet `Polyline` | Danh sách điểm đường đi | Nét liền xanh dương |
| `DirectionsBar` | `Card` nổi trên cùng | Điểm đi, điểm đến, thời gian, quãng đường | Thay `TopBar` khi đang chỉ đường |
| `DirectionsSteps` | `Drawer` + danh sách | Các bước đi | Tùy chọn, có thể làm sau |
| `WalkTimeLabel` | Text + icon | Số phút, số mét | Dùng trong card và thanh chỉ đường |
| `EmptyState` / `ErrorState` | `Card` + `Button` | Nội dung lỗi | Chưa chọn tòa, không lấy được vị trí, mất mạng |
| `LoadingSkeleton` | `Skeleton` | – | Khi đang tải trạng thái |

---

## 2. Bố cục các màn hình (điện thoại)

### 2.1 Màn chính – bản đồ + đề xuất thu gọn

Người dùng mở web là thấy ngay: tòa đang chọn, giờ vào lớp, bản đồ có màu các nhà xe, và nhà xe được đề xuất ở dưới cùng.

```
+--------------------------------------+
| [=]  Đến tòa: D8 (đã lưu)        [v] |  <- TopBar: chạm để đổi tòa (2.6)
+--------------------------------------+
| Vào lớp: (06:45) (08:25) (Giờ khác)  |  <- ClassTimeChips
|                                      |
|          [P]120             #D8      |
|      (xanh)                          |
|                    [P]15             |  <- ParkingMarker: màu + số chỗ trống
|   [P]0           (vàng)              |
|  (xám)                  [P]300       |
|                         (đỏ)         |
|              (o)                     |  <- vị trí người dùng
|                                      |
| [i] Chú thích       Cập nhật 06:41   |  <- MapLegend + LastUpdated
|                                [(+)] |  <- LocateButton
+======================================+
|               ------                 |  <- tay nắm kéo sheet
| ĐỀ XUẤT  Nhà xe C          (Còn chỗ) |
| Đi bộ 6' · Còn 120 chỗ · Cổng: nhanh |  <- RecommendationSheet (thu gọn)
| Có mặt trước 06:37   [Chỉ đường]     |
+--------------------------------------+
```

- Nếu dữ liệu là dự đoán: huy hiệu có viền nét đứt và dòng trong sheet có thêm `(Dự đoán)`.
- Kéo sheet lên để xem đủ 3 nhà xe (2.2).

### 2.2 Đề xuất mở rộng – 1 đề xuất + 2 dự phòng

```
+--------------------------------------+
| [=]  Đến tòa: D8 (đã lưu)        [v] |
| (bản đồ phía sau bị che một nửa)     |
+======================================+
|               ------                 |
| Nhà xe phù hợp cho D8 · vào lớp 06:45|
|                                      |
| +----------------------------------+ |
| | ĐỀ XUẤT                (Còn chỗ) | |
| | Nhà xe C                         | |
| | Đi bộ 6 phút   Còn 120 / 600 chỗ | |
| | Cổng: vào nhanh                  | |
| | Có mặt trước 06:37  [Chỉ đường]  | |
| +----------------------------------+ |
| +----------------------------------+ |
| | DỰ PHÒNG 1            (Đang tắc) | |
| | Nhà xe A                         | |
| | Đi bộ 2 phút   Còn 300 / 800 chỗ | |
| | Cổng: đang tắc (Dự đoán)         | |
| | Có mặt trước 06:41  [Chỉ đường]  | |
| +----------------------------------+ |
| +----------------------------------+ |
| | DỰ PHÒNG 2             (Sắp tắc) | |
| | Nhà xe B  ...                    | |
| +----------------------------------+ |
|                                      |
| Nhà xe đã đầy: Nhà xe D (ẩn)         |
+--------------------------------------+
```

- Chạm vào một card: bản đồ bay tới nhà xe đó và mở chi tiết (2.4).
- `[Chỉ đường]` mở chế độ chỉ đường (2.7).

### 2.3 Popup khi chạm vào nhà xe trên bản đồ

Popup nhỏ giống Google Maps, chưa che bản đồ.

```
+--------------------------------------+
| [=]  Đến tòa: D8 (đã lưu)        [v] |
|                                      |
|            +--------------------+    |
|            | Nhà xe B (Sắp tắc) |    |  <- ParkingPreview
|            | Còn 15 / 400 chỗ   |    |
|            | Cổng: hơi đông     |    |
|            | Đi bộ đến D8: 8'   |    |
|            | [Xem chi tiết  >]  |    |
|            +---------v----------+    |
|                     [P]15            |
|                                      |
|              (o)                     |
+======================================+
| ĐỀ XUẤT  Nhà xe C  ...               |
+--------------------------------------+
```

### 2.4 Chi tiết nhà xe

Mở từ popup, từ card đề xuất, hoặc kéo sheet lên.

```
+--------------------------------------+
| (bản đồ phía sau, nhà xe được ghim)  |
+======================================+
|               ------                 |
| Nhà xe B                    [X]      |
| (Sắp tắc)              Cập nhật 06:41|
|                                      |
| Chỗ trống                            |
| [#############.........]  15 / 400   |  <- CapacityBar
|                                      |
| Cổng                                 |
| Cổng chính   (Hơi đông)   18 xe/phút |  <- GateStatus (mỗi cổng 1 dòng)
| Cổng phụ     (Vào nhanh)   6 xe/phút |
|                                      |
| Mức đông hôm nay (Thứ Hai) (Dự đoán) |
|   |      #                           |
|   |    # # #        #                |  <- CrowdForecastChart
|   |  # # # # #    # # #              |
|   +--6h--7h--8h--9h--10h--11h--      |
|          ^ bây giờ                   |
|                                      |
| Giá vé       3.000đ / lượt (mẫu)     |
| Mở cửa       06:00 – 21:30 (mẫu)     |  <- ParkingInfoList
| Nhận xe      Xe máy, xe đạp          |
| Đi bộ đến D8 8 phút (520 m)          |
|                                      |
| [ Chỉ đường đến đây ]                |
+--------------------------------------+
```

- Khi chưa có dữ liệu thời gian thực: tình trạng và số chỗ hiện kèm `(Dự đoán)`, dòng "Cập nhật" đổi thành "Dự đoán theo Thứ Hai, 06:40".

### 2.5 Yêu cầu báo cáo 1 chạm

Hiện khi người dùng **mở lại web 5–20 phút sau khi đã chọn một nhà xe**. Hiện ngay trên màn chính, không chuyển trang.

```
+--------------------------------------+
| [=]  Đến tòa: D8 (đã lưu)        [v] |
| +----------------------------------+ |
| | Lúc nãy vào Nhà xe C thế nào? [x]| |  <- ReportPrompt
| | [  Vào nhanh  ]  [ Phải chờ lâu ]| |
| +----------------------------------+ |
|                                      |
|          [P]120             #D8      |
|                    [P]15             |
|              (o)                     |
+======================================+
| ĐỀ XUẤT  Nhà xe C  ...               |
+--------------------------------------+
```

- Bấm một nút: thẻ biến mất, hiện toast "Cảm ơn bạn đã báo cáo".
- Bấm `[x]` hoặc bỏ qua: không hỏi lại cho lần gửi xe đó.

### 2.6 Chọn và lưu tòa học

Mở khi chạm `TopBar`.

```
+--------------------------------------+
| [<]  Tìm tòa học...                  |  <- BuildingPicker (Command)
+--------------------------------------+
| ĐÃ LƯU                               |
|  *  D8                       [chọn]  |
|  *  C7                       [chọn]  |
|                                      |
| TẤT CẢ TÒA                           |
|  o  C1                          [*]  |
|  o  C2                          [*]  |
|  o  D3                          [*]  |
|  o  D5                          [*]  |
|  o  TC (Nhà thi đấu)            [*]  |
|  ...                                 |
+--------------------------------------+
```

- `[*]` = lưu / bỏ lưu tòa. Chọn tòa xong: quay về màn chính và cập nhật đề xuất.

### 2.7 Chỉ đường và thời gian đi bộ

Mở từ `[Chỉ đường]`. Đường đi được vẽ trên bản đồ.

```
+--------------------------------------+
| [<]  Từ: Vị trí của tôi              |  <- DirectionsBar
|      Đến: Nhà xe C  ->  Tòa D8       |
|      Đi bộ 9 phút · 650 m            |
+--------------------------------------+
|                                      |
|          [P]C ===========            |
|          ||             ||           |  <- RouteLayer
|          ||             #D8          |
|         (o)                          |
|                                      |
|                                [(+)] |
+======================================+
|  Đến nhà xe: đi xe ~3'               |
|  Từ nhà xe đến D8: đi bộ 6'          |  <- tóm tắt (DirectionsSteps tùy chọn)
|  Có mặt ở nhà xe trước 06:37         |
|              [ Kết thúc ]            |
+--------------------------------------+
```

- Nếu chưa cho phép định vị: "Từ" mặc định là nhà xe, chỉ hiện đoạn đi bộ nhà xe → tòa.

### 2.8 Các trạng thái đặc biệt

```
Chưa chọn tòa                    Không lấy được vị trí
+------------------------------+ +------------------------------+
| Bạn học ở tòa nào?           | | Không lấy được vị trí.       |
| Chọn tòa để nhận đề xuất     | | Bật định vị hoặc chọn điểm   |
| nhà xe phù hợp.              | | xuất phát trên bản đồ.       |
| [   Chọn tòa học   ]         | | [ Thử lại ]   [ Bỏ qua ]     |
+------------------------------+ +------------------------------+

Đang tải                         Mất kết nối
+------------------------------+ +------------------------------+
| [==========          ]       | | Không cập nhật được dữ liệu. |
| [=============       ]       | | Đang hiện dữ liệu lúc 06:35. |
| [=======             ]       | | [ Thử lại ]                  |
+------------------------------+ +------------------------------+
```

---

## 3. Luồng chuyển màn hình

```
              +----------------+
              | 2.1 Màn chính  |<-------------------------+
              +----------------+                          |
               |   |    |    |                            |
   chạm TopBar |   |    |    | mở lại web sau khi gửi xe  |
               v   |    |    v                            |
   +-------------+ |    |  +-------------------+          |
   | 2.6 Chọn tòa| |    |  | 2.5 Báo cáo 1 chạm|----------+
   +-------------+ |    |  +-------------------+
     chọn tòa ->   |    |
     về 2.1        |    | chạm huy hiệu [P]
     kéo sheet lên |    v
                   |  +--------------+  Xem chi tiết  +----------------+
                   |  | 2.3 Popup    |--------------->| 2.4 Chi tiết   |
                   v  +--------------+                +----------------+
   +------------------+  chạm card                           |
   | 2.2 Đề xuất      |------------------------------------->|
   |   mở rộng        |                                      |
   +------------------+                                      |
          | [Chỉ đường]                    [Chỉ đường đến đây]|
          v                                                  v
        +------------------------------------------------------+
        | 2.7 Chỉ đường  --- [Kết thúc] ---> quay về 2.1       |
        +------------------------------------------------------+
```

---

## 4. Bản máy tính (màn rộng ≥ 1024px)

Bottom sheet trở thành **panel trái cố định**; bản đồ chiếm phần còn lại.

```
+-------------------------+--------------------------------------------+
| Đến tòa: D8         [v] |                                            |
| Vào lớp: (06:45) (08:25)|        [P]120                 #D8          |
+-------------------------+                                            |
| ĐỀ XUẤT       (Còn chỗ) |                  [P]15                     |
| Nhà xe C                |   [P]0                                     |
| Đi bộ 6' · 120 chỗ      |                         [P]300             |
| Có mặt trước 06:37      |            (o)                             |
| [Chỉ đường]             |                                            |
|-------------------------|                                            |
| DỰ PHÒNG 1   (Đang tắc) |                                            |
| Nhà xe A ...            |                                            |
|-------------------------|                                            |
| DỰ PHÒNG 2    (Sắp tắc) |                                            |
| Nhà xe B ...            |   [i] Chú thích        Cập nhật 06:41      |
+-------------------------+--------------------------------------------+
```

- Chạm nhà xe: panel trái chuyển sang nội dung chi tiết (2.4), có nút quay lại.
- `ReportPrompt` hiện ở góc trên panel trái.

---

## 5. Việc cần chốt khi làm giao diện

- Thứ tự 4 màu và ngưỡng (bao nhiêu % là "Sắp tắc") – lấy từ file cấu hình chung.
- Có làm `DirectionsSteps` (danh sách từng bước) hay chỉ vẽ đường và tóm tắt thời gian.
- Giá vé, giờ mở cửa trong hình là số mẫu; cần thay bằng dữ liệu thật.
