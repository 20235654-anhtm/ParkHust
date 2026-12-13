-- Dữ liệu nền khuôn viên ĐH Bách khoa Hà Nội (HUST)

insert into public.buildings (id, name, full_name, lat, lng, default_saved) values
  ('d8', 'D8', 'Tòa D8 – Giảng đường', 21.00375, 105.84495, true),
  ('c7', 'C7', 'Tòa C7 – Trung tâm & Giảng đường', 21.00525, 105.84235, true),
  ('d9', 'D9', 'Tòa D9 – Giảng đường', 21.00335, 105.84435, false),
  ('d6', 'D6', 'Tòa D6 – Giảng đường', 21.00365, 105.84345, false),
  ('d3', 'D3', 'Tòa D3 – D3-5', 21.00445, 105.84565, false),
  ('d5', 'D5', 'Tòa D5 – Giảng đường', 21.00415, 105.84635, false),
  ('c1', 'C1', 'Tòa C1 – Hành chính & Hội trường', 21.00585, 105.84335, false),
  ('c2', 'C2', 'Tòa C2 – Hội trường', 21.00625, 105.84365, false),
  ('c9', 'C9', 'Tòa C9 – Giảng đường', 21.00465, 105.84215, false),
  ('b1', 'B1', 'Tòa B1 – Trường CNTT & Truyền thông', 21.00435, 105.84695, false),
  ('tqb', 'Thư viện TQB', 'Thư viện Tạ Quang Bửu', 21.00475, 105.84405, false),
  ('tc', 'TC (Nhà thi đấu)', 'Nhà thi đấu Bách Khoa', 21.00285, 105.84655, false)
on conflict (id) do nothing;

insert into public.parking_lots (id, name, lat, lng, area_sqm, bike_area_sqm, price, hours, vehicles) values
  ('c', 'Nhà xe C7 (Trần Đại Nghĩa)', 21.00535, 105.84175, 1200, 2.0, '3.000đ / lượt (ngày) · 5.000đ (tối)', '06:00 – 22:00', 'Xe máy, xe đạp, xe máy điện'),
  ('b', 'Nhà xe D3 – D5', 21.00485, 105.84615, 800, 2.0, '3.000đ / lượt', '06:00 – 21:30', 'Xe máy, xe đạp'),
  ('a', 'Nhà xe Parabol (Giải Phóng)', 21.00415, 105.84135, 1600, 2.0, '3.000đ / lượt', '06:00 – 21:30', 'Xe máy, xe đạp'),
  ('e', 'Nhà xe Nhà thi đấu (Lê Thanh Nghị)', 21.00275, 105.84565, 1000, 2.0, '3.000đ / lượt', '06:00 – 22:00', 'Xe máy, xe đạp'),
  ('d', 'Nhà xe C9', 21.00455, 105.84265, 600, 2.0, '3.000đ / lượt', '06:00 – 21:00', 'Xe máy')
on conflict (id) do nothing;

insert into public.parking_gates (id, parking_id, name, min_headway_sec) values
  ('c-main', 'c', 'Cổng chính', 5.2),
  ('c-sub', 'c', 'Cổng phụ', 5.6),
  ('b-main', 'b', 'Cổng chính', 5.4),
  ('b-sub', 'b', 'Cổng phụ', 5.8),
  ('a-main', 'a', 'Cổng Giải Phóng', 5.5),
  ('e-main', 'e', 'Cổng Lê Thanh Nghị', 5.3),
  ('d-main', 'd', 'Cổng chính', 5.6)
on conflict (id) do nothing;
