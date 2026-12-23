# BuzzPet — Parte 1: fundação (canal próprio, travas genéricas, nova loja)

## Contexto

A BuzzPet (www.buzzpet.com.br, `apps/buzzpet`) nasceu em 2026-12-20 como cópia do
`apps/azpetshop` e ainda lê o catálogo do canal `azpetshop`. Em 2026-12-23 o Fábio
decidiu transformá-la numa loja completa, com pedido gravado no banco e foco B2B,
em 5 partes:

1. **Fundação** (este documento)
2. Checkout online ligado (Asaas + Melhor Envio, já presente no app)
3. B2B: pedido mínimo, conta do comprador, repetir pedido, saída da chave "Sou pet shop / Sou tutor"
4. Página de produto no padrão Chewy
5. Avaliações: cadastro manual no admin + compra verificada

Decisões de negócio que afetam a fundação:

- **Preço único**, no estilo modabicho.com.br: a copy fala com o dono de pet shop e
  banho e tosa, mas o consumidor final pode comprar pelo mesmo preço. Um preço por
  produto por canal; a estrutura atual (`product_channel_prices`) serve sem mudança.
- **Kit é produto próprio** no Hub Catálogo (SKU, foto e preço do kit). Tamanho e
  estampa viram variações do kit quando fizer sentido.
- Rede e Cielo ficam de fora; só Asaas.
- A plataforma deve ficar mais fácil de configurar para uma loja nova (inclusive de
  um cliente externo no futuro). Nesta parte entra só o que é barato: travas de
  canal genéricas e um checklist de nova loja. Multi-loja de verdade (app-modelo,
  isolamento de dados por cliente, acesso restrito no Hub) é uma parte futura, a ser
  desenhada quando houver um cliente externo real.

## Objetivo

Ao fim desta parte:

- existe o canal `buzzpet` no banco, no core e no Hub Catálogo;
- a BuzzPet lê produtos, preços e slugs do canal `buzzpet` e grava pedidos com ele;
- pedidos e assinaturas aceitam qualquer canal do enum, sem lista fixa de lojas;
- o laço hoje vinculado ao canal `azpetshop` sai de lá (a AZ Pet volta a ser só consumíveis);
- a BuzzPet está no ar em www.buzzpet.com.br (checkout ainda pelo WhatsApp);
- existe `docs/NOVA-LOJA.md` com o passo a passo para criar uma loja.

## Banco (Supabase `hub_catalogo`)

Ordem de aplicação, cada item numa migration própria (o `ALTER TYPE ... ADD VALUE`
não pode ser usado na mesma transação que o cria):

1. **`20261212120000_retail_programada.sql`** (já existe, pendente desde 2026-12-13).
   Aplicada sem mudança; libera o push da main.
2. **`20261223120000_channel_kind_buzzpet.sql`**:
   `alter type public.channel_kind add value if not exists 'buzzpet';`
3. **`20261223120100_channel_travas_genericas.sql`**:
   - `orders.channel`: remove `orders_channel_check` (lista fixa) e troca o tipo da
     coluna de `text` para `public.channel_kind`
     (`using channel::public.channel_kind`). O enum passa a ser a única trava.
   - `retail_subscriptions.channel`: mesmo tratamento (remove o check
     `channel in ('azpetshop')`, tipo vira `public.channel_kind`).
   - Antes de escrever a migration, levantar no banco todas as constraints e
     políticas que citam canal por nome
     (`pg_constraint` com `pg_get_constraintdef ilike '%channel%'`, `pg_policies`)
     e views que dependam de `orders.channel`. Se houver outra lista fixa de lojas
     em tabela de pedido/lead, entra na mesma migration. Se uma view impedir a troca
     de tipo, ela é recriada na migration.

**Fora desta parte:** a política `product_channel_prices_select_azpetshop` (leitura
anônima de preço) fica como está. As lojas da Vercel leem preço com service_role
(`getCatalogClient`), que ignora RLS, então o canal `buzzpet` não precisa de política
de leitura pública.

As migrations são aplicadas pelo Claude via Supabase MCP, com ok do Fábio na hora de
cada uma, e os arquivos ficam versionados em `supabase/migrations/`.

## Monorepo (`mypet-landing`)

- `packages/core/src/channels.ts`: `buzzpet` em `ALL_CHANNEL_KINDS` e
  `CHANNEL_LABELS` ("Buzzpet"). Conferir os usos de `Channel` no core e no admin
  (filtros de pedido, status manual por canal) para que o canal novo apareça onde
  os outros aparecem.
- `apps/buzzpet/client.config.ts`: `catalogChannel: "buzzpet"`; sai o comentário
  sobre o enum.
- Webhook do Asaas (`apps/buzzpet/app/api/webhooks/asaas/route.ts`): já filtra o
  pedido por `clientConfig.catalogChannel`; com a troca, pedido da AZ Pet e da
  BuzzPet na mesma conta Asaas não se cruzam. Teste cobre os dois sentidos.
