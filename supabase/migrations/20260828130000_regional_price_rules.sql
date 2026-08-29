create table public.regional_price_rules (
  id uuid primary key default gen_random_uuid(),
  channel public.channel not null,
  uf text,
  area text,
  surcharge_pct numeric not null default 0,
  updated_at timestamptz not null default now(),
  unique nulls not distinct (channel, uf, area),
  check ((uf is null and area is null) or (uf is not null and area is not null)),
  check (area is null or area in ('capital', 'interior')),
  check (surcharge_pct >= 0)
);

insert into public.regional_price_rules (channel, uf, area, surcharge_pct)
values ('mypetbrasil', null, null, 0);

alter table public.regional_price_rules enable row level security;

create policy "anon can read regional price rules"
on public.regional_price_rules for select to anon using (true);

create policy "admins manage regional price rules"
on public.regional_price_rules for all to authenticated
using (auth.uid() in (select id from public.admin_users))
with check (auth.uid() in (select id from public.admin_users));
