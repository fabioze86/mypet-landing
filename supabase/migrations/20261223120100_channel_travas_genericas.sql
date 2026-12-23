-- Travas de canal genéricas: o enum public.channel_kind passa a ser a única
-- lista de canais válidos. Loja nova = valor novo no enum, sem mexer aqui.

-- Pedidos: sai a lista fixa, a coluna vira do tipo do enum.
alter table public.orders drop constraint if exists orders_channel_check;
alter table public.orders
  alter column channel type public.channel_kind using channel::public.channel_kind;

-- Compra programada: mesma coisa (tabela criada em 20261212120000).
alter table public.retail_subscriptions drop constraint if exists retail_subscriptions_channel_check;
alter table public.retail_subscriptions
  alter column channel type public.channel_kind using channel::public.channel_kind;

-- Leads e banners já são do tipo do enum, mas tinham lista fixa
-- (só mypetbrasil e distribuidora): o lead da cotação das lojas de varejo
-- falhava nessa trava. Sai a lista; o enum basta.
alter table public.leads drop constraint if exists leads_channel_check;
alter table public.banners drop constraint if exists banners_channel_check;
