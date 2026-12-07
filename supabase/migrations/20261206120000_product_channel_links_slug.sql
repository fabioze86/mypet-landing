-- URL amigável do produto por canal: /produtos/areia-bionature-wisecat-fina-2kg.
-- O slug nasce do title do canal (ou do nome do cadastro) e não muda depois,
-- para a URL indexada não quebrar quando o título for reescrito.
-- O endereço antigo /produtos/<uuid> continua respondendo com 308 para o slug.

alter table public.product_channel_links
  add column if not exists slug text;

create unique index if not exists product_channel_links_channel_slug_key
  on public.product_channel_links (channel, slug)
  where slug is not null;

-- Texto -> slug: sem acento, minúsculo, só [a-z0-9-], no máximo 80 caracteres.
create or replace function public.slugify_produto(p_texto text)
returns text
language sql
immutable
set search_path = public, extensions
as $$
  select left(
    trim(both '-' from regexp_replace(lower(extensions.unaccent(coalesce(p_texto, ''))), '[^a-z0-9]+', '-', 'g')),
    80
  );
$$;

-- Slug livre no canal: base, base-2, base-3...
create or replace function public.slug_produto_disponivel(p_channel text, p_product_id uuid, p_base text)
returns text
language plpgsql
set search_path = public
as $$
declare
  v_base text := nullif(trim(both '-' from p_base), '');
  v_slug text;
  n int := 1;
begin
  if v_base is null then
    return null;
  end if;
  v_slug := v_base;
  while exists (
    select 1 from public.product_channel_links
    where channel = p_channel::public.channel_kind and slug = v_slug and product_id <> p_product_id
  ) loop
    n := n + 1;
    v_slug := v_base || '-' || n;
  end loop;
  return v_slug;
end;
$$;

-- Preenche o slug na criação (e na primeira vez que um title aparece, se ainda não houver slug).
create or replace function public.product_channel_links_set_slug()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_nome text;
begin
  if new.slug is not null then
    return new;
  end if;
  select name into v_nome from public.products where id = new.product_id;
  new.slug := public.slug_produto_disponivel(
    new.channel::text,
    new.product_id,
    public.slugify_produto(coalesce(nullif(trim(new.title), ''), v_nome))
  );
  return new;
end;
$$;

drop trigger if exists product_channel_links_set_slug on public.product_channel_links;
create trigger product_channel_links_set_slug
  before insert or update of title, slug on public.product_channel_links
  for each row execute function public.product_channel_links_set_slug();

-- Preenche os existentes, um por um (cada update enxerga os anteriores, sem colisão).
-- Efeito colateral: updated_at dos vínculos muda (trigger set_updated_at); a sincronização
-- com o MKX usa sync_status/content_hash, não updated_at.
-- Ordem estável: produtos ativos primeiro, depois por id.
do $$
declare
  r record;
begin
  for r in
    select l.id
    from public.product_channel_links l
    join public.products p on p.id = l.product_id
    where l.slug is null
    order by (p.status = 'active') desc, l.channel, l.product_id
  loop
    -- slug = null de novo só para disparar o trigger, que calcula o valor.
    update public.product_channel_links set slug = null where id = r.id;
  end loop;
end;
$$;
