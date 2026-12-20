-- Chức năng 1–7: dữ liệu dùng chung ParkHust. Chạy trong một transaction.
create table public.parking_lots (
 id text primary key,
 name text not null,
 capacity integer not null check (capacity > 0),
 area_m2 numeric check (area_m2 > 0),
 vehicle_area_m2 numeric check (vehicle_area_m2 > 0),
 fee integer check (fee >= 0),
 open_time time, close_time time,
 latitude float8 check (latitude between -90 and 90),
 longitude float8 check (longitude between -180 and 180),
 is_demo boolean not null default false,
 check ((latitude is null) = (longitude is null))
);

create table public.parking_gates (
 id text primary key,
 parking_id text not null references public.parking_lots,
 name text not null,
 gate_type text not null default 'both' check (gate_type in ('in','out','both')),
 latitude float8 check (latitude between -90 and 90),
 longitude float8 check (longitude between -180 and 180),
 check ((latitude is null) = (longitude is null)),
 unique (parking_id,name)
);

create table public.buildings (
 id text primary key,
 name text not null,
 latitude float8 check (latitude between -90 and 90),
 longitude float8 check (longitude between -180 and 180),
 check ((latitude is null) = (longitude is null))
);

create table public.swipe_events (
 id uuid primary key default gen_random_uuid(),
 gate_id text not null references public.parking_gates,
 direction text not null check (direction in ('in','out')),
 occurred_at timestamptz not null default now(),
 source text not null check (source in ('simulator','device'))
);
create index swipe_gate_time on public.swipe_events(gate_id, occurred_at desc);

create table public.reports (
 session_id uuid primary key,
 parking_id text not null references public.parking_lots,
 feedback text not null check (feedback in ('quick','wait')),
 reported_at timestamptz not null default now()
);
create index report_lot_time on public.reports(parking_id, reported_at desc);

create type public.gate_state as enum ('available','busy-soon','jammed');

create table public.gate_status_history (
 gate_id text not null references public.parking_gates,
 recorded_at timestamptz not null,
 vehicles_per_minute numeric not null check (vehicles_per_minute >= 0),
 gate_status public.gate_state not null,
 primary key (gate_id,recorded_at)
);

create table public.parking_status_history (
 parking_id text not null references public.parking_lots,
 recorded_at timestamptz not null,
 last_observed_at timestamptz not null check (last_observed_at <= recorded_at),
 capacity int not null check (capacity > 0),
 occupied_spaces int not null check (occupied_spaces between 0 and capacity),
 available_spaces int generated always as (capacity - occupied_spaces) stored,
 gate_status public.gate_state not null,
 vehicles_per_minute numeric not null check (vehicles_per_minute >= 0),
 source text not null check (source in ('simulator','device')),
 primary key (parking_id,recorded_at)
);

create table public.map_nodes (
 id text primary key,
 latitude float8 not null check (latitude between -90 and 90),
 longitude float8 not null check (longitude between -180 and 180),
 gate_id text references public.parking_gates,
 building_id text references public.buildings,
 check (num_nonnulls(gate_id,building_id) <= 1)
);
create index nodes_gate on public.map_nodes(gate_id);
create index nodes_building on public.map_nodes(building_id);

create table public.map_edges (
 from_node_id text references public.map_nodes,
 to_node_id text references public.map_nodes,
 distance_m int not null check (distance_m > 0),
 allow_walk boolean not null,
 allow_motorbike boolean not null,
 is_bidirectional boolean not null,
 geometry jsonb,
 primary key (from_node_id,to_node_id),
 check (from_node_id <> to_node_id and (allow_walk or allow_motorbike))
);
create index edges_destination on public.map_edges(to_node_id);

create table public.walking_routes (
 parking_id text references public.parking_lots,
 building_id text references public.buildings,
 distance_m int not null check (distance_m > 0),
 duration_seconds int not null check (duration_seconds > 0),
 route_geometry jsonb,
 updated_at timestamptz not null default now(),
 primary key (parking_id,building_id)
);
create index routes_destination on public.walking_routes(building_id);

