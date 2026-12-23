-- Prompts de redação por canal (Hub Catálogo): a coluna é texto com o valor
-- extra 'geral', então não dá para usar o tipo do enum. A trava ganha o canal
-- buzzpet; loja nova precisa repetir esta migration com o canal dela.
alter table public.enrichment_prompts drop constraint if exists enrichment_prompts_channel_check;
alter table public.enrichment_prompts add constraint enrichment_prompts_channel_check
  check (channel in ('geral', 'mypetbrasil', 'amazon', 'mercadolivre', 'distribuidora', 'azpetshop', 'ffa_fabrica', 'buzzpet'));
