# Nova loja no monorepo

Passo a passo para criar uma loja própria (app Next.js em `apps/<loja>`) que lê o
catálogo do Hub. Escrito ao criar a Buzzpet (2026-12-23). Cada passo diz onde mexer.

## 1. Canal no banco
- Migration nova em `supabase/migrations/` só com
  `alter type public.channel_kind add value if not exists '<canal>';`
  (sozinha no arquivo: o valor novo não pode ser usado na mesma transação).
- Pedidos (`orders.channel`), assinaturas (`retail_subscriptions.channel`), leads e banners aceitam
  qualquer valor do enum.
- A exceção é `enrichment_prompts.channel` (texto, com o valor extra `geral`), cuja trava lista os
  canais: loja nova precisa de migration recriando `enrichment_prompts_channel_check` com o canal
  novo.
- As lojas leem preço com `SUPABASE_SERVICE_ROLE_KEY` (`getCatalogClient`): não precisa
  de política de leitura pública.

## 2. Canal no código
- `packages/core/src/channels.ts`: `ALL_CHANNEL_KINDS` e `CHANNEL_LABELS` (+ teste).
- `apps/admin/lib/orders.ts`: `RETAIL_CHANNELS`, se a loja tiver checkout online.
- `apps/admin/app/(dashboard)/pedidos/page.tsx`: `ORDER_CHANNELS`, se gravar pedido.
- Hub Catálogo (`C:\Projetos\Hub Catálogo`):
  - `src/modules/channels/types/channel.ts`: `ChannelKind`, `ALL_CHANNEL_KINDS`,
    `CHANNEL_LABELS`, `CHANNEL_COLORS`;
  - `src/modules/products/components/product-detail.tsx`: `CONTENT_CHANNELS`;
  - `src/modules/lojas/services/az-revalidate.ts`: `REVALIDATE_STORES` e o tipo
    `RevalidateStore["channel"]`, que também ganha o canal novo. A URL pode ser trocada pela env
    opcional `<LOJA>_REVALIDATE_URL` do Hub (padrão
    `https://www.<domínio>/api/revalidate-catalog`).

## 3. Site no core
- `packages/core/src/features.ts`: `SiteId` e `SITES.<loja>` (`commerce`, `checkout`,
  `productUrl`).

## 4. App
- Copiar a loja mais parecida (`apps/buzzpet` para loja de varejo com carrinho).
- Trocar: `client.config.ts` (nome, domínio, `catalogChannel`, paleta),
  `lib/empresa.ts` (dados legais, e-mail, WhatsApp), `lib/loja-config.ts`, logo,
  fontes no `app/layout.tsx`, textos da home e das políticas, porta do `dev` no
  `package.json`, `name` do pacote.
- Não copiar: `.env.local`, `.next/`, `node_modules/`.
- Script `dev:<loja>` no `package.json` da raiz.
- Tudo que for regra de negócio vai para `packages/core`, não para o app: correção em
  app copiado não chega nas outras lojas.

## 5. Variáveis de ambiente
Lista em `apps/<loja>/.env.example`: Supabase (URL, anon, service role),
`CATALOG_REVALIDATE_SECRET` (o mesmo do Hub), WhatsApp, Asaas, Melhor Envio, SMTP,
`PEDIDOS_EMAIL_EQUIPE`, `SITE_URL`, `NEXT_PUBLIC_GA_ID`.

## 6. No ar
- Vercel: projeto novo com raiz `apps/<loja>`.
- Domínio na Cloudflare (www + redirect do apex).
- Search Console e Merchant Center, se for vender no Google.
- Webhook do Asaas apontando para `https://<domínio>/api/webhooks/asaas`.

## 7. Catálogo
- No Hub: vincular os produtos ao canal novo, com preço, título, descrição e slug.
- "Atualizar loja agora" em Lojas, no Hub.

## Cliente externo: o que ainda não está resolvido
- **Banco compartilhado**: pedidos e clientes do cliente ficariam no Supabase da
  empresa, misturados aos nossos. Exige contrato de operador de dados (LGPD) ou
  banco separado.
- **Acesso ao Hub**: o cliente veria o catálogo inteiro; não há permissão por canal.
- **App copiado**: cada cópia diverge; o ideal é um app-modelo configurável.
- **Dinheiro**: as credenciais do Asaas são por app, então o cliente usa a conta dele.
Esses pontos são a parte futura "multi-loja", a desenhar quando houver cliente real.
