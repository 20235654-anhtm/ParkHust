-- ParkHust Supabase PostgreSQL Schema
-- Lưu dữ liệu nền (tòa học, nhà để xe, cổng), sự kiện quẹt thẻ, báo cáo 1 chạm và bảng trạng thái tính theo phút.

create table if not exists public.buildings (
  id text primary key,
  name text not null,
  full_name text not null,
  lat double precision not null,
  lng double precision not null,
  default_saved boolean not null default false
);

create table if not exists public.parking_lots (
  id text primary key,
  name text not null,
  lat double precision not null,
  lng double precision not null,
  area_sqm double precision not null,
  bike_area_sqm double precision not null default 2.0,
  price text not null,
  hours text not null,
  vehicles text not null
);

create table if not exists public.parking_gates (
  id text primary key,
  parking_id text not null references public.parking_lots(id) on delete cascade,
  name text not null,
  min_headway_sec double precision not null default 5.5
);

create table if not exists public.swipe_events (
  id uuid primary key default gen_random_uuid(),
  parking_id text not null references public.parking_lots(id) on delete cascade,
  gate_id text not null references public.parking_gates(id) on delete cascade,
  direction text not null check (direction in ('in', 'out')),
  swiped_at timestamptz not null default now()
);

create index if not exists idx_swipe_events_parking_time
  on public.swipe_events (parking_id, swiped_at desc);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  parking_id text not null references public.parking_lots(id) on delete cascade,
  answer text not null check (answer in ('fast', 'slow')),
  created_at timestamptz not null default now()
);

create index if not exists idx_reports_parking_time
  on public.reports (parking_id, created_at desc);

create table if not exists public.parking_minute_snapshots (
  parking_id text not null references public.parking_lots(id) on delete cascade,
  captured_at timestamptz not null default date_trunc('minute', now()),
  status text not null check (status in ('full', 'jammed', 'busy-soon', 'available')),
  free_spots integer not null,
  total_spots integer not null,
  is_prediction boolean not null default false,
  gate_summary text not null,
  primary key (parking_id, captured_at)
);
