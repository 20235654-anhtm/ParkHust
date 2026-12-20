begin;

-- 1. demo_sources
-- Chá»©c nÄƒng 1, 2, 4, 5: phÃ¢n biá»‡t máº«u vá»›i dá»¯ liá»‡u váº­n hÃ nh.
alter table public.reports add column if not exists is_demo boolean not null default false;
alter table public.gate_status_history add column if not exists is_demo boolean not null default false;


-- 2. seed
-- Chá»©c nÄƒng 1â€“7: danh má»¥c demo tá»« src/lib/mock-data.ts. KhÃ´ng ghi Ä‘Ã¨ dá»¯ liá»‡u Ä‘Ã£ sá»­a.
insert into public.parking_lots (id,name,capacity,fee,open_time,close_time,is_demo)
select id,'NhÃ  xe '||upper(id),capacity,3000,time '06:00',time '21:30',true
from (values ('a',800),('b',400),('c',600),('d',300)) as lots(id,capacity)
on conflict do nothing;

insert into public.parking_gates(id,parking_id,name) values
 ('a-main','a','Cá»•ng chÃ­nh'),('b-main','b','Cá»•ng chÃ­nh'),('b-side','b','Cá»•ng phá»¥'),
 ('c-main','c','Cá»•ng chÃ­nh'),('d-main','d','Cá»•ng chÃ­nh')
on conflict do nothing;

insert into public.buildings(id,name) values ('d8','D8'),('c7','C7'),('d3','D3')
on conflict do nothing;


-- 3. seed-hust-campus (7 bai that + 9 cong + 26 toa)
-- Cháº¡y SAU cÃ¡c migration (20261218000100_parkhust.sql, 20261218000200_demo_sources.sql)
-- vÃ  seed.sql Ä‘á»ƒ Ä‘á»“ng bá»™ 7 nhÃ  xe tháº­t + 9 cá»•ng + 26 tÃ²a há»c theo src/lib/contracts/campus.ts
-- (Nguá»“n tá»a Ä‘á»™ & diá»‡n tÃ­ch: Â© OpenStreetMap contributors, 20/12/2026; cáº§n xÃ¡c nháº­n thá»±c Ä‘á»‹a).

insert into public.parking_lots (
  id, name, capacity, area_m2, vehicle_area_m2, fee, open_time, close_time, latitude, longitude, is_demo
) values
  ('c5',     'NhÃ  xe C5',       464,  1161, 2.5, 3000, time '06:00', time '21:30', 21.00558, 105.84421, false),
  ('b1',     'NhÃ  xe B1',       540,  1350, 2.5, 3000, time '06:00', time '21:30', 21.00479, 105.84608, false),
  ('b6',     'NhÃ  xe B6',       616,  1542, 2.5, 3000, time '06:00', time '21:30', 21.00661, 105.84646, false),
  ('b13',    'NhÃ  xe B13',      259,   649, 2.5, 3000, time '06:00', time '21:30', 21.00642, 105.84761, false),
  ('d3-d5',  'NhÃ  xe D3 â€“ D5', 1718,  4297, 2.5, 3000, time '06:00', time '21:30', 21.00440, 105.84502, false),
  ('d4-6-8', 'NhÃ  xe D4-6-8',   488,  1222, 2.5, 3000, time '06:00', time '21:30', 21.00454, 105.84256, false),
  ('d7-d9',  'NhÃ  xe D7 â€“ D9', 1153,  2883, 2.5, 3000, time '06:00', time '21:30', 21.00405, 105.84412, false)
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
  ('c5-main',     'c5',     'Cá»•ng chÃ­nh', 'both'),
  ('b1-main',     'b1',     'Cá»•ng chÃ­nh', 'both'),
  ('b1-sub',      'b1',     'Cá»•ng phá»¥',   'both'),
  ('b6-main',     'b6',     'Cá»•ng chÃ­nh', 'both'),
  ('b13-main',    'b13',    'Cá»•ng chÃ­nh', 'both'),
  ('d3-d5-main',  'd3-d5',  'Cá»•ng chÃ­nh', 'both'),
  ('d3-d5-sub',   'd3-d5',  'Cá»•ng phá»¥',   'both'),
  ('d4-6-8-main', 'd4-6-8', 'Cá»•ng chÃ­nh', 'both'),
  ('d7-d9-main',  'd7-d9',  'Cá»•ng chÃ­nh', 'both')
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


