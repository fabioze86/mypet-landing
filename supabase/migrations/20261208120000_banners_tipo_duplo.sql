-- Banner duplo da home da Distribuidora Pet Shop (dois banners lado a lado em carrossel).
alter table public.banners drop constraint if exists banners_type_check;
alter table public.banners
  add constraint banners_type_check
  check (type = any (array['principal'::text, 'mini'::text, 'categoria'::text, 'duplo'::text]));
