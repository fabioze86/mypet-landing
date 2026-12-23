-- Canal próprio da BuzzPet (www.buzzpet.com.br, apps/buzzpet).
-- Fica sozinha num arquivo: o valor novo de um enum não pode ser usado na mesma
-- transação que o cria.
alter type public.channel_kind add value if not exists 'buzzpet';