-- 4. demo-history-hust (lich su 28 ngay -> 1.519 dong du doan)
-- Chá»©c nÄƒng 1, 2, 4, 5: sinh dá»¯ liá»‡u lá»‹ch sá»­ máº«u 4 tuáº§n (28 ngÃ y gáº§n nháº¥t) cho 7 nhÃ  xe tháº­t
-- (c5, b1, b6, b13, d3-d5, d4-6-8, d7-d9) Ä‘á»ƒ view public.parking_forecasts cÃ³ Ä‘á»§ 100% dá»¯ liá»‡u.
-- Cháº¡y SAU cÃ¡c migration, seed.sql vÃ  seed-hust-campus.sql trÃªn Supabase SQL Editor.
-- Chá»‰ ghi báº£ng tá»•ng há»£p + bÃ¡o cÃ¡o máº«u (khÃ´ng sinh hÃ ng trÄƒm nghÃ¬n dÃ²ng swipe_events thÃ´)
-- Ä‘á»ƒ cháº¡y nhanh (< 1 giÃ¢y) vÃ  tiáº¿t kiá»‡m dung lÆ°á»£ng gÃ³i Supabase miá»…n phÃ­.


set local time zone 'Asia/Ho_Chi_Minh';
set local statement_timeout = '90s';

do $$
begin
  if (
    select count(*)
    from public.parking_lots
    where id in ('c5', 'b1', 'b6', 'b13', 'd3-d5', 'd4-6-8', 'd7-d9')
  ) <> 7 then
    raise exception 'Run supabase/seed-hust-campus.sql first';
  end if;

  if exists (
    select 1
    from public.parking_status_history
    where parking_id in ('c5', 'b1', 'b6', 'b13', 'd3-d5', 'd4-6-8', 'd7-d9')
  ) then
    raise exception 'History already exists for HUST campus lots';
  end if;
end $$;

-- 31 khung ná»­a giá» má»—i ngÃ y tá»« 06:00 Ä‘áº¿n 21:30. Cuá»‘i ngÃ y bÃ£i trá»‘ng.
create temporary table hust_demo_slots on commit drop as
with profile as (
  select
    p.id as lot,
    p.capacity,
    current_date - d as day,
    k,
    (array[
      0.14, 0.68, 0.83, 0.84, 0.85, 0.89, 0.96, 0.94, 0.89, 0.67, 0.32,
      0.24, 0.47, 0.79, 0.88, 0.87, 0.83, 0.80, 0.86, 0.81, 0.69, 0.42,
      0.20, 0.16, 0.22, 0.21, 0.17, 0.13, 0.08, 0.04, 0.00
    ])[k]
    * case extract(isodow from current_date - d)
        when 7 then 0.23
        when 6 then 0.54
        else 1.00
      end
    * case p.id
        when 'b13'    then 1.12
        when 'd4-6-8' then 0.95
        when 'b1'     then 0.91
        when 'd3-d5'  then 0.84
        when 'c5'     then 0.68
        when 'd7-d9'  then 0.62
        else 0.55 -- 'b6'
      end
    * (1 + ((d * 3 + length(p.id) + ascii(p.id)) % 9 - 4) * 0.012) as ratio
  from public.parking_lots p
  cross join generate_series(1, 28) d
  cross join generate_series(1, 31) k
  where p.id in ('c5', 'b1', 'b6', 'b13', 'd3-d5', 'd4-6-8', 'd7-d9')
), levels as (
  select
    lot,
    capacity,
    day,
    k,
    greatest(0::numeric, least(1::numeric, ratio::numeric)) as clamped_ratio,
    least(capacity, greatest(0, round(capacity * ratio)::int)) as occupied,
    (day + time '06:00' + k * interval '30 minutes' - interval '1 second')::timestamptz as stamp
  from profile
)
select
  lot,
  capacity,
  day,
  k,
  clamped_ratio,
  occupied,
  stamp,
  abs(occupied - lag(occupied, 1, 0) over (partition by lot, day order by k)) as delta
