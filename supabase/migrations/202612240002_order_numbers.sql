-- A CSV import inserts all pairs in one statement. Multiple rows with the same
-- number are legal inside one batch, never across two separate imports.
begin;
create function public.taller_number(value text) returns text language sql immutable strict
set search_path = '' as $$
 select coalesce(nullif(ltrim(substring(value from '[0-9]+'),'0'),''),upper(btrim(value)))
$$;

create function public.check_taller_numbers() returns trigger language plpgsql
security definer set search_path = '' as $$
begin
 -- Serialize the check across both writers. The following SELECT runs with
 -- a fresh snapshot at the READ COMMITTED isolation used by PostgREST.
 perform pg_catalog.pg_advisory_xact_lock(483022,1);
 if tg_table_name = 'workshop_book' then
   if exists (
     with refs as (
       select public.taller_number(o->>'reference') as n
       from jsonb_array_elements(new.body->'orders') o
       where nullif(o->>'reference','') is not null and o#>>'{pairs,0,stage}' is null
     )
     select 1 from refs group by n having count(*)>1
     union all
     select 1 from public.sales s join refs r on r.n=public.taller_number(s.order_id::text)
   ) then raise exception 'Número ya utilizado en Ventas o Agenda' using errcode='23505'; end if;
 elsif tg_op = 'INSERT' then
   if exists (
     with batch as (
       select public.taller_number(order_id::text) as n,count(*) as qty
       from incoming where nullif(btrim(order_id::text),'') is not null group by 1
     )
     select 1 from public.workshop_book b cross join lateral jsonb_array_elements(b.body->'orders') o
     join batch on batch.n=public.taller_number(o->>'reference')
     union all
     select 1 from public.sales s join batch on batch.n=public.taller_number(s.order_id::text)
     group by batch.n,batch.qty having count(*)>batch.qty
   ) then raise exception 'Pedido ya registrado. No se ha importado la tanda' using errcode='23505'; end if;
 elsif public.taller_number(new.order_id::text) is distinct from public.taller_number(old.order_id::text) then
   if exists (
     select 1 from public.workshop_book b cross join lateral jsonb_array_elements(b.body->'orders') o
     where public.taller_number(o->>'reference')=public.taller_number(new.order_id::text)
   ) then raise exception 'Pedido reservado en Agenda' using errcode='23505'; end if;
 end if;
 return null;
end;
$$;
revoke all on function public.check_taller_numbers() from public,anon,authenticated,service_role;
revoke all on function public.taller_number(text) from public,anon,authenticated,service_role;
create trigger check_workshop_numbers after update of body on public.workshop_book
 for each row execute function public.check_taller_numbers();
create trigger check_sales_batch after insert on public.sales referencing new table as incoming
 for each statement execute function public.check_taller_numbers();
create trigger check_sales_number after update of order_id on public.sales
 for each row execute function public.check_taller_numbers();
commit;
