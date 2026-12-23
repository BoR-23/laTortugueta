create table public.workshop_book (
 id integer primary key check(id=1),
 version bigint not null default 0,
 body jsonb not null
);
alter table public.workshop_book enable row level security;
revoke all on public.workshop_book from anon, authenticated, public;
grant select, update on public.workshop_book to service_role;
insert into public.workshop_book(id,body) values (1,'{"orders":[],"closed":[]}');