-- Dự đoán từ 4 tuần trước, mỗi ngày có trọng số như nhau.
create view public.parking_forecasts with (security_invoker=true) as
with samples as (
 select parking_id, recorded_at at time zone 'Asia/Ho_Chi_Minh' as t,
        occupied_spaces::numeric / capacity as ratio, gate_status, source
 from public.parking_status_history
 where recorded_at >= (((now() at time zone 'Asia/Ho_Chi_Minh')::date - 28)::timestamp at time zone 'Asia/Ho_Chi_Minh')
 and recorded_at < (date_trunc('day',now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh')
 and last_observed_at > recorded_at - interval '15 minutes'
), daily as (
 select parking_id, t::date as day,
        date_bin('30 minutes',t,timestamp '2000-01-01')::time as time_slot,
        avg(ratio) as occupancy,
        mode() within group (order by gate_status desc) as gate_status,
        bool_or(source='simulator') as simulated
 from samples group by 1,2,3
)
select parking_id, extract(isodow from day)::int as day_of_week,time_slot,
       avg(occupancy) as avg_occupancy_rate,
       round(p.capacity*(1-avg(occupancy)))::int as predicted_available,
       mode() within group (order by gate_status desc) as predicted_gate_status,
       count(*) as sample_days, bool_or(simulated) as simulated
from daily join public.parking_lots p on p.id=parking_id
group by parking_id,day_of_week,time_slot,p.capacity;

create view public.current_parking_status with (security_invoker=true) as
with resolved as (
 select p.id as parking_id,p.capacity,p.is_demo,h.last_observed_at,
        case when fresh then h.available_spaces else f.predicted_available end as available_spaces,
        case when fresh then h.gate_status else f.predicted_gate_status end as gate_status,
        case when fresh then h.vehicles_per_minute end as vehicles_per_minute,
        case when fresh then h.source when f.sample_days>0 then 'forecast' else 'unknown' end as source,
        case when fresh then h.source='simulator' else f.simulated end as simulated,
        r.reported_at as last_report_at,
        case when r.reported_at > now()-interval '15 minutes' then r.feedback end as recent_feedback
 from public.parking_lots p
 left join lateral (
   select s.*, last_observed_at > now()-interval '15 minutes' and s.capacity=p.capacity as fresh
   from public.parking_status_history s where parking_id=p.id and recorded_at<=now()
   order by recorded_at desc limit 1
 ) h on true
 left join lateral (
   select reported_at,feedback from public.reports where parking_id=p.id and reported_at<=now()
   order by reported_at desc limit 1
 ) r on true
 left join public.parking_forecasts f on f.parking_id=p.id
   and f.day_of_week=extract(isodow from now() at time zone 'Asia/Ho_Chi_Minh')
   and f.time_slot=date_bin('30 minutes',now() at time zone 'Asia/Ho_Chi_Minh',timestamp '2000-01-01')::time
)
select *, source='forecast' as is_prediction,
       case when available_spaces=0 then 'full' else gate_status::text end as status
from resolved;

-- Backend chỉ đọc qua service_role. Không mở ghi trực tiếp từ trình duyệt.
do $$
declare t text;
begin
 foreach t in array array['parking_lots','parking_gates','buildings','swipe_events','reports',
    'gate_status_history','parking_status_history','map_nodes','map_edges','walking_routes',
    'parking_forecasts','current_parking_status'] loop
   if t not in ('parking_forecasts','current_parking_status') then
     execute format('alter table public.%I enable row level security',t);
   end if;
   execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
   execute format('grant select on public.%I to service_role',t);
 end loop;
end $$;
grant insert on public.reports,public.swipe_events,public.parking_status_history,public.gate_status_history to service_role;
