begin;
create table public.workshop_book (
 id integer primary key check(id=1),
 version bigint not null default 0 check(version>=0),
 body jsonb not null check (jsonb_typeof(body)='object' and body ?& array['orders','closed'] and jsonb_typeof(body->'orders')='array' and jsonb_typeof(body->'closed')='array')
);
create table public.workshop_history (
 version bigint primary key, body jsonb not null,
 archived_at timestamptz not null default now()
);
alter table public.workshop_book enable row level security;
alter table public.workshop_history enable row level security;
revoke all on public.workshop_book, public.workshop_history from public, anon, authenticated, service_role;
grant select, update(version,body) on public.workshop_book to service_role;
create function public.archive_workshop() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 if new.version <> old.version + 1 then raise exception 'Version incorrecta'; end if;
 insert into public.workshop_history(version,body) values(old.version,old.body);
 return new;
end;
$$;
revoke all on function public.archive_workshop() from public, anon, authenticated, service_role;
create trigger archive_workshop before update on public.workshop_book for each row execute function public.archive_workshop();
insert into public.workshop_book(id,body) values(1,'{"orders":[],"closed":[]}');
commit;
