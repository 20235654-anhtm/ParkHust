-- Chức năng 1, 2, 4, 5: sinh dữ liệu lịch sử mẫu 4 tuần (28 ngày gần nhất) cho 7 nhà xe thật
-- (c5, b1, b6, b13, d3-d5, d4-6-8, d7-d9) để view public.parking_forecasts có đủ 100% dữ liệu.
-- Chạy SAU các migration, seed.sql và seed-hust-campus.sql trên Supabase SQL Editor.
-- Chỉ ghi bảng tổng hợp + báo cáo mẫu (không sinh hàng trăm nghìn dòng swipe_events thô)
-- để chạy nhanh (< 1 giây) và tiết kiệm dung lượng gói Supabase miễn phí.

begin;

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

-- 31 khung nửa giờ mỗi ngày từ 06:00 đến 21:30. Cuối ngày bãi trống.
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

-- Phân bổ lưu lượng theo số cổng hiện có của từng nhà xe (tổng 9 cổng x 868 khung = 7.812 dòng).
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

-- Tổng hợp trạng thái cấp bãi (7 bãi x 868 khung = 6.076 dòng).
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

-- Báo cáo 1 chạm mẫu ở các khung giờ cao điểm (07:00, 09:30, 13:00, 15:30).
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

-- Xác nhận đủ độ phủ dự đoán: 7 nhà xe x 7 thứ x 31 khung giờ = 1.519 dòng, mỗi dòng đủ 4 ngày mẫu.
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
