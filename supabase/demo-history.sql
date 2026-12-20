-- Chức năng 1, 2, 4, 5: chạy trong một transaction sau seed trên DB demo trống.
set local time zone 'Asia/Ho_Chi_Minh';
set local statement_timeout = '90s';
do $$
begin
  if (select count(*) from public.parking_lots where is_demo and id in ('a','b','c','d')) <> 4
     or exists (select from public.parking_status_history where parking_id in ('a','b','c','d'))
     or exists (select from public.reports where parking_id in ('a','b','c','d'))
     or exists (select from public.swipe_events join public.parking_gates on gate_id=parking_gates.id
                where parking_id in ('a','b','c','d'))
     or exists (select from public.gate_status_history join public.parking_gates on gate_id=parking_gates.id
                where parking_id in ('a','b','c','d'))
  then raise exception 'Expected four untouched demo lots'; end if;
end $$;

-- 31 khung nửa giờ từ 06:00 đến 21:30. Cuối mỗi ngày bãi trống.
create temporary table demo_slots on commit drop as
with profile as (
  select p.id as lot,p.capacity,current_date-d as day,k,
    (array[.14,.68,.83,.84,.85,.89,.96,.94,.89,.67,.32,.24,.47,.79,.88,
            .87,.83,.80,.86,.81,.69,.42,.20,.16,.22,.21,.17,.13,.08,.04,0])[k]
    * case extract(isodow from current_date-d) when 7 then .23 when 6 then .54 else 1 end
    * case p.id when 'a' then 1.02 when 'b' then .91 when 'c' then .70 else 1.13 end
    * (1 + ((d*3+ascii(p.id))%9-4)*.012) as ratio
  from public.parking_lots p cross join generate_series(1,28) d
  cross join generate_series(1,31) k where p.id in ('a','b','c','d')
), levels as (
  select *,least(capacity,round(capacity*ratio)::int) as occupied,
    (day+time '06:00'+k*interval '30 minutes'-interval '1 second')::timestamptz as stamp
  from profile
)
select *,occupied-lag(occupied,1,0) over(partition by lot,day order by k) as delta
from levels;

-- Phân bổ lượt quẹt theo thay đổi số xe, riêng bãi B dùng cả hai cổng.
insert into public.swipe_events(gate_id,direction,occurred_at,source)
select lot || case when lot='b' and n%3=0 then '-side' else '-main' end,
       case when delta>0 then 'in' else 'out' end,
       stamp-(abs(delta)-n)*(interval '1799 seconds'/abs(delta)), 'simulator'
from demo_slots cross join lateral generate_series(1,abs(delta)) n;

-- Lưu lượng trung bình trong khung. Ngưỡng mẫu theo khoảng cách quẹt đều.
insert into public.gate_status_history(gate_id,recorded_at,vehicles_per_minute,gate_status,is_demo)
select g.id,s.stamp,round(count(e.id)/30.0,2),
       (case when count(e.id)>=300 then 'jammed' when count(e.id)>=150 then 'busy-soon'
             else 'available' end)::public.gate_state,true
from demo_slots s join public.parking_gates g on g.parking_id=s.lot
left join public.swipe_events e on e.gate_id=g.id
 and e.occurred_at>s.stamp-interval '30 minutes' and e.occurred_at<=s.stamp
group by g.id,s.stamp;

insert into public.parking_status_history
  (parking_id,recorded_at,last_observed_at,capacity,occupied_spaces,gate_status,vehicles_per_minute,source)
select s.lot,s.stamp,s.stamp,s.capacity,s.occupied,max(h.gate_status),sum(h.vehicles_per_minute),'simulator'
from demo_slots s join public.parking_gates g on g.parking_id=s.lot
join public.gate_status_history h on h.gate_id=g.id and h.recorded_at=s.stamp
group by s.lot,s.stamp,s.capacity,s.occupied;

insert into public.reports(session_id,parking_id,feedback,reported_at,is_demo)
select gen_random_uuid(),lot,case when h.gate_status='available' then 'quick' else 'wait' end,stamp,true
from demo_slots s join public.parking_status_history h on h.parking_id=s.lot and h.recorded_at=s.stamp
where k in (2,7,14,19);

do $$
begin
  if (select count(*) from public.parking_forecasts where parking_id in ('a','b','c','d')
      and sample_days=4 and simulated and predicted_available>=0) <> 868
  then raise exception 'Forecast coverage mismatch'; end if;
  if exists (
    with changes as (
      select parking_id, date_bin('30 minutes',occurred_at,timestamptz '2000-01-01 00:00+07') as start_at,
             sum(case direction when 'in' then 1 else -1 end) as change
      from public.swipe_events e join public.parking_gates g on e.gate_id=g.id
      where parking_id in ('a','b','c','d') group by 1,2
    )
    select from demo_slots s left join changes c on c.parking_id=s.lot and c.start_at=s.stamp-interval '1799 seconds'
    where s.delta<>coalesce(c.change,0)
  ) then raise exception 'Swipe totals mismatch'; end if;
end $$;
