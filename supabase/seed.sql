-- Chức năng 1–7: danh mục demo từ src/lib/mock-data.ts. Không ghi đè dữ liệu đã sửa.
insert into public.parking_lots (id,name,capacity,fee,open_time,close_time,is_demo)
select id,'Nhà xe '||upper(id),capacity,3000,time '06:00',time '21:30',true
from (values ('a',800),('b',400),('c',600),('d',300)) as lots(id,capacity)
on conflict do nothing;

insert into public.parking_gates(id,parking_id,name) values
 ('a-main','a','Cổng chính'),('b-main','b','Cổng chính'),('b-side','b','Cổng phụ'),
 ('c-main','c','Cổng chính'),('d-main','d','Cổng chính')
on conflict do nothing;

insert into public.buildings(id,name) values ('d8','D8'),('c7','C7'),('d3','D3')
on conflict do nothing;
