-- Compra programada (assinatura) da azpetshop.
-- Fonte da verdade da assinatura: itens, intervalo e próxima data ficam aqui; o Asaas guarda o cartão e cobra.

create table public.retail_subscriptions (
  id uuid primary key default gen_random_uuid(),
  channel text not null check (channel in ('azpetshop')),
  access_token text not null unique,
  status text not null default 'aguardando_pagamento'
    check (status in ('aguardando_pagamento', 'ativa', 'pausada', 'cancelada', 'expirada')),
  customer_name text not null,
  customer_cpf text not null,
  customer_email text not null,
  customer_whatsapp text not null,
  cep text not null,
  logradouro text not null,
  numero text not null,
  complemento text,
  bairro text not null,
  cidade text not null,
  uf text not null,
  service_id integer not null,
  service_name text not null,
  interval_weeks integer not null check (interval_weeks between 1 and 12),
  next_charge_date date not null,
  entregas integer not null default 0,
  falhas_seguidas integer not null default 0,
  -- Último pagamento contado como falha (o mesmo pagamento recusado pode gerar mais de um evento)
  last_failed_payment_id text,
  -- Entrega que a próxima cobrança paga (linhas, desconto e frete). Gravada no checkout (ciclo 1) e pela rotina diária.
  pending_delivery jsonb,
  asaas_checkout_id text unique,
  asaas_subscription_id text unique,
  -- Checkout aberto para trocar o cartão (ou retomar uma assinatura pausada).
  replacement_checkout_id text unique,
  -- Quando o checkout de troca foi aberto: passadas 2 h ele é considerado vencido e outro pode ser aberto.
  replacement_started_at timestamptz,
  -- Entrega que o checkout de troca cobra. Separada de pending_delivery (da rotina diária), para uma troca
  -- abandonada não prender a rotina nem ser sobrescrita por ela.
  replacement_delivery jsonb,
  -- O ajuste da próxima data no Asaas falhou depois de um pagamento: a rotina diária reenvia e limpa.
  asaas_sync_pending boolean not null default false,
  -- Último envio do link de acesso por e-mail (limite de 1 a cada 15 min).
  link_sent_at timestamptz,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index retail_subscriptions_cobranca_idx on public.retail_subscriptions (status, next_charge_date);
-- O e-mail já é gravado em minúsculas (parseCheckoutInput) e consultado assim (linksPorEmail).
create index retail_subscriptions_email_idx on public.retail_subscriptions (customer_email);

create table public.retail_subscription_items (
  subscription_id uuid not null references public.retail_subscriptions (id) on delete cascade,
  product_id uuid not null references public.products (id),
  qty integer not null check (qty between 1 and 999),
  primary key (subscription_id, product_id)
);

-- Trava do desconto do 1º pedido: um CPF só ganha uma vez na vida.
create table public.retail_first_order_discounts (
  cpf text primary key,
  subscription_id uuid references public.retail_subscriptions (id) on delete set null,
  used_at timestamptz not null default now()
);

alter table public.orders
  add column subscription_id uuid references public.retail_subscriptions (id) on delete set null,
  add column subscription_cycle integer,
  add column discount numeric(12,2) not null default 0,
  add column asaas_payment_id text;

-- Idempotência do pedido de cada entrega: uma cobrança do Asaas gera no máximo um pedido.
create unique index orders_asaas_payment_id_key on public.orders (asaas_payment_id) where asaas_payment_id is not null;
-- Um pedido por ciclo da assinatura: dois pagamentos nunca viram o mesmo ciclo (o webhook devolve 500 e o reenvio usa o ciclo seguinte).
create unique index orders_subscription_cycle_key on public.orders (subscription_id, subscription_cycle) where subscription_id is not null;

alter table public.retail_subscriptions enable row level security;
alter table public.retail_subscription_items enable row level security;
alter table public.retail_first_order_discounts enable row level security;

create policy retail_subscriptions_admin_all on public.retail_subscriptions
  for all using (exists (select 1 from public.admin_users where admin_users.id = auth.uid()));
create policy retail_subscription_items_admin_all on public.retail_subscription_items
  for all using (exists (select 1 from public.admin_users where admin_users.id = auth.uid()));
create policy retail_first_order_discounts_admin_all on public.retail_first_order_discounts
  for all using (exists (select 1 from public.admin_users where admin_users.id = auth.uid()));