from levels;

-- PhÃ¢n bá»• lÆ°u lÆ°á»£ng theo sá»‘ cá»•ng hiá»‡n cÃ³ cá»§a tá»«ng nhÃ  xe (tá»•ng 9 cá»•ng x 868 khung = 7.812 dÃ²ng).
insert into public.gate_status_history (
  gate_id, recorded_at, vehicles_per_minute, gate_status, is_demo
)
with gate_counts as (
  select
    g.id as gate_id,
    g.parking_id,
    count(*) over (partition by g.parking_id) as gate_count
  from public.parking_gates g
  where g.parking_id in ('c5', 'b1', 'b6', 'b13', 'd3-d5', 'd4-6-8', 'd7-d9')
), metrics as (
  select
    gc.gate_id,
    s.lot,
    s.stamp,
    s.clamped_ratio,
    round((s.delta::numeric / gc.gate_count) / 30.0, 2) as vpm
  from hust_demo_slots s
  join gate_counts gc on gc.parking_id = s.lot
)
select
  gate_id,
  stamp,
  vpm,
  (
    case
      when (lot = 'd3-d5' and clamped_ratio >= 0.65) or vpm >= 9.0 then 'jammed'
      when clamped_ratio >= 0.78 or vpm >= 4.5 then 'busy-soon'
      else 'available'
    end
  )::public.gate_state,
  true
from metrics;

-- Tá»•ng há»£p tráº¡ng thÃ¡i cáº¥p bÃ£i (7 bÃ£i x 868 khung = 6.076 dÃ²ng).
insert into public.parking_status_history (
  parking_id, recorded_at, last_observed_at, capacity, occupied_spaces,
  gate_status, vehicles_per_minute, source
)
select
  s.lot,
  s.stamp,
  s.stamp,
  s.capacity,
  s.occupied,
  max(h.gate_status),
  sum(h.vehicles_per_minute),
  'simulator'
from hust_demo_slots s
join public.parking_gates g on g.parking_id = s.lot
join public.gate_status_history h on h.gate_id = g.id and h.recorded_at = s.stamp
group by s.lot, s.stamp, s.capacity, s.occupied;

-- BÃ¡o cÃ¡o 1 cháº¡m máº«u á»Ÿ cÃ¡c khung giá» cao Ä‘iá»ƒm (07:00, 09:30, 13:00, 15:30).
insert into public.reports (session_id, parking_id, feedback, reported_at, is_demo)
select
  gen_random_uuid(),
  s.lot,
  case when h.gate_status = 'available' then 'quick' else 'wait' end,
  s.stamp,
  true
from hust_demo_slots s
join public.parking_status_history h
  on h.parking_id = s.lot and h.recorded_at = s.stamp
where s.k in (2, 7, 14, 19);

-- XÃ¡c nháº­n Ä‘á»§ Ä‘á»™ phá»§ dá»± Ä‘oÃ¡n: 7 nhÃ  xe x 7 thá»© x 31 khung giá» = 1.519 dÃ²ng, má»—i dÃ²ng Ä‘á»§ 4 ngÃ y máº«u.
do $$
begin
  if (
    select count(*)
    from public.parking_forecasts
    where parking_id in ('c5', 'b1', 'b6', 'b13', 'd3-d5', 'd4-6-8', 'd7-d9')
      and sample_days = 4
      and simulated
      and predicted_available >= 0
  ) <> 1519 then
    raise exception 'Forecast coverage mismatch for HUST campus lots';
  end if;
end $$;



commit;
