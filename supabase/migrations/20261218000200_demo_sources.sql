-- Chức năng 1, 2, 4, 5: phân biệt mẫu với dữ liệu vận hành.
alter table public.reports add column is_demo boolean not null default false;
alter table public.gate_status_history add column is_demo boolean not null default false;
