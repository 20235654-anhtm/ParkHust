-- Chức năng 1–7: chạy sau seed trong transaction rồi rollback.
set local role service_role;
insert into public.parking_status_history
 (parking_id,recorded_at,last_observed_at,capacity,occupied_spaces,gate_status,vehicles_per_minute,source)
values
 ('a',now()-interval '7 days',now()-interval '7 days',800,400,'jammed',12,'simulator'),
 ('a',now()-interval '14 days',now()-interval '14 days',800,600,'available',4,'simulator'),
 ('a',now(),now()-interval '15 minutes',800,120,'available',2,'simulator'),
 ('b',now(),now(),400,400,'available',0,'simulator'),
 ('c',now(),now(),600,480,'busy-soon',7,'simulator');
insert into public.reports values
 ('00000000-0000-4000-8000-000000000001','c','wait',now()),
 (gen_random_uuid(),'c','quick',now()-interval '2 minutes');
do $$
begin
 if not exists(select from public.current_parking_status where parking_id='a' and is_prediction and available_spaces=300 and vehicles_per_minute is null)
 or not exists(select from public.current_parking_status where parking_id='b' and status='full')
 or not exists(select from public.current_parking_status where parking_id='c' and status='busy-soon' and recent_feedback='wait' and available_spaces=120)
 or not exists(select from public.current_parking_status where parking_id='d' and source='unknown' and status is null)
 then raise exception 'Incorrect status'; end if;
 begin
   insert into public.reports values ('00000000-0000-4000-8000-000000000001','c','wait',now());
   raise exception 'Duplicate accepted';
 exception when unique_violation then null;
 end;
 if has_table_privilege('anon','public.reports','insert') or has_table_privilege('authenticated','public.swipe_events','select')
 then raise exception 'Client access'; end if;
end $$;