- Testes existentes que assumem `azpetshop` dentro do `apps/buzzpet` são ajustados.

## Hub Catálogo (`C:\Projetos\Hub Catálogo`)

O Hub tem mudanças de outra sessão sem commit (rotas de categorias e de canais).
Antes de mexer, conferir com o Fábio; as mudanças desta parte vão num commit
separado, sem incluir arquivos daquela sessão.

- `src/modules/channels/types/channel.ts`: `buzzpet` em `ChannelKind`,
  `ALL_CHANNEL_KINDS`, `CHANNEL_LABELS` ("Buzzpet") e `CHANNEL_COLORS`
  (fundo creme `#EFE8DC`, ponto terracota `#A9523A`).
- `src/modules/products/components/product-detail.tsx`: `buzzpet` em
  `CONTENT_CHANNELS` (título, descrição e slug próprios do canal).
- Revalidação: hoje há um botão fixo da AZ Pet (`az-revalidate.ts`, URL fixa). Passa
  a ser por loja: um mapa canal → URL de `/api/revalidate-catalog`, com AZ Pet e
  BuzzPet, e o botão aparece para cada loja com URL. Mesmo segredo por loja via env.

## Catálogo (dados)

- Remover o vínculo do laço que está no canal `azpetshop` (o único dos 23 laços e
  gravatas vinculado). Feito por SQL com ok do Fábio, ou pelo Hub.
- Os kits são cadastrados pelo Fábio no Hub, já com o canal `buzzpet`, preço e
  slug. Sem kit com preço, a home e as categorias da BuzzPet mostram vitrine vazia;
  isso não bloqueia a fundação.

## No ar (roteiro para o Fábio)

O Claude prepara o roteiro com valores e ordem; o Fábio executa nos painéis:

1. Push da main (depende da migration 1).
2. Projeto novo na Vercel, raiz `apps/buzzpet`, mesmo padrão dos outros apps.
3. Variáveis de ambiente (lista sai do `apps/buzzpet/.env.example`), incluindo
   `NEXT_PUBLIC_GA_ID` próprio e o segredo de revalidação.
4. Domínio www.buzzpet.com.br (e redirect do apex) apontado na Cloudflare.
5. Conferência no navegador: home, categoria, produto, cotação pelo WhatsApp.

E-mail @buzzpet.com.br fica para a parte 2 (é o remetente do checkout).

## `docs/NOVA-LOJA.md`

Checklist versionado, curto, escrito ao fazer a BuzzPet de verdade:

1. Valor novo no enum `channel_kind` (migration).
2. Canal no core (`channels.ts`) e no Hub Catálogo (`channel.ts`, `CONTENT_CHANNELS`,
   mapa de revalidação).
3. `SITES.<loja>` em `packages/core/src/features.ts` (commerce, checkout, productUrl).
4. App em `apps/<loja>` a partir da loja mais parecida: o que trocar
   (`client.config.ts`, `lib/empresa.ts`, `lib/loja-config.ts`, logo, fontes,
   textos, porta do dev) e o que não copiar.
5. Variáveis de ambiente (Supabase, Asaas, Melhor Envio, e-mail, GA, revalidação).
6. Vercel, domínio, Search Console.
7. Cadastro de produtos e preços no Hub com o canal novo.

Inclui uma seção "Cliente externo: o que ainda não está resolvido" (banco
compartilhado e LGPD, acesso ao Hub, app copiado), apontando para a parte futura de
multi-loja.

## Erros e casos-limite

- **Pedido antigo com canal fora do enum**: a troca de tipo falha. O levantamento
  prévio (`select distinct channel from orders`) confirma que todos os valores
  existem no enum antes de aplicar.
- **Webhook da AZ Pet recebendo evento de pedido da BuzzPet** (mesma conta Asaas):
  ignorado pelo filtro de canal, como hoje entre AZ Pet e Distribuidora Pet Shop.
- **Hub sem o canal novo**: sem a mudança no Hub, o Fábio não consegue vincular
  kits; por isso Hub e banco entram juntos, antes de trocar o `catalogChannel`.

## Testes

- Core: `isChannel("buzzpet")` e rótulo.
- BuzzPet: o catálogo usa `buzzpet`; o webhook ignora pedido de outro canal e aceita
  o do próprio canal.
- Hub: teste de tipos/listas de canal existente cobre o novo valor; mapa de
  revalidação devolve URL por canal.
- `tsc`, lint, testes e `next build` do `apps/buzzpet` passando; conferência no
  navegador depois do deploy.

## Fora de escopo

- Ligar o checkout online (parte 2).
- Tirar a chave "Sou pet shop / Sou tutor" e o preço por público (parte 3).
- Venda da unidade em múltiplos (pode voltar na parte 3, se fizer falta).
- Multi-loja para clientes externos (parte futura).
- Rede e Cielo.
