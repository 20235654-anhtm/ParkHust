-- Chạy SAU các migration (20261218000100_parkhust.sql, 20261218000200_demo_sources.sql)
-- và seed.sql để đồng bộ 7 nhà xe thật + 9 cổng + 26 tòa học theo src/lib/contracts/campus.ts
-- (Nguồn tọa độ & diện tích: © OpenStreetMap contributors, 20/12/2026; cần xác nhận thực địa).

insert into public.parking_lots (
  id, name, capacity, area_m2, vehicle_area_m2, fee, open_time, close_time, latitude, longitude, is_demo
) values
  ('c5',     'Nhà xe C5',       464,  1161, 2.5, 3000, time '06:00', time '21:30', 21.00558, 105.84421, false),
  ('b1',     'Nhà xe B1',       540,  1350, 2.5, 3000, time '06:00', time '21:30', 21.00479, 105.84608, false),
  ('b6',     'Nhà xe B6',       616,  1542, 2.5, 3000, time '06:00', time '21:30', 21.00661, 105.84646, false),
  ('b13',    'Nhà xe B13',      259,   649, 2.5, 3000, time '06:00', time '21:30', 21.00642, 105.84761, false),
  ('d3-d5',  'Nhà xe D3 – D5', 1718,  4297, 2.5, 3000, time '06:00', time '21:30', 21.00440, 105.84502, false),
  ('d4-6-8', 'Nhà xe D4-6-8',   488,  1222, 2.5, 3000, time '06:00', time '21:30', 21.00454, 105.84256, false),
  ('d7-d9',  'Nhà xe D7 – D9', 1153,  2883, 2.5, 3000, time '06:00', time '21:30', 21.00405, 105.84412, false)
on conflict (id) do update set
  name = excluded.name,
  capacity = excluded.capacity,
  area_m2 = excluded.area_m2,
  vehicle_area_m2 = excluded.vehicle_area_m2,
  fee = excluded.fee,
  open_time = excluded.open_time,
  close_time = excluded.close_time,
  latitude = excluded.latitude,
  longitude = excluded.longitude,
  is_demo = excluded.is_demo;

insert into public.parking_gates (id, parking_id, name, gate_type) values
  ('c5-main',     'c5',     'Cổng chính', 'both'),
  ('b1-main',     'b1',     'Cổng chính', 'both'),
  ('b1-sub',      'b1',     'Cổng phụ',   'both'),
  ('b6-main',     'b6',     'Cổng chính', 'both'),
  ('b13-main',    'b13',    'Cổng chính', 'both'),
  ('d3-d5-main',  'd3-d5',  'Cổng chính', 'both'),
  ('d3-d5-sub',   'd3-d5',  'Cổng phụ',   'both'),
  ('d4-6-8-main', 'd4-6-8', 'Cổng chính', 'both'),
  ('d7-d9-main',  'd7-d9',  'Cổng chính', 'both')
on conflict (id) do update set
  parking_id = excluded.parking_id,
  name = excluded.name,
  gate_type = excluded.gate_type;

insert into public.buildings (id, name, latitude, longitude) values
  ('b1',   'B1',   21.00451, 105.84661),
  ('c1',   'C1',   21.00703, 105.84317),
  ('c2',   'C2',   21.00640, 105.84232),
  ('c3',   'C3',   21.00657, 105.84399),
  ('c3b',  'C3b',  21.00663, 105.84484),
  ('c4',   'C4',   21.00618, 105.84405),
  ('c4b',  'C4b',  21.00637, 105.84430),
  ('c5',   'C5',   21.00577, 105.84403),
  ('c6',   'C6',   21.00619, 105.84502),
  ('c7',   'C7',   21.00559, 105.84507),
  ('c9',   'C9',   21.00583, 105.84217),
  ('c10',  'C10',  21.00545, 105.84405),
  ('c10b', 'C10b', 21.00539, 105.84449),
  ('c15',  'C15',  21.00604, 105.84541),
  ('d2a',  'D2A',  21.00485, 105.84255),
  ('d2b',  'D2B',  21.00478, 105.84289),
  ('d3',   'D3',   21.00476, 105.84500),
  ('d3-5', 'D3-5', 21.00453, 105.84528),
  ('d4',   'D4',   21.00423, 105.84211),
  ('d5',   'D5',   21.00435, 105.84494),
  ('d6',   'D6',   21.00432, 105.84271),
  ('d7',   'D7',   21.00408, 105.84490),
  ('d8',   'D8',   21.00395, 105.84267),
  ('d9',   'D9',   21.00381, 105.84416),
  ('tc',   'TC',   21.00276, 105.84645),
  ('tqb',  'TQB',  21.00442, 105.84413)
on conflict (id) do update set
  name = excluded.name,
  latitude = excluded.latitude,
  longitude = excluded.longitude;
