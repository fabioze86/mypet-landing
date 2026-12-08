# Distribuidora Pet Shop — loja própria: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Criar `apps/distribuidorapetshop`, a loja própria que substitui a MKX em www.distribuidorapetshop.com.br, com a identidade da Distribuidora, o layout da Pague Menos, carrinho e checkout online (Asaas + Melhor Envio).

**Architecture:** App Next.js novo no monorepo. Os componentes visuais ficam no app. Dados, carrinho e checkout vêm do `packages/core`. A vitrine é carregada inteira numa consulta cacheada (são ~215 produtos com preço), e filtro, ordenação, facetas e paginação são funções puras sobre essa lista. O core ganha quatro mudanças opcionais (opt-in), que não alteram o comportamento dos apps atuais: preço promocional no checkout, CNPJ no checkout, filtro de canal no webhook e caminho de URL no JSON-LD. Ganha também o tipo de banner `duplo`.

**Tech Stack:** Next.js 16.3.8 (App Router, `cacheComponents`, `proxy.ts`), React 19.2, Tailwind CSS 4, Vitest 4 + Testing Library, Supabase (`hub_catalogo`), Asaas, Melhor Envio, pnpm workspaces.

**Spec:** `C:\Projetos\mypet-landing\docs\superpowers\specs\2026-12-08-distribuidorapetshop-loja-propria-design.md`

## Global Constraints

- Next.js deste repo tem breaking changes: antes de escrever código de rota, leia o guia em `apps/azpetshop/node_modules/next/dist/docs/` e siga os padrões já usados em `apps/azpetshop` (params/searchParams são `Promise`; com `cacheComponents: true`, todo acesso a `params`, `searchParams`, `cookies` ou dados não cacheados fica dentro de `<Suspense>`).
- Trabalhar direto na `main`, sem worktree (preferência do Fábio).
- Canal do catálogo: `distribuidora`. Domínio: `www.distribuidorapetshop.com.br`. Nome: "Distribuidora Pet Shop". Razão social: DPZ Commerce Ltda, CNPJ 67145989000100.
- Parcelamento: até 3x sem juros, parcela mínima R$ 40 → `installments: { max: 3, minInstallment: 40 }`.
- Pix sem desconto: mesmo preço no Pix e no cartão.
- Promoção: só de/por via `product_channel_prices.promo_price` (vale quando > 0 e menor que `sale_price`). Sem "Leve X pague Y".
- Preço aberto para todos; checkout de convidado com CPF **ou CNPJ**.
- URLs: categoria `/{slug-da-categoria}`; produto `/{slug-do-produto}/p`; busca `/busca?q=`; cesta `/carrinho`.
- `features.checkout` fica `"whatsapp"` até as credenciais de produção; a troca para `"ambos"` é a Tarefa 18.
- Toda mudança no core é opt-in: azpetshop, mypet, distribuidora, madpet e distribuidora-instagram não mudam de comportamento.
- Copy em português do Brasil com acentos. A proibição de "Atacado"/"Cotação" é só do mypet; aqui "atacado" e "revenda" são permitidos (a loja atual usa).
- Nada de dados de exemplo em produção: enquanto `CONTATO_PENDENTE` for `true` em `lib/empresa.ts`, o build de produção falha (Tarefa 6).
- Commits com a linha `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Fatos verificados no banco (2026-12-08)

- Canal `distribuidora`: 984 vínculos em `product_channel_links` (todos com `slug`); 215 produtos ativos com `sale_price` (24 simples + 191 variações de 45 produtos-pai; só 21 desses pais estão vinculados ao canal e ativos). Nenhum `promo_price` preenchido. Nenhuma `channel_categories` para o canal.
- 168 dos 215 com estoque > 0. Todos com foto principal e `category_id`.
- `banners`: `banners_type_check` aceita `principal|mini|categoria`; `banners_channel_check` já aceita `distribuidora`.
- Não existe tela no admin para `promo_price`: na v1 o Fábio preenche pelo editor de tabela do Supabase.

## Mapa de arquivos

**Core (modificados/criados)**
- `packages/core/src/channel-price.ts` (novo): preço efetivo (venda × promoção) e % de desconto.
- `packages/core/src/retail-checkout-server.ts`: opção `usePromoPrice` em `priceCart` e `CheckoutDeps`.
- `packages/core/src/retail-checkout.ts`: opção `acceptCnpj` em `parseCheckoutInput`.
- `packages/core/src/retail-webhook-server.ts`: opção `channel` (ignora pedido de outra loja).
- `packages/core/src/seo.ts`: opção `path` em `ProductJsonLdOpts`.
- `packages/core/src/banners.ts`: tipo `duplo`.
- `packages/core/src/features.ts`: site `distribuidoraPetshop`.
- `packages/core/package.json`: export `./channel-price`.
- `supabase/migrations/20261208120000_banners_tipo_duplo.sql` (novo).
- `apps/admin/...banners...`: opção `duplo`.
- `apps/azpetshop/app/api/webhooks/asaas/route.ts`: passa `channel`.

**App novo `apps/distribuidorapetshop/`**
- Configuração: `package.json`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `vitest.config.ts`, `vitest.setup.ts`, `vercel.json`, `proxy.ts`, `client.config.ts`, `public/placeholder-produto.svg`.
- `lib/empresa.ts`: dados da empresa, `RETAIL`, trava `CONTATO_PENDENTE`.
- `lib/config-loja.ts`: textos da faixa do topo, benefícios, prateleiras da home.
- `lib/vitrine.ts` (puro) + `lib/vitrine-server.ts` (consulta cacheada): lista de `ItemVitrine`.
- `lib/listagem.ts` (puro): filtros, busca, ordenação, facetas, paginação, URLs.
- `lib/categorias.ts` (puro) + `lib/categorias-server.ts`: árvore da loja e resolução da rota coringa.
- `lib/seo-loja.ts` (puro): URLs, `ItemList` JSON-LD, robots da listagem.
- `lib/produto.ts` (puro) + `lib/produto-server.ts`: produto da PDP com preços promocionais.
- `lib/redirects-mkx.ts`: mapa de 301 da MKX.
- `lib/checkout-env.ts`, `lib/pedido-emails.ts`, `lib/politicas.ts`: adaptados do azpetshop.
- `app/layout.tsx`, `app/globals.css`, `app/page.tsx` (home), `app/not-found.tsx`.
- `app/_componentes/`: `cabecalho.tsx`, `busca-header.tsx`, `cesta-header.tsx`, `menu-departamentos.tsx`, `menu-mobile.tsx`, `rodape.tsx`, `card-produto.tsx`, `botao-cesta.tsx`, `carrossel.tsx`, `prateleira.tsx`, `breadcrumb.tsx`, `faixa-beneficios.tsx`, `banners-home.tsx`, `departamentos.tsx`, `marcas.tsx`, `listagem.tsx`, `filtros.tsx`.
- `app/[...caminho]/page.tsx` + `app/[...caminho]/_produto/*`.
- `app/busca/page.tsx`, `app/carrinho/*`, `app/checkout/*`, `app/pedido/[id]/page.tsx`, `app/politicas/[slug]/page.tsx`.
- `app/api/webhooks/asaas/route.ts`, `app/api/revalidate-catalog/route.ts`, `app/api/sugestoes/route.ts`.
- `app/sitemap.ts`, `app/robots.ts`.

---

### Task 1: Core — preço promocional (`channel-price`) e `usePromoPrice` no checkout

**Files:**
- Create: `packages/core/src/channel-price.ts`
- Create: `packages/core/src/channel-price.test.ts`
- Modify: `packages/core/src/retail-checkout-server.ts`
- Modify: `packages/core/src/retail-checkout-server.test.ts`
- Modify: `packages/core/package.json` (exports)

**Interfaces:**
- Produces:
  - `type ChannelPriceRow = { sale_price: number | string | null; promo_price?: number | string | null }`
  - `toPrice(raw: unknown): number | null`
  - `effectivePrice(row: ChannelPriceRow | null | undefined): { price: number; listPrice: number | null } | null`
  - `discountPercent(price: number, listPrice: number | null): number | null`
  - `priceCart(supabase, channel, lines, { usePromoPrice?: boolean, ... })`
  - `CheckoutDeps.usePromoPrice?: boolean`

- [ ] **Step 1: Write the failing test** — `packages/core/src/channel-price.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { discountPercent, effectivePrice, toPrice } from "./channel-price";

describe("toPrice", () => {
  it("aceita número e texto numérico; recusa vazio e lixo", () => {
    expect(toPrice(10)).toBe(10);
    expect(toPrice("39.90")).toBe(39.9);
    expect(toPrice(null)).toBeNull();
    expect(toPrice("")).toBeNull();
    expect(toPrice("abc")).toBeNull();
  });
});

describe("effectivePrice", () => {
  it("sem promoção: preço de venda, sem preço de", () => {
    expect(effectivePrice({ sale_price: 50, promo_price: null })).toEqual({ price: 50, listPrice: null });
  });
  it("promoção menor que o preço de venda vale", () => {
    expect(effectivePrice({ sale_price: "50.00", promo_price: "39.90" })).toEqual({ price: 39.9, listPrice: 50 });
  });
  it("promoção igual ou maior é ignorada", () => {
    expect(effectivePrice({ sale_price: 50, promo_price: 50 })).toEqual({ price: 50, listPrice: null });
    expect(effectivePrice({ sale_price: 50, promo_price: 60 })).toEqual({ price: 50, listPrice: null });
  });
  it("promoção zero ou inválida é ignorada", () => {
    expect(effectivePrice({ sale_price: 50, promo_price: 0 })).toEqual({ price: 50, listPrice: null });
    expect(effectivePrice({ sale_price: 50, promo_price: "abc" })).toEqual({ price: 50, listPrice: null });
  });
  it("sem preço de venda vendável: null", () => {
    expect(effectivePrice({ sale_price: null, promo_price: 10 })).toBeNull();
    expect(effectivePrice({ sale_price: 0 })).toBeNull();
    expect(effectivePrice(null)).toBeNull();
  });
});

describe("discountPercent", () => {
  it("arredonda o desconto", () => {
    expect(discountPercent(39.9, 50)).toBe(20);
  });
  it("sem preço de, ou desconto menor que 1%: null", () => {
    expect(discountPercent(50, null)).toBeNull();
    expect(discountPercent(49.9, 50)).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @mypet/core exec vitest run src/channel-price.test.ts`
Expected: FAIL — `Failed to resolve import "./channel-price"`.

- [ ] **Step 3: Write minimal implementation** — `packages/core/src/channel-price.ts`

```ts
import { hasSellablePrice } from "./retail";

/** Uma linha de product_channel_prices: só os campos de preço. */
export type ChannelPriceRow = { sale_price: number | string | null; promo_price?: number | string | null };

export function toPrice(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const n = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(n) ? n : null;
}

/**
 * Preço cobrado e preço "de". A promoção só vale quando é um preço vendável
 * menor que o preço de venda; senão é ignorada (nunca cobra mais caro).
 */
export function effectivePrice(row: ChannelPriceRow | null | undefined): { price: number; listPrice: number | null } | null {
  const sale = toPrice(row?.sale_price);
  if (!hasSellablePrice(sale)) return null;
  const promo = toPrice(row?.promo_price);
  if (hasSellablePrice(promo) && promo < sale) return { price: promo, listPrice: sale };
  return { price: sale, listPrice: null };
}

/** % de desconto inteiro para o selo; null quando não há desconto de pelo menos 1%. */
export function discountPercent(price: number, listPrice: number | null): number | null {
  if (listPrice === null || !(listPrice > price)) return null;
  const pct = Math.round((1 - price / listPrice) * 100);
  return pct >= 1 ? pct : null;
}
```

Em `packages/core/package.json`, dentro de `"exports"`, logo depois da linha `"./channels": "./src/channels.ts",`, adicione:

```json
    "./channel-price": "./src/channel-price.ts",
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @mypet/core exec vitest run src/channel-price.test.ts`
Expected: PASS (8 testes).

- [ ] **Step 5: Write the failing tests for `usePromoPrice`** — no fim do `describe("priceCart", ...)` em `packages/core/src/retail-checkout-server.test.ts`, antes do `});` que fecha o describe, adicione:

```ts
  it("com usePromoPrice, cobra a promoção válida e pede promo_price na consulta", async () => {
    const { client, calls } = fakeSupabase({
      products: [{ data: [{ id: ID_A, name: "Peitoral", stock_qty: 5, product_channel_prices: [{ channel: "azpetshop", sale_price: 50, promo_price: 39.9 }] }] }],
    });
    const r = await priceCart(client, "azpetshop", [{ id: ID_A, qty: 2 }], { usePromoPrice: true });
    expect(r).toEqual({ ok: true, lines: [{ id: ID_A, name: "Peitoral", qty: 2, unitPrice: 39.9 }], subtotal: 79.8 });
    expect(String(calls.find((c) => c.table === "products" && c.method === "select")?.args[0])).toContain("promo_price");
  });

  it("sem usePromoPrice, ignora a promoção (comportamento atual)", async () => {
    const { client, calls } = fakeSupabase({
      products: [{ data: [{ id: ID_A, name: "Peitoral", stock_qty: 5, product_channel_prices: [{ channel: "azpetshop", sale_price: 50, promo_price: 39.9 }] }] }],
    });
    const r = await priceCart(client, "azpetshop", [{ id: ID_A, qty: 1 }]);
    expect(r).toEqual({ ok: true, lines: [{ id: ID_A, name: "Peitoral", qty: 1, unitPrice: 50 }], subtotal: 50 });
    expect(String(calls.find((c) => c.table === "products" && c.method === "select")?.args[0])).not.toContain("promo_price");
  });
```

E no `describe("quoteCheckout", ...)`, adicione:

```ts
  it("repassa usePromoPrice das deps para o preço", async () => {
    const { client } = fakeSupabase({
      products: [{ data: [{ id: ID_A, name: "Peitoral", stock_qty: 5, product_channel_prices: [{ channel: "azpetshop", sale_price: 50, promo_price: 40 }] }] }],
    });
    const r = await quoteCheckout({ ...deps(client, shippingFetch()), usePromoPrice: true }, { items: [{ id: ID_A, qty: 1 }], cep: "20040002" });
    expect(r.ok && r.subtotal).toBe(40);
  });
```

- [ ] **Step 6: Run to verify they fail**

Run: `pnpm --filter @mypet/core exec vitest run src/retail-checkout-server.test.ts`
Expected: FAIL nos 2 testes de promoção (unitPrice 50 em vez de 39.9 / subtotal 50 em vez de 40) e erro de tipo/opção desconhecida não bloqueia (vitest não checa tipos).

- [ ] **Step 7: Implement** — em `packages/core/src/retail-checkout-server.ts`:

Troque o import de catalog-utils e adicione o de channel-price:

```ts
import { channelLinkEmbeds, salePriceFromChannelPrices, type RawChannelPrice } from "./catalog-utils";
import { effectivePrice } from "./channel-price";
```

Em `CheckoutDeps`, depois de `newToken?: () => string;`, adicione:

```ts
  /** Cobra `promo_price` quando válido (menor que o preço de venda). Ausente = só `sale_price`. */
  usePromoPrice?: boolean;
```

Troque o tipo `RawRow`:

```ts
type RawRow = {
  id: string;
  name: string;
  stock_qty: number | null;
  product_channel_prices: (RawChannelPrice & { promo_price?: number | string | null })[] | null;
};
```

Troque a assinatura e o início de `priceCart` até o `const byId`:

```ts
export async function priceCart(
  supabase: SupabaseClient,
  channel: string,
  lines: CheckoutLine[],
  options: { alsoInChannel?: string; checkStock?: boolean; usePromoPrice?: boolean } = {},
): Promise<{ ok: true; lines: PricedLine[]; subtotal: number } | { ok: false; error: string }> {
  const checkStock = options.checkStock !== false;
  const links = channelLinkEmbeds(channel, options.alsoInChannel);
  const priceColumns = options.usePromoPrice ? "channel, sale_price, sale_updated_at, promo_price" : "channel, sale_price, sale_updated_at";
  let query = supabase
    .from("products")
    .select(`id, name, stock_qty, product_channel_prices(${priceColumns}), ${links.embed}`)
    .in("id", lines.map((l) => l.id))
    .eq("status", "active")
    .eq("product_channel_prices.channel", channel);
```

Dentro do `for`, troque a linha `const price = ...` por:

```ts
    const price = !row
      ? null
      : options.usePromoPrice
        ? (effectivePrice(row.product_channel_prices?.[0] ?? null)?.price ?? null)
        : salePriceFromChannelPrices(row.product_channel_prices);
```

Em `priceAndQuote`, troque a chamada:

```ts
  const cart = await priceCart(deps.supabase, deps.channel, input.items, { usePromoPrice: deps.usePromoPrice });
```

- [ ] **Step 8: Run to verify it passes**

Run: `pnpm --filter @mypet/core exec vitest run src/retail-checkout-server.test.ts src/channel-price.test.ts`
Expected: PASS em todos (os testes antigos seguem passando).

- [ ] **Step 9: Commit**

```bash
git add packages/core/src/channel-price.ts packages/core/src/channel-price.test.ts packages/core/src/retail-checkout-server.ts packages/core/src/retail-checkout-server.test.ts packages/core/package.json
git commit -m "feat(core): preço promocional opcional no checkout (channel-price)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Core — checkout aceita CNPJ (`acceptCnpj`)

**Files:**
- Modify: `packages/core/src/retail-checkout.ts`
- Modify: `packages/core/src/retail-checkout.test.ts`

**Interfaces:**
- Produces: `parseCheckoutInput(body: unknown, opts?: { acceptCnpj?: boolean }): ParseResult<CheckoutInput>`. Com `acceptCnpj`, `customer.cpf` guarda o CPF **ou** o CNPJ (só dígitos); o Asaas recebe em `cpfCnpj` (já é assim em `asaas.ts`).

- [ ] **Step 1: Write the failing test** — no fim de `packages/core/src/retail-checkout.test.ts`:

```ts
describe("parseCheckoutInput com acceptCnpj", () => {
  const base = {
    items: [{ id: "11111111-1111-4111-8111-111111111111", qty: 1 }],
    customer: { nome: "Pet Shop Bicho Feliz", cpf: "11.222.333/0001-81", email: "compras@bichofeliz.com.br", whatsapp: "(11) 98888-7777" },
    address: { cep: "01001-000", logradouro: "Praça da Sé", numero: "1", complemento: "", bairro: "Sé", cidade: "São Paulo", uf: "sp" },
    shippingServiceId: 1,
  };

  it("aceita CNPJ válido quando a loja permite", () => {
    const r = parseCheckoutInput(base, { acceptCnpj: true });
    expect(r.ok && r.value.customer.cpf).toBe("11222333000181");
  });

  it("sem a opção, CNPJ continua recusado (comportamento atual)", () => {
    expect(parseCheckoutInput(base)).toEqual({ ok: false, error: "Informe um CPF válido." });
  });

  it("com a opção, documento inválido pede CPF ou CNPJ", () => {
    const r = parseCheckoutInput({ ...base, customer: { ...base.customer, cpf: "123" } }, { acceptCnpj: true });
    expect(r).toEqual({ ok: false, error: "Informe um CPF ou CNPJ válido." });
  });

  it("com a opção, CPF válido continua aceito", () => {
    const r = parseCheckoutInput({ ...base, customer: { ...base.customer, cpf: "529.982.247-25" } }, { acceptCnpj: true });
    expect(r.ok && r.value.customer.cpf).toBe("52998224725");
  });
});
```

Se `describe`/`parseCheckoutInput` ainda não estiverem importados no topo do arquivo, ajuste o import para: `import { describe, expect, it } from "vitest";` e `import { parseCheckoutInput } from "./retail-checkout";` (mantendo os demais nomes já importados).

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @mypet/core exec vitest run src/retail-checkout.test.ts`
Expected: FAIL em "aceita CNPJ válido quando a loja permite" e "com a opção, documento inválido pede CPF ou CNPJ".

- [ ] **Step 3: Implement** — em `packages/core/src/retail-checkout.ts`:

Troque o import:

```ts
import { isValidCnpj, isValidCpf, normalizeWhatsapp, onlyDigits } from "./br-validation";
```

Troque a assinatura:

```ts
export function parseCheckoutInput(body: unknown, opts: { acceptCnpj?: boolean } = {}): ParseResult<CheckoutInput> {
```

Troque as duas linhas do CPF:

```ts
  const cpf = onlyDigits(text(c.cpf));
  const documentoOk = isValidCpf(cpf) || (opts.acceptCnpj === true && isValidCnpj(cpf));
  if (!documentoOk) {
    return { ok: false, error: opts.acceptCnpj ? "Informe um CPF ou CNPJ válido." : "Informe um CPF válido." };
  }
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @mypet/core exec vitest run src/retail-checkout.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/retail-checkout.ts packages/core/src/retail-checkout.test.ts
git commit -m "feat(core): checkout aceita CNPJ quando a loja permite (acceptCnpj)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Core — webhook do Asaas ignora pedido de outra loja

Por quê: AZ Pet Shop e Distribuidora usam a mesma conta Asaas (mesmo CNPJ). O Asaas manda cada evento para todos os webhooks da conta. Sem filtro, o webhook que chegar primeiro marca o pedido e manda o e-mail com a **sua** marca, e o outro recebe "duplicado".

**Files:**
- Modify: `packages/core/src/retail-webhook-server.ts`
- Modify: `packages/core/src/retail-webhook-server.test.ts`
- Modify: `apps/azpetshop/app/api/webhooks/asaas/route.ts`

**Interfaces:**
- Produces: `handleAsaasWebhook({ supabase, asaas, onPaid, channel? }, req)`. Com `channel`, um evento cujo pedido é de outro canal devolve `{ status: 200, body: "outro canal" }` **antes** de gravar `payment_webhook_events`.

- [ ] **Step 1: Write the failing test** — no fim do `describe("handleAsaasWebhook", ...)` em `packages/core/src/retail-webhook-server.test.ts`:

```ts
  it("com channel, ignora pedido de outra loja sem gravar o evento", async () => {
    const { client, calls } = fakeSupabase({
      order_payments: [{ data: { orders: { channel: "azpetshop" } } }],
    });
    const onPaid = vi.fn(async () => {});
    const r = await handleAsaasWebhook({ supabase: client, asaas, onPaid, channel: "distribuidora" }, { token: "w", body: paid });
    expect(r).toEqual({ status: 200, body: "outro canal" });
    expect(calls.some((c) => c.table === "payment_webhook_events")).toBe(false);
    expect(onPaid).not.toHaveBeenCalled();
  });

  it("com channel, pedido da própria loja segue o fluxo normal", async () => {
    const { client } = fakeSupabase({
      order_payments: [{ data: { orders: { channel: "distribuidora" } } }, { data: { order_id: "o1", orders: { id: "o1", status: "aguardando_pagamento" } } }, {}],
      payment_webhook_events: [{}],
      "rpc:mark_order_paid": [{ data: true }],
    });
    const onPaid = vi.fn(async () => {});
    const r = await handleAsaasWebhook({ supabase: client, asaas, onPaid, channel: "distribuidora" }, { token: "w", body: paid });
    expect(r).toEqual({ status: 200, body: "ok" });
    expect(onPaid).toHaveBeenCalledWith("o1");
  });

  it("com channel, falha na consulta do canal devolve 500 para o Asaas reenviar", async () => {
    const { client } = fakeSupabase({ order_payments: [{ error: { message: "timeout" } }] });
    const r = await handleAsaasWebhook({ supabase: client, asaas, onPaid: vi.fn(async () => {}), channel: "distribuidora" }, { token: "w", body: paid });
    expect(r).toEqual({ status: 500, body: "erro" });
  });
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @mypet/core exec vitest run src/retail-webhook-server.test.ts`
Expected: FAIL nos 3 testes novos.

- [ ] **Step 3: Implement** — em `packages/core/src/retail-webhook-server.ts`:

Troque o tipo `Deps`:

```ts
type Deps = {
  supabase: SupabaseClient;
  asaas: AsaasConfig;
  onPaid: (orderId: string) => Promise<void>;
  /** Canal da loja dona deste webhook. Com ele, eventos de pedidos de outro canal são ignorados (conta Asaas compartilhada). */
  channel?: string;
};
```

Logo depois de `const { supabase } = deps;` e **antes** do insert em `payment_webhook_events`, adicione:

```ts
  if (deps.channel) {
    const { data: dono, error: donoError } = await supabase
      .from("order_payments")
      .select("orders(channel)")
      .eq("asaas_checkout_id", event.checkoutId)
      .maybeSingle();
    if (donoError) {
      console.error("[asaas-webhook] consulta do canal falhou:", donoError.message);
      return { status: 500, body: "erro" };
    }
    const canal = (dono as { orders: { channel: string } | null } | null)?.orders?.channel;
    if (canal && canal !== deps.channel) return { status: 200, body: "outro canal" };
  }
```

Em `apps/azpetshop/app/api/webhooks/asaas/route.ts`, adicione o import e o campo:

```ts
import { clientConfig } from "@/client.config";
```

e, dentro do objeto passado a `handleAsaasWebhook`, logo depois de `asaas: env.asaas,`:

```ts
      channel: clientConfig.catalogChannel,
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @mypet/core exec vitest run src/retail-webhook-server.test.ts && pnpm --filter azpetshop exec tsc --noEmit`
Expected: PASS e tsc sem erros.

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/retail-webhook-server.ts packages/core/src/retail-webhook-server.test.ts apps/azpetshop/app/api/webhooks/asaas/route.ts
git commit -m "fix(core): webhook Asaas ignora pedido de outra loja da mesma conta

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Core — caminho da URL no JSON-LD de produto (`opts.path`)

**Files:**
- Modify: `packages/core/src/seo.ts`
- Modify: `packages/core/src/seo.test.ts`

**Interfaces:**
- Produces: `ProductJsonLdOpts = { offers?: boolean; returnPolicy?: ReturnPolicy; path?: string }`. Com `path`, `productJsonLd` e `productGroupJsonLd` usam `https://{domain}{path}` como URL (variações: `{url}?variante={id}`).

- [ ] **Step 1: Write the failing test** — no fim de `packages/core/src/seo.test.ts`:

```ts
describe("opts.path", () => {
  const simples = {
    id: "p1", name: "Peitoral Seda", brand: "Distribuidora", description: null, img: "https://img.test/p1.jpg",
    productRole: "simple" as const, variants: [], sku: "PS1", salePrice: 29.9, stockQty: 3, slug: "peitoral-seda",
  };

  it("productJsonLd usa o caminho informado", () => {
    const ld = productJsonLd(simples, "www.distribuidorapetshop.com.br", { offers: true, path: "/peitoral-seda/p" });
    expect(ld?.url).toBe("https://www.distribuidorapetshop.com.br/peitoral-seda/p");
  });

  it("productGroupJsonLd usa o caminho nas variações", () => {
    const pai = {
      ...simples, productRole: "parent" as const,
      variants: [{ id: "v1", name: "Peitoral Seda P", sku: "PS1P", barcode: null, img: "https://img.test/v1.jpg", axis: [{ eixo: "Tamanho", valor: "P" }], salePrice: 29.9, priceLabel: "R$ 29,90", stockQty: 2 }],
    };
    const ld = productGroupJsonLd(pai, "www.distribuidorapetshop.com.br", { path: "/peitoral-seda/p" });
    expect(ld?.url).toBe("https://www.distribuidorapetshop.com.br/peitoral-seda/p");
    expect(ld?.hasVariant[0].url).toBe("https://www.distribuidorapetshop.com.br/peitoral-seda/p?variante=v1");
  });

  it("sem path, mantém /produtos/<slug>", () => {
    expect(productJsonLd(simples, "www.azpetshop.com.br")?.url).toBe("https://www.azpetshop.com.br/produtos/peitoral-seda");
  });
});
```

Garanta que `describe`, `productJsonLd` e `productGroupJsonLd` estão importados no topo do arquivo (acrescente ao import existente de `./seo` se faltar).

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @mypet/core exec vitest run src/seo.test.ts`
Expected: FAIL nos 2 primeiros testes novos (URL `/produtos/peitoral-seda`).

- [ ] **Step 3: Implement** — em `packages/core/src/seo.ts`:

```ts
export type ProductJsonLdOpts = {
  offers?: boolean;
  returnPolicy?: ReturnPolicy;
  /** Caminho da página do produto (ex.: "/peitoral-seda/p"). Ausente = /produtos/<slug ou id>. */
  path?: string;
};
```

Em `productGroupJsonLd`, troque a linha do `productUrl`:

```ts
  const productUrl = canonicalUrl(domain, opts?.path ?? `/produtos/${product.slug || product.id}`);
```

Em `productJsonLd`, troque a linha do `url`:

```ts
  const url = canonicalUrl(domain, opts?.path ?? `/produtos/${product.slug || product.id}`);
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @mypet/core exec vitest run src/seo.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/seo.ts packages/core/src/seo.test.ts
git commit -m "feat(core): JSON-LD de produto aceita caminho de URL próprio

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Banner tipo `duplo` (banco, core e admin)

**Files:**
- Create: `supabase/migrations/20261208120000_banners_tipo_duplo.sql`
- Modify: `packages/core/src/banners.ts:5`
- Modify: `apps/admin/app/(dashboard)/marketing/banners/actions.ts:10`
- Modify: `apps/admin/app/(dashboard)/marketing/banners/banners-client.tsx:10,27,44`
- Modify: `apps/admin/lib/banners.ts:3`
- Test: `packages/core/src/banners.test.ts`

**Interfaces:**
- Produces: `BannerType = "principal" | "mini" | "categoria" | "duplo"`; `getBanners(channel, "duplo")`.

- [ ] **Step 1: Write the failing test** — no fim de `packages/core/src/banners.test.ts` (o arquivo já monta mocks do Supabase; siga o mesmo padrão do teste de `"mini"` existente nele). Adicione um teste de tipo que falha na checagem do TypeScript:

```ts
import type { BannerType } from "./banners";

describe("BannerType", () => {
  it("inclui o banner duplo da home", () => {
    const tipos: BannerType[] = ["principal", "mini", "categoria", "duplo"];
    expect(tipos).toContain("duplo");
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @mypet/core exec tsc --noEmit -p .`
Expected: FAIL — `Type '"duplo"' is not assignable to type 'BannerType'`.

- [ ] **Step 3: Implement**

`packages/core/src/banners.ts` linha 5:

```ts
export type BannerType = "principal" | "mini" | "categoria" | "duplo";
```

`supabase/migrations/20261208120000_banners_tipo_duplo.sql`:

```sql
-- Banner duplo da home da Distribuidora Pet Shop (dois banners lado a lado em carrossel).
alter table public.banners drop constraint if exists banners_type_check;
alter table public.banners
  add constraint banners_type_check
  check (type = any (array['principal'::text, 'mini'::text, 'categoria'::text, 'duplo'::text]));
```

`apps/admin/app/(dashboard)/marketing/banners/actions.ts` linha 10:

```ts
  type: z.enum(["principal", "mini", "categoria", "duplo"]),
```

`apps/admin/lib/banners.ts` linha 3 e `banners-client.tsx` linhas 10 e 27: troque `"principal" | "mini" | "categoria"` por `"principal" | "mini" | "categoria" | "duplo"`. Em `banners-client.tsx`, depois de `<option value="categoria">Categoria</option>`, adicione:

```tsx
              <option value="duplo">Duplo (home da Distribuidora Pet Shop)</option>
```

- [ ] **Step 4: Aplicar a migration no hub_catalogo**

Use a ferramenta `apply_migration` do Supabase (projeto `hsguyfiyqpuligijcjlw`, nome `banners_tipo_duplo`) com o SQL acima. Confira:

```sql
select pg_get_constraintdef(oid) from pg_constraint where conname = 'banners_type_check';
```

Expected: `CHECK ((type = ANY (ARRAY['principal'::text, 'mini'::text, 'categoria'::text, 'duplo'::text])))`

- [ ] **Step 5: Run to verify it passes**

Run: `pnpm --filter @mypet/core exec tsc --noEmit -p . && pnpm --filter @mypet/core exec vitest run src/banners.test.ts && pnpm --filter admin exec tsc --noEmit`
Expected: PASS, sem erros de tipo.

- [ ] **Step 6: Commit**

```bash
git add supabase/migrations/20261208120000_banners_tipo_duplo.sql packages/core/src/banners.ts packages/core/src/banners.test.ts "apps/admin/app/(dashboard)/marketing/banners/actions.ts" "apps/admin/app/(dashboard)/marketing/banners/banners-client.tsx" apps/admin/lib/banners.ts
git commit -m "feat(banners): tipo duplo para a home da Distribuidora Pet Shop

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Site no core + esqueleto do app (configs, identidade, empresa)

**Files:**
- Modify: `packages/core/src/features.ts`, `packages/core/src/features.test.ts`
- Create: `apps/distribuidorapetshop/package.json`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `vitest.config.ts`, `vitest.setup.ts`, `vercel.json`, `client.config.ts`, `public/placeholder-produto.svg`, `.env.example`
- Create: `apps/distribuidorapetshop/lib/empresa.ts`, `lib/empresa.test.ts`, `lib/cores.test.ts`
- Create: `apps/distribuidorapetshop/app/layout.tsx`, `app/globals.css`, `app/page.tsx`
- Modify: `package.json` (raiz: scripts)

**Interfaces:**
- Produces:
  - `SITES.distribuidoraPetshop.features = { commerce: "cart", checkout: "whatsapp", productUrl: "slug" }`
  - `clientConfig` (`@/client.config`): `name`, `domain`, `catalogChannel: "distribuidora"`, `palette`, `retail: RETAIL`
  - `EMPRESA: Empresa`, `RETAIL: RetailConfig`, `CONTATO_PENDENTE: boolean`, `cepFormatado(cep)`, `ruaEmLinha(endereco)`, `enderecoEmLinha(endereco)` (`@/lib/empresa`)
  - Classes Tailwind do tema: `marca`, `marca-escuro`, `marca-claro`, `destaque`, `destaque-escuro`, `destaque-claro`, `oferta`, `fundo`, `texto`, `texto-suave`, `borda` (ex.: `bg-marca`, `text-destaque`, `border-borda`)

- [ ] **Step 1: Conferir cores e fonte da loja atual (MKX)**

```bash
D="$(mktemp -d)"; cd "$D"
curl -sL https://www.distribuidorapetshop.com.br/ -o home.html
grep -oE 'href="[^"]+\.css[^"]*"' home.html
# para cada CSS listado (troque <URL_CSS>):
curl -sL "<URL_CSS>" -o loja.css
grep -oiE '#[0-9a-f]{6}\b' loja.css | tr 'A-F' 'a-f' | sort | uniq -c | sort -rn | head -15
grep -oiE 'font-family:[^;}]+' loja.css | sort | uniq -c | sort -rn | head -5
```

Anote: o azul dos botões "COMPRAR" e do rodapé (→ `marca`), o vermelho-rosado da faixa do topo e dos preços (→ `destaque`), o laranja do selo de % (→ `oferta`) e a fonte principal. Os valores abaixo são o ponto de partida tirado do print; **troque-os pelos valores achados** nos passos seguintes (em `globals.css` e em `client.config.ts`, os dois arquivos precisam bater, e o teste `cores.test.ts` confere). Se a fonte for do Google Fonts, use-a no `layout.tsx` no lugar de `Hind`; se não for, mantenha `Hind`.

- [ ] **Step 2: Site no core (teste primeiro)**

Em `packages/core/src/features.test.ts`, troque a lista esperada de ids:

```ts
    expect(ids).toEqual(["azpetshop", "distribuidora", "distribuidoraInstagram", "distribuidoraPetshop", "madpet", "mypet"]);
```

Run: `pnpm --filter @mypet/core exec vitest run src/features.test.ts`
Expected: FAIL (falta `distribuidoraPetshop`).

Em `packages/core/src/features.ts`:

```ts
export type SiteId = "mypet" | "distribuidora" | "madpet" | "azpetshop" | "distribuidoraInstagram" | "distribuidoraPetshop";
```

e, dentro de `SITES`, depois de `distribuidoraInstagram: {...},`:

```ts
  distribuidoraPetshop: {
    name: "Distribuidora Pet Shop",
    // "whatsapp" até as credenciais de produção do Asaas e do Melhor Envio; depois "ambos".
    features: { commerce: "cart", checkout: "whatsapp", productUrl: "slug" },
  },
```

Run: `pnpm --filter @mypet/core exec vitest run src/features.test.ts`
Expected: PASS.

- [ ] **Step 3: Arquivos de configuração do app**

`apps/distribuidorapetshop/package.json`:

```json
{
  "name": "distribuidorapetshop",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev -p 4107",
    "build": "next build",
    "start": "next start",
    "test": "vitest run"
  },
  "dependencies": {
    "@mypet/core": "workspace:*",
    "@supabase/ssr": "^0.8.0",
    "next": "16.3.8",
    "nodemailer": "^10.1.2",
    "react": "19.2.4",
    "react-dom": "19.2.4"
  },
  "devDependencies": {
    "@tailwindcss/postcss": "^4",
    "@testing-library/jest-dom": "^6.9.1",
    "@testing-library/react": "^16.3.3",
    "@types/node": "^20",
    "@types/nodemailer": "^8.0.2",
    "@types/react": "^19",
    "@types/react-dom": "^19",
    "@vitejs/plugin-react": "^5.2.0",
    "jsdom": "^25.0.1",
    "tailwindcss": "^4",
    "typescript": "^5",
    "vitest": "^4.1.10"
  }
}
```

Copie sem alteração do azpetshop:

```bash
cd /c/Projetos/mypet-landing
mkdir -p apps/distribuidorapetshop/public apps/distribuidorapetshop/lib apps/distribuidorapetshop/app
cp apps/azpetshop/tsconfig.json apps/azpetshop/postcss.config.mjs apps/azpetshop/vitest.config.ts apps/azpetshop/vitest.setup.ts apps/azpetshop/vercel.json apps/distribuidorapetshop/
cp apps/distribuidora/public/placeholder-produto.svg apps/distribuidorapetshop/public/
cp apps/azpetshop/.env.example apps/distribuidorapetshop/.env.example
cp apps/azpetshop/.env.local apps/distribuidorapetshop/.env.local
```

O `.env.local` precisa também de `SUPABASE_SERVICE_ROLE_KEY` (sem ela os preços vêm vazios e a vitrine fica vazia) e, para o checkout local, das variáveis de `lib/checkout-env.ts` (Tarefa 15). Peça ao Fábio para completar; não invente valores.

`apps/distribuidorapetshop/next.config.ts`:

```ts
import type { NextConfig } from "next";
import { CONTATO_PENDENTE } from "./lib/empresa";

// Trava de publicação: e-mail e WhatsApp da loja ainda não confirmados.
if (process.env.VERCEL_ENV === "production" && CONTATO_PENDENTE) {
  throw new Error(
    "Publicação em produção bloqueada: confirme o e-mail e o WhatsApp da Distribuidora Pet Shop em lib/empresa.ts e troque CONTATO_PENDENTE para false.",
  );
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Com cacheComponents o Next manda title/description/canonical no fim do <body>.
  // Robôs que não executam JS (IA) recebem o metadata bloqueante, no <head>.
  // Lista padrão do Next (16.3) repetida porque a opção a substitui.
  htmlLimitedBots: new RegExp(
    [
      "[\\w-]+-Google|Google-[\\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight",
      "GPTBot|ChatGPT-User|OAI-SearchBot|ClaudeBot|Claude-User|Claude-SearchBot|anthropic-ai|PerplexityBot|Perplexity-User|meta-externalagent|Amazonbot|CCBot|TelegramBot",
    ].join("|"),
    "i",
  ),
  transpilePackages: ["@mypet/core"],
  images: {
    remotePatterns: [{ protocol: "https", hostname: "imagedelivery.net" }],
  },
  // A barra final é tirada no proxy.ts (URLs antigas da MKX terminam em "/").
  skipTrailingSlashRedirect: true,
};

export default nextConfig;
```

- [ ] **Step 4: Empresa (teste primeiro)** — `apps/distribuidorapetshop/lib/empresa.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { isValidCnpj } from "@mypet/core/br-validation";
import { installmentLabel } from "@mypet/core/retail";
import { EMPRESA, RETAIL, enderecoEmLinha } from "./empresa";

describe("empresa", () => {
  it("CNPJ da DPZ Commerce é válido", () => {
    expect(isValidCnpj(EMPRESA.cnpj)).toBe(true);
  });

  it("parcela em até 3x sem juros, mínimo R$ 40 por parcela", () => {
    expect(RETAIL.installments).toEqual({ max: 3, minInstallment: 40 });
    expect(installmentLabel(120, RETAIL.installments)).toMatch(/até 3x de R\$\s40,00 sem juros/);
    expect(installmentLabel(100, RETAIL.installments)).toMatch(/até 2x de R\$\s50,00 sem juros/);
    expect(installmentLabel(79.9, RETAIL.installments)).toBeNull();
  });

  it("endereço em uma linha", () => {
    expect(enderecoEmLinha(EMPRESA.endereco)).toBe("Rua Alencar Araripe, 212, Andar 3 — Sacomã, São Paulo/SP — CEP 04253-000");
  });
});
```

Run: `pnpm install && pnpm --filter distribuidorapetshop test`
Expected: FAIL — `Failed to resolve import "./empresa"`.

`apps/distribuidorapetshop/lib/empresa.ts`:

```ts
import type { RetailConfig } from "@mypet/core/retail";

export type Empresa = {
  razaoSocial: string;
  nomeFantasia: string;
  /** Só dígitos. */
  cnpj: string;
  endereco: {
    logradouro: string;
    numero: string;
    complemento: string;
    bairro: string;
    cidade: string;
    uf: string;
    /** Só dígitos. */
    cep: string;
  };
  email: string;
  /** Só dígitos, com DDI 55. */
  whatsapp: string;
  horario: string;
};

// Trava de publicação: enquanto true, o build de produção na Vercel falha (next.config.ts).
// Falta o Fábio confirmar o e-mail e o WhatsApp da Distribuidora (os abaixo são provisórios).
export const CONTATO_PENDENTE = true;

// Mesma empresa da AZ Pet Shop (DPZ Commerce, dados conferidos em 2026-11-09).
export const EMPRESA: Empresa = {
  razaoSocial: "DPZ Commerce Ltda",
  nomeFantasia: "Distribuidora Pet Shop",
  cnpj: "67145989000100",
  endereco: {
    logradouro: "Rua Alencar Araripe",
    numero: "212",
    complemento: "Andar 3",
    bairro: "Sacomã",
    cidade: "São Paulo",
    uf: "SP",
    cep: "04253000",
  },
  email: "contato@distribuidorapetshop.com.br",
  whatsapp: "5511940091284",
  horario: "Segunda a sexta, das 8h às 17h",
};

export function cepFormatado(cep: string): string {
  return `${cep.slice(0, 5)}-${cep.slice(5)}`;
}

export function ruaEmLinha(e: Empresa["endereco"]): string {
  return [e.logradouro, e.numero, e.complemento].filter(Boolean).join(", ");
}

export function enderecoEmLinha(e: Empresa["endereco"]): string {
  return `${ruaEmLinha(e)} — ${e.bairro}, ${e.cidade}/${e.uf} — CEP ${cepFormatado(e.cep)}`;
}

export const RETAIL: RetailConfig = {
  installments: { max: 3, minInstallment: 40 },
  consultWhatsApp: EMPRESA.whatsapp,
};
```

Run: `pnpm --filter distribuidorapetshop test`
Expected: PASS (3 testes).

- [ ] **Step 5: Identidade (teste primeiro)** — `apps/distribuidorapetshop/lib/cores.test.ts`

```ts
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { clientConfig } from "@/client.config";

const css = readFileSync(fileURLToPath(new URL("../app/globals.css", import.meta.url)), "utf8");

describe("identidade", () => {
  it("o tema do Tailwind usa as mesmas cores da paleta do core", () => {
    const p = clientConfig.palette;
    expect(css).toContain(`--color-marca: ${p.navy};`);
    expect(css).toContain(`--color-marca-escuro: ${p.navyDark};`);
    expect(css).toContain(`--color-marca-claro: ${p.navyLight};`);
    expect(css).toContain(`--color-destaque: ${p.pink};`);
    expect(css).toContain(`--color-destaque-escuro: ${p.pinkDark};`);
    expect(css).toContain(`--color-destaque-claro: ${p.pinkLight};`);
    expect(css).toContain(`--color-oferta: ${p.cyan};`);
  });

  it("loja da Distribuidora no canal distribuidora com regra de 3x", () => {
    expect(clientConfig.catalogChannel).toBe("distribuidora");
    expect(clientConfig.retail?.installments).toEqual({ max: 3, minInstallment: 40 });
  });
});
```

Run: `pnpm --filter distribuidorapetshop test`
Expected: FAIL — `Failed to resolve import "@/client.config"`.

`apps/distribuidorapetshop/client.config.ts` (hex em minúsculas, os mesmos de `globals.css`):

```ts
import type { ClientConfig } from "@mypet/core/theme";
import { SITES } from "@mypet/core/features";
import { RETAIL } from "@/lib/empresa";

// Identidade da loja atual (MKX), conferida no CSS da loja.
// Slots do core: pink* = vermelho-rosado (preço, ação, seleção); navy* = azul da marca;
// cyan* = laranja do selo de desconto. Os mesmos valores estão em app/globals.css (@theme).
export const clientConfig: ClientConfig = {
  name: "Distribuidora Pet Shop",
  tagline: "Produtos para revenda com mais giro para o seu pet shop",
  domain: "www.distribuidorapetshop.com.br",
  catalogChannel: "distribuidora",
  palette: {
    pink: "#cc2b4e",
    pinkDark: "#a8203d",
    pinkLight: "#fce8ec",
    cyan: "#f26b1d",
    cyanDark: "#c9520f",
    cyanLight: "#feeee4",
    navy: "#0a5a9c",
    navyDark: "#07467a",
    navyLight: "#e7f0f8",
    orange: "#f26b1d",
    green: "#1e9f5c",
    white: "#ffffff",
    gray50: "#f4f4f4",
    gray100: "#ececec",
    gray200: "#e3e3e3",
    gray400: "#a3a3a3",
    gray600: "#6b6b6b",
    gray800: "#333333",
  },
  logo: { emoji: "🐾" },
  features: SITES.distribuidoraPetshop.features,
  priceEyebrow: "",
  retail: RETAIL,
};
```

`apps/distribuidorapetshop/app/globals.css`:

```css
@import "tailwindcss";

@theme {
  --color-marca: #0a5a9c;
  --color-marca-escuro: #07467a;
  --color-marca-claro: #e7f0f8;
  --color-destaque: #cc2b4e;
  --color-destaque-escuro: #a8203d;
  --color-destaque-claro: #fce8ec;
  --color-oferta: #f26b1d;
  --color-fundo: #f4f4f4;
  --color-texto: #333333;
  --color-texto-suave: #6b6b6b;
  --color-borda: #e3e3e3;
  --font-sans: var(--font-principal), system-ui, sans-serif;
}

html {
  scroll-behavior: smooth;
}

/* Carrosséis: rolagem lateral sem barra visível. */
.sem-barra {
  scrollbar-width: none;
}
.sem-barra::-webkit-scrollbar {
  display: none;
}
```

`apps/distribuidorapetshop/app/layout.tsx`:

```tsx
import type { Metadata, Viewport } from "next";
import { Hind } from "next/font/google";
import { ClientConfigProvider } from "@mypet/core/theme";
import { CartProvider } from "@mypet/core/components/cart-provider";
import { organizationJsonLd, jsonLdScript } from "@mypet/core/seo";
import { clientConfig } from "@/client.config";
import { EMPRESA, cepFormatado, ruaEmLinha } from "@/lib/empresa";
import "./globals.css";

const fonte = Hind({ variable: "--font-principal", subsets: ["latin"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  metadataBase: new URL(`https://${clientConfig.domain}`),
  title: {
    default: `${clientConfig.name} — produtos para revenda em pet shops`,
    template: `%s | ${clientConfig.name}`,
  },
  description:
    "Coleiras, peitorais, roupas, camas e acessórios para revenda. Abasteça seu pet shop com entrega para todo o Brasil e até 3x sem juros.",
};

export const viewport: Viewport = { themeColor: clientConfig.palette.navy };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={fonte.variable}>
      <body className="min-h-screen bg-fundo font-sans text-texto antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLdScript(
              organizationJsonLd(clientConfig, {
                legalName: EMPRESA.razaoSocial,
                taxID: EMPRESA.cnpj,
                email: EMPRESA.email,
                telephone: `+${EMPRESA.whatsapp}`,
                address: {
                  streetAddress: ruaEmLinha(EMPRESA.endereco),
                  addressLocality: EMPRESA.endereco.cidade,
                  addressRegion: EMPRESA.endereco.uf,
                  postalCode: cepFormatado(EMPRESA.endereco.cep),
                },
              }),
            ),
          }}
        />
        <ClientConfigProvider config={clientConfig}>
          <CartProvider storageKey="distribuidorapetshop_cart">{children}</CartProvider>
        </ClientConfigProvider>
      </body>
    </html>
  );
}
```

`apps/distribuidorapetshop/app/page.tsx` (provisório; a home de verdade é a Tarefa 11):

```tsx
export default function Home() {
  return (
    <main className="mx-auto max-w-6xl p-8">
      <h1 className="text-2xl font-bold text-marca">Distribuidora Pet Shop</h1>
    </main>
  );
}
```

Na raiz, `package.json` → `"scripts"`: adicione `"dev:distribuidorapetshop": "pnpm --filter distribuidorapetshop dev",` e troque o `"test"` por:

```json
    "test": "pnpm --filter @mypet/core test && pnpm --filter azpetshop test && pnpm --filter zemann test && pnpm --filter distribuidorapetshop test",
```

- [ ] **Step 6: Run to verify it passes**

Run: `pnpm install && pnpm --filter distribuidorapetshop test && pnpm --filter distribuidorapetshop exec tsc --noEmit && pnpm --filter distribuidorapetshop build`
Expected: testes PASS, tsc sem erros, build conclui ("Compiled successfully"). Se o build reclamar de `AGENTS.md`/`CLAUDE.md` gerados pelo `next dev`, ignore: são criados automaticamente.

- [ ] **Step 7: Commit**

```bash
git add packages/core/src/features.ts packages/core/src/features.test.ts apps/distribuidorapetshop package.json pnpm-lock.yaml
git reset apps/distribuidorapetshop/.env.local
git commit -m "feat(distribuidorapetshop): esqueleto do app, identidade e dados da empresa

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

Confira com `git show --stat HEAD` que `.env.local` **não** entrou no commit.

---

### Task 7: Vitrine — lista de produtos da loja

**Files:**
- Create: `apps/distribuidorapetshop/lib/vitrine.ts`
- Create: `apps/distribuidorapetshop/lib/vitrine.test.ts`
- Create: `apps/distribuidorapetshop/lib/vitrine-server.ts`

**Interfaces:**
- Consumes: `effectivePrice`, `discountPercent`, `ChannelPriceRow` (Task 1); `inStockFromQty` (`@mypet/core/retail`); `nomeLegivel` (`@mypet/core/seo`); `PLACEHOLDER_IMAGE` (`@mypet/core/catalog-utils`).
- Produces:
  - `type ItemVitrine = { id: string; nome: string; marca: string | null; slug: string; img: string; categoriaId: string | null; preco: number; precoDe: number | null; descontoPct: number | null; emEstoque: boolean; temVariacoes: boolean }`
  - `montarItens(linhas: LinhaProduto[], variantes: LinhaVariante[]): ItemVitrine[]` (ordenado por nome)
  - `getVitrine(): Promise<ItemVitrine[]>` (cache `catalog`)

Regras: entra só produto simples ou produto-pai, vinculado ao canal, com slug e com preço vendável (o pai usa a variação mais barata com preço; está "em estoque" se alguma variação estiver). Nome = `title` do canal ou o nome do cadastro sem caixa alta.

- [ ] **Step 1: Write the failing test** — `apps/distribuidorapetshop/lib/vitrine.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { montarItens, type LinhaProduto, type LinhaVariante } from "./vitrine";

const linha = (over: Partial<LinhaProduto>): LinhaProduto => ({
  id: "p1",
  name: "PEITORAL SEDA P",
  brand: "Distribuidora",
  category_id: "c1",
  stock_qty: 5,
  product_role: "simple",
  product_assets: [{ url: "https://imagedelivery.net/x/p1/public", type: "main_image" }],
  product_channel_prices: [{ channel: "distribuidora", sale_price: 50, promo_price: null }],
  product_channel_links: [{ slug: "peitoral-seda-p", title: null }],
  ...over,
});

const variante = (pai: string, preco: number | null, estoque: number | null, promo: number | null = null): LinhaVariante => ({
  parent_product_id: pai,
  stock_qty: estoque,
  product_channel_prices: preco === null ? [] : [{ channel: "distribuidora", sale_price: preco, promo_price: promo }],
});

describe("montarItens", () => {
  it("produto simples com preço vira item", () => {
    const [item] = montarItens([linha({})], []);
    expect(item).toEqual({
      id: "p1",
      nome: "Peitoral Seda P",
      marca: "Distribuidora",
      slug: "peitoral-seda-p",
      img: "https://imagedelivery.net/x/p1/public",
      categoriaId: "c1",
      preco: 50,
      precoDe: null,
      descontoPct: null,
      emEstoque: true,
      temVariacoes: false,
    });
  });

  it("usa o título do canal quando existe e a promoção válida", () => {
    const [item] = montarItens(
      [linha({ product_channel_links: { slug: "peitoral", title: "Peitoral Seda para Revenda" }, product_channel_prices: [{ channel: "distribuidora", sale_price: 50, promo_price: 40 }] })],
      [],
    );
    expect(item.nome).toBe("Peitoral Seda para Revenda");
    expect(item).toMatchObject({ preco: 40, precoDe: 50, descontoPct: 20 });
  });

  it("descarta sem preço vendável ou sem slug", () => {
    const itens = montarItens(
      [
        linha({ id: "a", product_channel_prices: [] }),
        linha({ id: "b", product_channel_links: [{ slug: null, title: null }] }),
      ],
      [],
    );
    expect(itens).toEqual([]);
  });

  it("estoque zero marca indisponível; estoque nulo conta como disponível", () => {
    const itens = montarItens([linha({ id: "a", name: "A", stock_qty: 0 }), linha({ id: "b", name: "B", stock_qty: null })], []);
    expect(itens.map((i) => [i.id, i.emEstoque])).toEqual([["a", false], ["b", true]]);
  });

  it("produto-pai usa a variação mais barata e fica disponível se alguma tiver estoque", () => {
    const [item] = montarItens(
      [linha({ id: "pai", product_role: "parent", product_channel_prices: [] })],
      [variante("pai", 30, 0), variante("pai", 25, 0, 20), variante("pai", 40, 3), variante("pai", null, 9)],
    );
    expect(item).toMatchObject({ id: "pai", preco: 20, precoDe: 25, descontoPct: 20, emEstoque: true, temVariacoes: true });
  });

  it("produto-pai sem variação com preço fica de fora", () => {
    expect(montarItens([linha({ id: "pai", product_role: "parent" })], [variante("pai", null, 3)])).toEqual([]);
  });

  it("sem foto usa o placeholder e ordena por nome", () => {
    const itens = montarItens([linha({ id: "z", name: "ZEBRA", product_assets: [] }), linha({ id: "a", name: "ABELHA" })], []);
    expect(itens.map((i) => i.id)).toEqual(["a", "z"]);
    expect(itens[1].img).toBe("/placeholder-produto.svg");
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter distribuidorapetshop exec vitest run lib/vitrine.test.ts`
Expected: FAIL — `Failed to resolve import "./vitrine"`.

- [ ] **Step 3: Write minimal implementation** — `apps/distribuidorapetshop/lib/vitrine.ts`

```ts
import { discountPercent, effectivePrice, type ChannelPriceRow } from "@mypet/core/channel-price";
import { PLACEHOLDER_IMAGE } from "@mypet/core/catalog-utils";
import { inStockFromQty } from "@mypet/core/retail";
import { nomeLegivel } from "@mypet/core/seo";

export type LinhaPreco = ChannelPriceRow & { channel: string | null };
type Vinculo = { slug: string | null; title: string | null };

/** Linha de `products` da consulta da vitrine (preço e vínculo já filtrados pelo canal). */
export type LinhaProduto = {
  id: string;
  name: string;
  brand: string | null;
  category_id: string | null;
  stock_qty: number | null;
  product_role: string | null;
  product_assets: { url: string; type: string }[] | null;
  product_channel_prices: LinhaPreco[] | null;
  product_channel_links: Vinculo[] | Vinculo | null;
};

export type LinhaVariante = {
  parent_product_id: string | null;
  stock_qty: number | null;
  product_channel_prices: LinhaPreco[] | null;
};

export type ItemVitrine = {
  id: string;
  nome: string;
  marca: string | null;
  slug: string;
  img: string;
  categoriaId: string | null;
  /** Preço cobrado (promoção válida ou preço de venda). */
  preco: number;
  /** Preço "de", só quando há promoção válida. */
  precoDe: number | null;
  descontoPct: number | null;
  emEstoque: boolean;
  /** Produto-pai: a escolha da variação acontece na página do produto. */
  temVariacoes: boolean;
};

type Resumo = { preco: number; precoDe: number | null; emEstoque: boolean };

const vinculo = (v: LinhaProduto["product_channel_links"]): Vinculo | null => (Array.isArray(v) ? (v[0] ?? null) : v);
const disponivel = (qty: number | null) => inStockFromQty(qty) !== false;

/** Por produto-pai: a variação mais barata com preço (e o "de" dela) e se alguma tem estoque. */
export function resumirVariantes(variantes: LinhaVariante[]): Map<string, Resumo> {
  const porPai = new Map<string, Resumo>();
  for (const v of variantes) {
    if (!v.parent_product_id) continue;
    const ef = effectivePrice(v.product_channel_prices?.[0] ?? null);
    if (!ef) continue;
    const estoque = disponivel(v.stock_qty);
    const atual = porPai.get(v.parent_product_id);
    if (!atual) {
      porPai.set(v.parent_product_id, { preco: ef.price, precoDe: ef.listPrice, emEstoque: estoque });
      continue;
    }
    const maisBarata = ef.price < atual.preco;
    porPai.set(v.parent_product_id, {
      preco: maisBarata ? ef.price : atual.preco,
      precoDe: maisBarata ? ef.listPrice : atual.precoDe,
      emEstoque: atual.emEstoque || estoque,
    });
  }
  return porPai;
}

export function montarItens(linhas: LinhaProduto[], variantes: LinhaVariante[]): ItemVitrine[] {
  const resumo = resumirVariantes(variantes);
  const itens: ItemVitrine[] = [];
  for (const l of linhas) {
    const v = vinculo(l.product_channel_links);
    if (!v?.slug) continue;
    const pai = l.product_role === "parent";
    let preco: Resumo | null;
    if (pai) {
      preco = resumo.get(l.id) ?? null;
    } else {
      const ef = effectivePrice(l.product_channel_prices?.[0] ?? null);
      preco = ef ? { preco: ef.price, precoDe: ef.listPrice, emEstoque: disponivel(l.stock_qty) } : null;
    }
    if (!preco) continue;
    itens.push({
      id: l.id,
      nome: v.title?.trim() || nomeLegivel(l.name),
      marca: l.brand?.trim() || null,
      slug: v.slug,
      img: l.product_assets?.find((a) => a.type === "main_image")?.url ?? PLACEHOLDER_IMAGE,
      categoriaId: l.category_id,
      preco: preco.preco,
      precoDe: preco.precoDe,
      descontoPct: discountPercent(preco.preco, preco.precoDe),
      emEstoque: preco.emEstoque,
      temVariacoes: pai,
    });
  }
  return itens.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}
```

Se `nomeLegivel("PEITORAL SEDA P")` devolver algo diferente de `"Peitoral Seda P"`, ajuste **o valor esperado no teste** para o que o core devolve (a regra de capitalização é do core, não desta tarefa).

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter distribuidorapetshop exec vitest run lib/vitrine.test.ts`
Expected: PASS (7 testes).

- [ ] **Step 5: Consulta cacheada** — `apps/distribuidorapetshop/lib/vitrine-server.ts`

```ts
import { cacheLife, cacheTag } from "next/cache";
import { getCatalogClient } from "@mypet/core/supabase";
import { clientConfig } from "@/client.config";
import { montarItens, type ItemVitrine, type LinhaProduto, type LinhaVariante } from "./vitrine";

const CANAL = clientConfig.catalogChannel;
const SELECT_PRODUTOS =
  "id, name, brand, category_id, stock_qty, product_role, product_assets(url, type), product_channel_prices(channel, sale_price, promo_price), product_channel_links!inner(channel, slug, title)";
const SELECT_VARIANTES =
  "parent_product_id, stock_qty, product_channel_prices(channel, sale_price, promo_price), product_channel_links!inner(channel)";
const PAGINA = 1000;
const LOTE_PAIS = 100;

/**
 * Todos os produtos vendáveis da loja, numa consulta só (são centenas, não milhares).
 * Erro de banco lança exceção: assim o resultado ruim não fica no cache.
 */
export async function getVitrine(): Promise<ItemVitrine[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");
  const supabase = getCatalogClient();

  const linhas: LinhaProduto[] = [];
  for (let de = 0; ; de += PAGINA) {
    const { data, error } = await supabase
      .from("products")
      .select(SELECT_PRODUTOS)
      .eq("status", "active")
      .neq("product_role", "variant")
      .eq("product_channel_links.channel", CANAL)
      .eq("product_channel_prices.channel", CANAL)
      .order("name", { ascending: true })
      .range(de, de + PAGINA - 1);
    if (error) throw new Error(`[vitrine] produtos: ${error.message}`);
    const lote = (data ?? []) as unknown as LinhaProduto[];
    linhas.push(...lote);
    if (lote.length < PAGINA) break;
  }

  const pais = linhas.filter((l) => l.product_role === "parent").map((l) => l.id);
  const variantes: LinhaVariante[] = [];
  for (let i = 0; i < pais.length; i += LOTE_PAIS) {
    const { data, error } = await supabase
      .from("products")
      .select(SELECT_VARIANTES)
      .eq("status", "active")
      .eq("product_role", "variant")
      .in("parent_product_id", pais.slice(i, i + LOTE_PAIS))
      .eq("product_channel_links.channel", CANAL)
      .eq("product_channel_prices.channel", CANAL);
    if (error) throw new Error(`[vitrine] variações: ${error.message}`);
    variantes.push(...((data ?? []) as unknown as LinhaVariante[]));
  }

  return montarItens(linhas, variantes);
}
```

- [ ] **Step 6: Conferir contra o banco**

Run: `pnpm --filter distribuidorapetshop exec tsc --noEmit`
Expected: sem erros.

Rode no Supabase (`hsguyfiyqpuligijcjlw`) para saber quantos itens a vitrine deve ter (simples com preço + pais vinculados com alguma variação com preço):

```sql
select count(*) from products p
join product_channel_links l on l.product_id = p.id and l.channel = 'distribuidora' and l.slug is not null
where p.status = 'active' and p.product_role <> 'variant'
  and (
    exists (select 1 from product_channel_prices c where c.product_id = p.id and c.channel = 'distribuidora' and c.sale_price > 0)
    or exists (select 1 from products v join product_channel_prices c on c.product_id = v.id and c.channel = 'distribuidora' and c.sale_price > 0
               join product_channel_links lv on lv.product_id = v.id and lv.channel = 'distribuidora'
               where v.parent_product_id = p.id and v.status = 'active')
  );
```

Anote o número; ele é conferido na tela na Tarefa 12.

- [ ] **Step 7: Commit**

```bash
git add apps/distribuidorapetshop/lib/vitrine.ts apps/distribuidorapetshop/lib/vitrine.test.ts apps/distribuidorapetshop/lib/vitrine-server.ts
git commit -m "feat(distribuidorapetshop): vitrine com preço promocional e variações

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Listagem — filtros, busca, ordenação, facetas e paginação (funções puras)

**Files:**
- Create: `apps/distribuidorapetshop/lib/listagem.ts`
- Create: `apps/distribuidorapetshop/lib/listagem.test.ts`

**Interfaces:**
- Consumes: `ItemVitrine` (Task 7).
- Produces:
  - `type Ordem = "relevancia" | "menor-preco" | "maior-preco" | "maior-desconto" | "a-z"`
  - `ORDENS: { id: Ordem; rotulo: string }[]`
  - `FAIXAS: { id: string; rotulo: string; min: number; max: number }[]`
  - `type Filtros = { marcas: string[]; faixa: string | null; oferta: boolean; estoque: boolean; ordem: Ordem; pagina: number }`
  - `type ParamsBusca = Record<string, string | string[] | undefined>`
  - `POR_PAGINA = 24`
  - `lerFiltros(sp: ParamsBusca): Filtros`
  - `temFiltro(f: Filtros): boolean` (marca, faixa, oferta ou estoque; ordem e página não contam)
  - `buscar(itens: ItemVitrine[], termo: string): ItemVitrine[]`
  - `aplicarFiltros(itens: ItemVitrine[], f: Filtros): ItemVitrine[]`
  - `ordenar(itens: ItemVitrine[], ordem: Ordem): ItemVitrine[]`
  - `facetas(itens: ItemVitrine[]): { marcas: { nome: string; qtd: number }[]; faixas: { id: string; rotulo: string; qtd: number }[]; oferta: number; estoque: number }`
  - `paginar<T>(itens: T[], pagina: number, porPagina?: number): { itens: T[]; pagina: number; totalPaginas: number; total: number }`
  - `hrefListagem(base: string, f: Filtros, mudar: Partial<Filtros>, extra?: Record<string, string>): string` — muda filtros; qualquer mudança que não seja `pagina` volta para a página 1; omite valores padrão.

- [ ] **Step 1: Write the failing test** — `apps/distribuidorapetshop/lib/listagem.test.ts`

```ts
import { describe, expect, it } from "vitest";
import type { ItemVitrine } from "./vitrine";
import { aplicarFiltros, buscar, facetas, hrefListagem, lerFiltros, ordenar, paginar, temFiltro, type Filtros } from "./listagem";

const item = (over: Partial<ItemVitrine>): ItemVitrine => ({
  id: "x", nome: "Item", marca: "Marca A", slug: "item", img: "/i.jpg", categoriaId: "c1",
  preco: 10, precoDe: null, descontoPct: null, emEstoque: true, temVariacoes: false, ...over,
});

const ITENS = [
  item({ id: "1", nome: "Peitoral Seda", marca: "Marca A", preco: 29.9 }),
  item({ id: "2", nome: "Coleira Nylon", marca: "Marca B", preco: 5.79, emEstoque: false }),
  item({ id: "3", nome: "Kit Peitoral Premium", marca: "Marca A", preco: 299, precoDe: 349, descontoPct: 14 }),
  item({ id: "4", nome: "Cama Europa", marca: null, preco: 127.42, precoDe: 149.9, descontoPct: 15 }),
];

const PADRAO: Filtros = { marcas: [], faixa: null, oferta: false, estoque: false, ordem: "relevancia", pagina: 1 };

describe("lerFiltros", () => {
  it("valores padrão", () => {
    expect(lerFiltros({})).toEqual(PADRAO);
  });
  it("lê marca repetida, faixa, oferta, estoque, ordem e página; ignora lixo", () => {
    expect(lerFiltros({ marca: ["Marca A", "Marca B"], faixa: "50-100", oferta: "1", estoque: "1", ordem: "menor-preco", page: "3" }))
      .toEqual({ marcas: ["Marca A", "Marca B"], faixa: "50-100", oferta: true, estoque: true, ordem: "menor-preco", pagina: 3 });
    expect(lerFiltros({ faixa: "xyz", ordem: "aleatoria", page: "-2" })).toEqual(PADRAO);
  });
  it("temFiltro ignora ordem e página", () => {
    expect(temFiltro({ ...PADRAO, ordem: "a-z", pagina: 2 })).toBe(false);
    expect(temFiltro({ ...PADRAO, oferta: true })).toBe(true);
  });
});

describe("buscar", () => {
  it("sem acento, sem caixa, todos os termos, em nome e marca", () => {
    expect(buscar(ITENS, "peitoral").map((i) => i.id)).toEqual(["1", "3"]);
    expect(buscar(ITENS, "PEITORAL marca a").map((i) => i.id)).toEqual(["1", "3"]);
    expect(buscar(ITENS, "cama européia")).toEqual([]);
    expect(buscar(ITENS, "  ")).toEqual(ITENS);
  });
});

describe("aplicarFiltros", () => {
  it("marca, faixa, oferta e estoque se somam", () => {
    expect(aplicarFiltros(ITENS, { ...PADRAO, marcas: ["Marca A"] }).map((i) => i.id)).toEqual(["1", "3"]);
    expect(aplicarFiltros(ITENS, { ...PADRAO, faixa: "100-300" }).map((i) => i.id)).toEqual(["3", "4"]);
    expect(aplicarFiltros(ITENS, { ...PADRAO, oferta: true }).map((i) => i.id)).toEqual(["3", "4"]);
    expect(aplicarFiltros(ITENS, { ...PADRAO, estoque: true }).map((i) => i.id)).toEqual(["1", "3", "4"]);
    expect(aplicarFiltros(ITENS, { ...PADRAO, marcas: ["Marca A"], oferta: true }).map((i) => i.id)).toEqual(["3"]);
  });
});

describe("ordenar", () => {
  it("relevância: disponíveis primeiro, depois ofertas, mantendo a ordem", () => {
    expect(ordenar(ITENS, "relevancia").map((i) => i.id)).toEqual(["3", "4", "1", "2"]);
  });
  it("preço, desconto e A-Z", () => {
    expect(ordenar(ITENS, "menor-preco").map((i) => i.id)).toEqual(["2", "1", "4", "3"]);
    expect(ordenar(ITENS, "maior-preco").map((i) => i.id)).toEqual(["3", "4", "1", "2"]);
    expect(ordenar(ITENS, "maior-desconto").map((i) => i.id)).toEqual(["4", "3", "1", "2"]);
    expect(ordenar(ITENS, "a-z").map((i) => i.id)).toEqual(["4", "2", "3", "1"]);
  });
  it("não altera a lista original", () => {
    const copia = [...ITENS];
    ordenar(ITENS, "menor-preco");
    expect(ITENS).toEqual(copia);
  });
});

describe("facetas", () => {
  it("conta marcas (sem nulas), faixas com produto, ofertas e estoque", () => {
    expect(facetas(ITENS)).toEqual({
      marcas: [{ nome: "Marca A", qtd: 2 }, { nome: "Marca B", qtd: 1 }],
      faixas: [
        { id: "ate-50", rotulo: "Até R$ 50", qtd: 2 },
        { id: "100-300", rotulo: "R$ 100 a R$ 300", qtd: 2 },
      ],
      oferta: 2,
      estoque: 3,
    });
  });
});

describe("paginar", () => {
  it("fatia e limita a página", () => {
    const lista = Array.from({ length: 30 }, (_, i) => i);
    expect(paginar(lista, 2, 24)).toEqual({ itens: [24, 25, 26, 27, 28, 29], pagina: 2, totalPaginas: 2, total: 30 });
    expect(paginar(lista, 9, 24).pagina).toBe(2);
    expect(paginar([], 1, 24)).toEqual({ itens: [], pagina: 1, totalPaginas: 1, total: 0 });
  });
});

describe("hrefListagem", () => {
  it("monta a URL só com o que difere do padrão", () => {
    expect(hrefListagem("/coleiras", PADRAO, {})).toBe("/coleiras");
    expect(hrefListagem("/coleiras", PADRAO, { marcas: ["Marca A"], ordem: "menor-preco" })).toBe("/coleiras?marca=Marca+A&ordem=menor-preco");
  });
  it("mudar filtro volta para a página 1; mudar página mantém filtros", () => {
    const f = { ...PADRAO, oferta: true, pagina: 3 };
    expect(hrefListagem("/coleiras", f, { estoque: true })).toBe("/coleiras?oferta=1&estoque=1");
    expect(hrefListagem("/coleiras", f, { pagina: 4 })).toBe("/coleiras?oferta=1&page=4");
  });
  it("preserva parâmetros extras (busca)", () => {
    expect(hrefListagem("/busca", PADRAO, { pagina: 2 }, { q: "peitoral" })).toBe("/busca?q=peitoral&page=2");
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter distribuidorapetshop exec vitest run lib/listagem.test.ts`
Expected: FAIL — `Failed to resolve import "./listagem"`.

- [ ] **Step 3: Write minimal implementation** — `apps/distribuidorapetshop/lib/listagem.ts`

```ts
import type { ItemVitrine } from "./vitrine";

export type Ordem = "relevancia" | "menor-preco" | "maior-preco" | "maior-desconto" | "a-z";

export const ORDENS: { id: Ordem; rotulo: string }[] = [
  { id: "relevancia", rotulo: "Relevância" },
  { id: "menor-preco", rotulo: "Menor preço" },
  { id: "maior-preco", rotulo: "Maior preço" },
  { id: "maior-desconto", rotulo: "Maior desconto" },
  { id: "a-z", rotulo: "Nome: A-Z" },
];

export const FAIXAS: { id: string; rotulo: string; min: number; max: number }[] = [
  { id: "ate-50", rotulo: "Até R$ 50", min: 0, max: 50 },
  { id: "50-100", rotulo: "R$ 50 a R$ 100", min: 50, max: 100 },
  { id: "100-300", rotulo: "R$ 100 a R$ 300", min: 100, max: 300 },
  { id: "acima-300", rotulo: "Acima de R$ 300", min: 300, max: Number.POSITIVE_INFINITY },
];

export const POR_PAGINA = 24;

export type Filtros = { marcas: string[]; faixa: string | null; oferta: boolean; estoque: boolean; ordem: Ordem; pagina: number };
export type ParamsBusca = Record<string, string | string[] | undefined>;

const PADRAO: Filtros = { marcas: [], faixa: null, oferta: false, estoque: false, ordem: "relevancia", pagina: 1 };

const lista = (v: string | string[] | undefined): string[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const um = (v: string | string[] | undefined): string | undefined => lista(v)[0];

export function lerFiltros(sp: ParamsBusca): Filtros {
  const faixa = um(sp.faixa);
  const ordem = um(sp.ordem);
  const pagina = Number.parseInt(um(sp.page) ?? "1", 10);
  return {
    marcas: lista(sp.marca).map((m) => m.trim()).filter(Boolean),
    faixa: FAIXAS.some((f) => f.id === faixa) ? (faixa as string) : null,
    oferta: um(sp.oferta) === "1",
    estoque: um(sp.estoque) === "1",
    ordem: ORDENS.some((o) => o.id === ordem) ? (ordem as Ordem) : "relevancia",
    pagina: Number.isFinite(pagina) && pagina >= 1 ? pagina : 1,
  };
}

export function temFiltro(f: Filtros): boolean {
  return f.marcas.length > 0 || f.faixa !== null || f.oferta || f.estoque;
}

const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function buscar(itens: ItemVitrine[], termo: string): ItemVitrine[] {
  const termos = normalizar(termo).split(/\s+/).filter(Boolean);
  if (termos.length === 0) return itens;
  return itens.filter((i) => {
    const texto = normalizar(`${i.nome} ${i.marca ?? ""}`);
    return termos.every((t) => texto.includes(t));
  });
}

const naFaixa = (preco: number, id: string) => {
  const f = FAIXAS.find((x) => x.id === id);
  return f ? preco >= f.min && preco < f.max : true;
};

export function aplicarFiltros(itens: ItemVitrine[], f: Filtros): ItemVitrine[] {
  return itens.filter(
    (i) =>
      (f.marcas.length === 0 || (i.marca !== null && f.marcas.includes(i.marca))) &&
      (f.faixa === null || naFaixa(i.preco, f.faixa)) &&
      (!f.oferta || i.precoDe !== null) &&
      (!f.estoque || i.emEstoque),
  );
}

export function ordenar(itens: ItemVitrine[], ordem: Ordem): ItemVitrine[] {
  const copia = [...itens];
  switch (ordem) {
    case "menor-preco":
      return copia.sort((a, b) => a.preco - b.preco);
    case "maior-preco":
      return copia.sort((a, b) => b.preco - a.preco);
    case "maior-desconto":
      return copia.sort((a, b) => (b.descontoPct ?? 0) - (a.descontoPct ?? 0));
    case "a-z":
      return copia.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    case "relevancia":
      // sort é estável: dentro de cada grupo, a ordem de entrada se mantém.
      return copia.sort((a, b) => Number(b.emEstoque) - Number(a.emEstoque) || Number(b.precoDe !== null) - Number(a.precoDe !== null));
  }
}

export function facetas(itens: ItemVitrine[]) {
  const marcas = new Map<string, number>();
  for (const i of itens) if (i.marca) marcas.set(i.marca, (marcas.get(i.marca) ?? 0) + 1);
  return {
    marcas: [...marcas].map(([nome, qtd]) => ({ nome, qtd })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    faixas: FAIXAS.map((f) => ({ id: f.id, rotulo: f.rotulo, qtd: itens.filter((i) => naFaixa(i.preco, f.id)).length })).filter((f) => f.qtd > 0),
    oferta: itens.filter((i) => i.precoDe !== null).length,
    estoque: itens.filter((i) => i.emEstoque).length,
  };
}

export function paginar<T>(itens: T[], pagina: number, porPagina: number = POR_PAGINA) {
  const totalPaginas = Math.max(1, Math.ceil(itens.length / porPagina));
  const atual = Math.min(Math.max(1, pagina), totalPaginas);
  return { itens: itens.slice((atual - 1) * porPagina, atual * porPagina), pagina: atual, totalPaginas, total: itens.length };
}

export function hrefListagem(base: string, f: Filtros, mudar: Partial<Filtros>, extra: Record<string, string> = {}): string {
  const mudouFiltro = Object.keys(mudar).some((k) => k !== "pagina");
  const n: Filtros = { ...f, ...mudar, pagina: mudar.pagina ?? (mudouFiltro ? 1 : f.pagina) };
  const sp = new URLSearchParams(extra);
  for (const m of n.marcas) sp.append("marca", m);
  if (n.faixa) sp.set("faixa", n.faixa);
  if (n.oferta) sp.set("oferta", "1");
  if (n.estoque) sp.set("estoque", "1");
  if (n.ordem !== PADRAO.ordem) sp.set("ordem", n.ordem);
  if (n.pagina > 1) sp.set("page", String(n.pagina));
  const qs = sp.toString();
  return qs ? `${base}?${qs}` : base;
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter distribuidorapetshop exec vitest run lib/listagem.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/distribuidorapetshop/lib/listagem.ts apps/distribuidorapetshop/lib/listagem.test.ts
git commit -m "feat(distribuidorapetshop): filtros, busca, ordenação e paginação da listagem

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Categorias da loja, rota coringa e helpers de SEO

**Files:**
- Create: `apps/distribuidorapetshop/lib/categorias.ts`, `lib/categorias.test.ts`
- Create: `apps/distribuidorapetshop/lib/categorias-server.ts`
- Create: `apps/distribuidorapetshop/lib/seo-loja.ts`, `lib/seo-loja.test.ts`

**Interfaces:**
- Consumes: `CategoryNode` (`@mypet/core/catalog-utils`), `getCategories` (`@mypet/core/catalog`), `ItemVitrine`, `getVitrine` (Task 7), `Filtros`, `temFiltro` (Task 8), `canonicalUrl` (`@mypet/core/seo`).
- Produces:
  - `type NoLoja = { id: string; slug: string; nome: string; nivel: number; paiId: string | null; qtd: number; filhos: NoLoja[] }`
  - `montarArvore(categorias: CategoryNode[], itens: ItemVitrine[]): NoLoja[]` (só nós com produto na subárvore; ordem `sortOrder`, depois nome)
  - `achatar(arvore: NoLoja[]): NoLoja[]`
  - `noPorSlug(arvore: NoLoja[], slug: string): NoLoja | null`
  - `idsDaSubarvore(no: NoLoja): string[]`
  - `caminhoAte(arvore: NoLoja[], slug: string): NoLoja[]` (raiz → nó)
  - `type Rota = { tipo: "categoria"; slug: string } | { tipo: "produto"; slug: string } | { tipo: "nada" }`
  - `resolverCaminho(segmentos: string[]): Rota`
  - `getArvoreLoja(): Promise<NoLoja[]>` (server)
  - `urlProduto(slug)`, `urlCategoria(slug)`, `itemListJsonLd(itens, dominio)`, `robotsDaListagem(f: Filtros)` (`lib/seo-loja.ts`)

- [ ] **Step 1: Write the failing tests**

`apps/distribuidorapetshop/lib/categorias.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import type { CategoryNode } from "@mypet/core/catalog-utils";
import type { ItemVitrine } from "./vitrine";
import { achatar, caminhoAte, idsDaSubarvore, montarArvore, noPorSlug, resolverCaminho } from "./categorias";

const cat = (id: string, slug: string, name: string, parentId: string | null, level: number, sortOrder = 0): CategoryNode => ({
  id, slug, name, parentId, level, sortOrder,
});
const CATS = [
  cat("caes", "caes", "Cães", null, 1, 1),
  cat("gatos", "gatos", "Gatos", null, 1, 2),
  cat("passeio", "caes-passeio", "Passeio", "caes", 2, 1),
  cat("peitorais", "caes-passeio-peitorais", "Peitorais", "passeio", 3, 2),
  cat("coleiras", "caes-passeio-coleiras", "Coleiras", "passeio", 3, 1),
  cat("roupas", "caes-roupas", "Roupas", "caes", 2, 2),
];
const item = (id: string, categoriaId: string): ItemVitrine => ({
  id, nome: id, marca: null, slug: id, img: "", categoriaId, preco: 10, precoDe: null, descontoPct: null, emEstoque: true, temVariacoes: false,
});
const ITENS = [item("a", "peitorais"), item("b", "peitorais"), item("c", "coleiras"), item("d", "passeio")];

describe("montarArvore", () => {
  it("só nós com produto, contando a subárvore, na ordem do cadastro", () => {
    const arvore = montarArvore(CATS, ITENS);
    expect(arvore.map((n) => [n.slug, n.qtd])).toEqual([["caes", 4]]);
    const passeio = arvore[0].filhos[0];
    expect(passeio).toMatchObject({ slug: "caes-passeio", qtd: 4 });
    expect(passeio.filhos.map((n) => [n.slug, n.qtd])).toEqual([["caes-passeio-coleiras", 1], ["caes-passeio-peitorais", 2]]);
  });

  it("achatar, buscar por slug, ids da subárvore e caminho", () => {
    const arvore = montarArvore(CATS, ITENS);
    expect(achatar(arvore).map((n) => n.slug)).toEqual(["caes", "caes-passeio", "caes-passeio-coleiras", "caes-passeio-peitorais"]);
    expect(noPorSlug(arvore, "caes-roupas")).toBeNull();
    expect(idsDaSubarvore(noPorSlug(arvore, "caes-passeio")!).sort()).toEqual(["coleiras", "passeio", "peitorais"]);
    expect(caminhoAte(arvore, "caes-passeio-peitorais").map((n) => n.nome)).toEqual(["Cães", "Passeio", "Peitorais"]);
    expect(caminhoAte(arvore, "nao-existe")).toEqual([]);
  });
});

describe("resolverCaminho", () => {
  it("/{slug}/p é produto; /{slug} é categoria; o resto não existe", () => {
    expect(resolverCaminho(["peitoral-seda", "p"])).toEqual({ tipo: "produto", slug: "peitoral-seda" });
    expect(resolverCaminho(["caes-passeio"])).toEqual({ tipo: "categoria", slug: "caes-passeio" });
    expect(resolverCaminho(["a", "b"])).toEqual({ tipo: "nada" });
    expect(resolverCaminho(["a", "b", "p"])).toEqual({ tipo: "nada" });
    expect(resolverCaminho([])).toEqual({ tipo: "nada" });
    expect(resolverCaminho(["Peitoral Seda", "p"])).toEqual({ tipo: "nada" });
  });
});
```

`apps/distribuidorapetshop/lib/seo-loja.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import type { ItemVitrine } from "./vitrine";
import { itemListJsonLd, robotsDaListagem, urlCategoria, urlProduto } from "./seo-loja";

const item = (slug: string): ItemVitrine => ({
  id: slug, nome: `Produto ${slug}`, marca: null, slug, img: "", categoriaId: null, preco: 10, precoDe: null, descontoPct: null, emEstoque: true, temVariacoes: false,
});

describe("seo-loja", () => {
  it("URLs da loja", () => {
    expect(urlProduto("peitoral-seda")).toBe("/peitoral-seda/p");
    expect(urlCategoria("caes-passeio")).toBe("/caes-passeio");
  });

  it("ItemList com posição e URL absoluta", () => {
    expect(itemListJsonLd([item("a"), item("b")], "www.distribuidorapetshop.com.br")).toEqual({
      "@context": "https://schema.org",
      "@type": "ItemList",
      itemListElement: [
        { "@type": "ListItem", position: 1, url: "https://www.distribuidorapetshop.com.br/a/p", name: "Produto a" },
        { "@type": "ListItem", position: 2, url: "https://www.distribuidorapetshop.com.br/b/p", name: "Produto b" },
      ],
    });
  });

  it("listagem filtrada não é indexada; ordem e página são", () => {
    const base = { marcas: [], faixa: null, oferta: false, estoque: false, ordem: "relevancia" as const, pagina: 1 };
    expect(robotsDaListagem(base)).toEqual({ index: true, follow: true });
    expect(robotsDaListagem({ ...base, pagina: 2, ordem: "a-z" })).toEqual({ index: true, follow: true });
    expect(robotsDaListagem({ ...base, oferta: true })).toEqual({ index: false, follow: true });
  });
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `pnpm --filter distribuidorapetshop exec vitest run lib/categorias.test.ts lib/seo-loja.test.ts`
Expected: FAIL — módulos não encontrados.

- [ ] **Step 3: Implement**

`apps/distribuidorapetshop/lib/categorias.ts`:

```ts
import type { CategoryNode } from "@mypet/core/catalog-utils";
import type { ItemVitrine } from "./vitrine";

export type NoLoja = { id: string; slug: string; nome: string; nivel: number; paiId: string | null; qtd: number; filhos: NoLoja[] };

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Árvore da taxonomia do hub, só com os ramos que têm produto da loja. */
export function montarArvore(categorias: CategoryNode[], itens: ItemVitrine[]): NoLoja[] {
  const diretos = new Map<string, number>();
  for (const i of itens) if (i.categoriaId) diretos.set(i.categoriaId, (diretos.get(i.categoriaId) ?? 0) + 1);

  const filhosDe = new Map<string | null, CategoryNode[]>();
  for (const c of categorias) {
    const lista = filhosDe.get(c.parentId) ?? [];
    lista.push(c);
    filhosDe.set(c.parentId, lista);
  }

  const montar = (paiId: string | null): NoLoja[] =>
    (filhosDe.get(paiId) ?? [])
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "pt-BR"))
      .map((c) => {
        const filhos = montar(c.id);
        const qtd = (diretos.get(c.id) ?? 0) + filhos.reduce((t, f) => t + f.qtd, 0);
        return { id: c.id, slug: c.slug, nome: c.name, nivel: c.level ?? 1, paiId: c.parentId, qtd, filhos };
      })
      .filter((n) => n.qtd > 0);

  return montar(null);
}

export function achatar(arvore: NoLoja[]): NoLoja[] {
  return arvore.flatMap((n) => [n, ...achatar(n.filhos)]);
}

export function noPorSlug(arvore: NoLoja[], slug: string): NoLoja | null {
  return achatar(arvore).find((n) => n.slug === slug) ?? null;
}

export function idsDaSubarvore(no: NoLoja): string[] {
  return [no.id, ...no.filhos.flatMap(idsDaSubarvore)];
}

export function caminhoAte(arvore: NoLoja[], slug: string): NoLoja[] {
  for (const n of arvore) {
    if (n.slug === slug) return [n];
    const resto = caminhoAte(n.filhos, slug);
    if (resto.length > 0) return [n, ...resto];
  }
  return [];
}

export type Rota = { tipo: "categoria"; slug: string } | { tipo: "produto"; slug: string } | { tipo: "nada" };

/** Rota coringa da raiz: /{slug}/p é produto (padrão VTEX), /{slug} é categoria. */
export function resolverCaminho(segmentos: string[]): Rota {
  if (segmentos.length === 2 && segmentos[1] === "p" && SLUG.test(segmentos[0])) return { tipo: "produto", slug: segmentos[0] };
  if (segmentos.length === 1 && SLUG.test(segmentos[0])) return { tipo: "categoria", slug: segmentos[0] };
  return { tipo: "nada" };
}
```

`apps/distribuidorapetshop/lib/categorias-server.ts`:

```ts
import { getCategories } from "@mypet/core/catalog";
import { montarArvore, type NoLoja } from "./categorias";
import { getVitrine } from "./vitrine-server";

/** Árvore da loja (cache herdado de getCategories e getVitrine, tag "catalog"). */
export async function getArvoreLoja(): Promise<NoLoja[]> {
  const [categorias, itens] = await Promise.all([getCategories(), getVitrine()]);
  return montarArvore(categorias, itens);
}
```

`apps/distribuidorapetshop/lib/seo-loja.ts`:

```ts
import { canonicalUrl } from "@mypet/core/seo";
import { temFiltro, type Filtros } from "./listagem";
import type { ItemVitrine } from "./vitrine";

export const urlProduto = (slug: string) => `/${slug}/p`;
export const urlCategoria = (slug: string) => `/${slug}`;

export function itemListJsonLd(itens: ItemVitrine[], dominio: string) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: itens.map((i, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      url: canonicalUrl(dominio, urlProduto(i.slug)),
      name: i.nome,
    })),
  };
}

/** Combinações de filtro geram páginas quase iguais: ficam fora do índice, mas os links seguem. */
export function robotsDaListagem(f: Filtros): { index: boolean; follow: true } {
  return { index: !temFiltro(f), follow: true };
}
```

- [ ] **Step 4: Run to verify they pass**

Run: `pnpm --filter distribuidorapetshop exec vitest run lib/categorias.test.ts lib/seo-loja.test.ts && pnpm --filter distribuidorapetshop exec tsc --noEmit`
Expected: PASS e tsc sem erros.

- [ ] **Step 5: Commit**

```bash
git add apps/distribuidorapetshop/lib/categorias.ts apps/distribuidorapetshop/lib/categorias.test.ts apps/distribuidorapetshop/lib/categorias-server.ts apps/distribuidorapetshop/lib/seo-loja.ts apps/distribuidorapetshop/lib/seo-loja.test.ts
git commit -m "feat(distribuidorapetshop): árvore de categorias da loja, rota coringa e SEO da listagem

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Card de produto, botão de cesta, carrossel e prateleira

**Files:**
- Create: `apps/distribuidorapetshop/app/_componentes/botao-cesta.tsx`, `botao-cesta.test.tsx`
- Create: `apps/distribuidorapetshop/app/_componentes/card-produto.tsx`, `card-produto.test.tsx`
- Create: `apps/distribuidorapetshop/app/_componentes/carrossel.tsx`
- Create: `apps/distribuidorapetshop/app/_componentes/prateleira.tsx`

**Interfaces:**
- Consumes: `ItemVitrine` (Task 7), `urlProduto` (Task 9), `RETAIL` (Task 6), `useCart` (`@mypet/core/components/cart-provider`), `installmentLabel` (`@mypet/core/retail`), `formatBRL` (`@mypet/core/catalog-utils`).
- Produces:
  - `<BotaoCesta item={ItemVitrine} />` (client) e `<IconeCesta />`
  - `<CardProduto item={ItemVitrine} prioridade?={boolean} />`
  - `<Carrossel rotulo={string} itemClassName?={string} setas?={boolean} pontos?={boolean} autoplayMs?={number}>{filhos}</Carrossel>` (client)
  - `<Prateleira sobretitulo={string} titulo={string} itens={ItemVitrine[]} href?={string} />` (não renderiza nada sem itens)

Comportamento do botão de cesta (igual à Pague Menos): produto simples adiciona 1 e vira seletor de quantidade; produto com variações leva à página do produto; sem estoque fica desativado.

- [ ] **Step 1: Write the failing tests**

`apps/distribuidorapetshop/app/_componentes/botao-cesta.test.tsx`:

```tsx
import { describe, expect, it, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { CartProvider } from "@mypet/core/components/cart-provider";
import type { ItemVitrine } from "@/lib/vitrine";
import { BotaoCesta } from "./botao-cesta";

const item = (over: Partial<ItemVitrine> = {}): ItemVitrine => ({
  id: "11111111-1111-4111-8111-111111111111", nome: "Coleira Nylon", marca: "DG", slug: "coleira-nylon", img: "/c.jpg",
  categoriaId: "c1", preco: 5.79, precoDe: 7, descontoPct: 17, emEstoque: true, temVariacoes: false, ...over,
});
const renderizar = (i: ItemVitrine) => render(<CartProvider storageKey="teste_cesta"><BotaoCesta item={i} /></CartProvider>);

beforeEach(() => localStorage.clear());

describe("BotaoCesta", () => {
  it("adiciona com o preço da vitrine e vira seletor de quantidade", () => {
    renderizar(item());
    fireEvent.click(screen.getByRole("button", { name: "Adicionar Coleira Nylon à cesta" }));
    expect(screen.getByRole("group", { name: "Quantidade de Coleira Nylon" })).toHaveTextContent("1");
    fireEvent.click(screen.getByRole("button", { name: "Aumentar" }));
    expect(screen.getByRole("group", { name: "Quantidade de Coleira Nylon" })).toHaveTextContent("2");
    const cesta = JSON.parse(localStorage.getItem("teste_cesta") ?? "{}");
    expect(cesta.items[0]).toMatchObject({ id: item().id, qty: 2, unitPrice: 5.79, listPrice: 7, name: "Coleira Nylon" });
  });

  it("diminuir até zero tira da cesta", () => {
    renderizar(item());
    fireEvent.click(screen.getByRole("button", { name: "Adicionar Coleira Nylon à cesta" }));
    fireEvent.click(screen.getByRole("button", { name: "Diminuir" }));
    expect(screen.getByRole("button", { name: "Adicionar Coleira Nylon à cesta" })).toBeInTheDocument();
  });

  it("produto com variações leva à página do produto", () => {
    renderizar(item({ temVariacoes: true }));
    expect(screen.getByRole("link", { name: "Escolher opção de Coleira Nylon" })).toHaveAttribute("href", "/coleira-nylon/p");
  });

  it("sem estoque fica desativado", () => {
    renderizar(item({ emEstoque: false }));
    expect(screen.getByLabelText("Indisponível")).toHaveAttribute("aria-disabled", "true");
    expect(screen.queryByRole("button")).toBeNull();
  });
});
```

`apps/distribuidorapetshop/app/_componentes/card-produto.test.tsx`:

```tsx
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { CartProvider } from "@mypet/core/components/cart-provider";
import type { ItemVitrine } from "@/lib/vitrine";
import { CardProduto } from "./card-produto";

const item = (over: Partial<ItemVitrine> = {}): ItemVitrine => ({
  id: "11111111-1111-4111-8111-111111111111", nome: "Kit Peitoral Premium 12 unid.", marca: "Distribuidora", slug: "kit-peitoral-premium-12",
  img: "https://imagedelivery.net/x/k/public", categoriaId: "c1", preco: 299, precoDe: 399, descontoPct: 25, emEstoque: true, temVariacoes: false, ...over,
});
const renderizar = (i: ItemVitrine) => render(<CartProvider storageKey="teste_card"><CardProduto item={i} /></CartProvider>);

describe("CardProduto", () => {
  it("mostra selo, preço de/por com %, parcela e link para /{slug}/p", () => {
    renderizar(item());
    expect(screen.getByText("Oferta -25%")).toBeInTheDocument();
    expect(screen.getByText(/R\$\s399,00/)).toBeInTheDocument();
    expect(screen.getByText(/R\$\s299,00/)).toBeInTheDocument();
    expect(screen.getByText(/até 3x de R\$\s99,67 sem juros/)).toBeInTheDocument();
    for (const link of screen.getAllByRole("link")) expect(link).toHaveAttribute("href", "/kit-peitoral-premium-12/p");
  });

  it("sem promoção não mostra selo nem preço riscado", () => {
    renderizar(item({ precoDe: null, descontoPct: null }));
    expect(screen.queryByText(/Oferta/)).toBeNull();
    expect(screen.queryByText(/399/)).toBeNull();
  });

  it("produto com variações mostra 'a partir de'", () => {
    renderizar(item({ temVariacoes: true, precoDe: null, descontoPct: null }));
    expect(screen.getByText("a partir de")).toBeInTheDocument();
  });

  it("sem estoque mostra Indisponível e não mostra parcela", () => {
    renderizar(item({ emEstoque: false }));
    expect(screen.getByText("Indisponível")).toBeInTheDocument();
    expect(screen.queryByText(/sem juros/)).toBeNull();
  });
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `pnpm --filter distribuidorapetshop exec vitest run app/_componentes`
Expected: FAIL — módulos não encontrados.

- [ ] **Step 3: Implement**

`apps/distribuidorapetshop/app/_componentes/botao-cesta.tsx`:

```tsx
"use client";

import Link from "next/link";
import { useCart } from "@mypet/core/components/cart-provider";
import { urlProduto } from "@/lib/seo-loja";
import type { ItemVitrine } from "@/lib/vitrine";

const REDONDO = "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-marca text-white transition-colors hover:bg-marca-escuro";

export function IconeCesta() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h16l-1.6 11.2a1 1 0 0 1-1 .8H6.6a1 1 0 0 1-1-.8z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
      <path d="M12 11.5v5M9.5 14h5" />
    </svg>
  );
}

export function BotaoCesta({ item }: { item: ItemVitrine }) {
  const { cart, addItem, updateQty } = useCart();
  const qtd = cart.items.find((l) => l.id === item.id && !l.campaignId)?.qty ?? 0;

  if (item.temVariacoes) {
    return (
      <Link href={urlProduto(item.slug)} className={REDONDO} aria-label={`Escolher opção de ${item.nome}`} title="Escolher opção">
        <IconeCesta />
      </Link>
    );
  }
  if (!item.emEstoque) {
    return (
      <span className={`${REDONDO} cursor-not-allowed opacity-40`} aria-label="Indisponível" aria-disabled="true">
        <IconeCesta />
      </span>
    );
  }
  if (qtd > 0) {
    return (
      <div role="group" aria-label={`Quantidade de ${item.nome}`} className="flex h-9 items-center rounded-full border border-marca text-marca">
        <button type="button" onClick={() => updateQty(item.id, qtd - 1)} className="h-9 w-8 text-lg leading-none" aria-label="Diminuir">−</button>
        <span className="min-w-6 text-center text-sm font-bold" aria-live="polite">{qtd}</span>
        <button type="button" onClick={() => updateQty(item.id, qtd + 1)} className="h-9 w-8 text-lg leading-none" aria-label="Aumentar">+</button>
      </div>
    );
  }
  return (
    <button
      type="button"
      className={REDONDO}
      aria-label={`Adicionar ${item.nome} à cesta`}
      onClick={() =>
        addItem(
          {
            id: item.id,
            name: item.nome,
            sku: "",
            brand: item.marca,
            img: item.img,
            unitPrice: item.preco,
            ...(item.precoDe !== null ? { listPrice: item.precoDe } : {}),
          },
          1,
        )
      }
    >
      <IconeCesta />
    </button>
  );
}
```

`apps/distribuidorapetshop/app/_componentes/card-produto.tsx`:

```tsx
import Image from "next/image";
import Link from "next/link";
import { formatBRL } from "@mypet/core/catalog-utils";
import { installmentLabel } from "@mypet/core/retail";
import { RETAIL } from "@/lib/empresa";
import { urlProduto } from "@/lib/seo-loja";
import type { ItemVitrine } from "@/lib/vitrine";
import { BotaoCesta } from "./botao-cesta";

export function CardProduto({ item, prioridade = false }: { item: ItemVitrine; prioridade?: boolean }) {
  const href = urlProduto(item.slug);
  const parcela = item.emEstoque ? installmentLabel(item.preco, RETAIL.installments) : null;

  return (
    <article className="relative flex h-full flex-col rounded-lg bg-white p-3 shadow-[0_1px_3px_rgba(0,0,0,0.08)] transition-shadow hover:shadow-md">
      {item.descontoPct !== null && (
        <span className="absolute left-1/2 top-0 -translate-x-1/2 rounded-b-md bg-destaque-claro px-2 py-0.5 text-[11px] font-semibold text-destaque">
          Oferta -{item.descontoPct}%
        </span>
      )}
      <Link href={href} className="mt-4 block aspect-square overflow-hidden" tabIndex={-1} aria-hidden="true">
        <Image
          src={item.img}
          alt=""
          width={300}
          height={300}
          sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 200px"
          className="h-full w-full object-contain"
          priority={prioridade}
          unoptimized={item.img.endsWith(".svg")}
        />
      </Link>
      <Link href={href} className="mt-2 line-clamp-2 min-h-10 text-sm font-medium leading-5 text-texto hover:text-marca">
        {item.nome}
      </Link>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="truncate text-[11px] font-bold uppercase italic text-texto">{item.marca ?? " "}</span>
        <BotaoCesta item={item} />
      </div>
      <div className="mt-auto border-t border-borda pt-2">
        {item.precoDe !== null && (
          <p className="text-xs text-texto-suave">
            <s>{formatBRL(item.precoDe)}</s> <span className="font-semibold text-destaque">↓ {item.descontoPct}%</span>
          </p>
        )}
        <p className="text-xl font-bold text-marca">
          {item.temVariacoes && <span className="mr-1 text-xs font-medium text-texto-suave">a partir de</span>}
          {formatBRL(item.preco)}
        </p>
        {parcela && <p className="text-xs text-texto-suave">{parcela}</p>}
        {!item.emEstoque && <p className="text-xs font-semibold text-texto-suave">Indisponível</p>}
      </div>
    </article>
  );
}
```

`apps/distribuidorapetshop/app/_componentes/carrossel.tsx`:

```tsx
"use client";

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";

/** Carrossel por rolagem nativa (scroll-snap): funciona no toque, no teclado e sem JS; setas e pontos são extra. */
export function Carrossel({
  children,
  rotulo,
  itemClassName = "w-[46%] sm:w-[31%] lg:w-[calc((100%-60px)/6)]",
  setas = true,
  pontos = true,
  autoplayMs,
}: {
  children: ReactNode;
  rotulo: string;
  itemClassName?: string;
  setas?: boolean;
  pontos?: boolean;
  autoplayMs?: number;
}) {
  const trilho = useRef<HTMLDivElement>(null);
  const [pagina, setPagina] = useState(0);
  const [paginas, setPaginas] = useState(1);

  const medir = useCallback(() => {
    const el = trilho.current;
    if (!el || el.clientWidth === 0) return;
    setPaginas(Math.max(1, Math.ceil(el.scrollWidth / el.clientWidth - 0.01)));
    setPagina(Math.round(el.scrollLeft / el.clientWidth));
  }, []);

  useEffect(() => {
    medir();
    const el = trilho.current;
    if (!el) return;
    el.addEventListener("scroll", medir, { passive: true });
    window.addEventListener("resize", medir);
    return () => {
      el.removeEventListener("scroll", medir);
      window.removeEventListener("resize", medir);
    };
  }, [medir]);

  const ir = useCallback(
    (destino: number) => {
      const el = trilho.current;
      if (!el) return;
      const alvo = ((destino % paginas) + paginas) % paginas;
      el.scrollTo({ left: alvo * el.clientWidth, behavior: "smooth" });
    },
    [paginas],
  );

  useEffect(() => {
    if (!autoplayMs || paginas < 2) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => ir(pagina + 1), autoplayMs);
    return () => window.clearInterval(t);
  }, [autoplayMs, paginas, pagina, ir]);

  return (
    <section aria-roledescription="carrossel" aria-label={rotulo} className="relative">
      <div ref={trilho} className="sem-barra flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth">
        {Children.map(children, (filho) => (
          <div className={`shrink-0 snap-start ${itemClassName}`}>{filho}</div>
        ))}
      </div>
      {setas && paginas > 1 && (
        <>
          <button type="button" onClick={() => ir(pagina - 1)} aria-label="Anterior" className="absolute -left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-marca shadow-md md:flex">
            ←
          </button>
          <button type="button" onClick={() => ir(pagina + 1)} aria-label="Próximo" className="absolute -right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-marca shadow-md md:flex">
            →
          </button>
        </>
      )}
      {pontos && paginas > 1 && (
        <div className="mt-3 flex justify-center gap-1.5">
          {Array.from({ length: paginas }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => ir(i)}
              aria-label={`Ir para o grupo ${i + 1}`}
              aria-current={i === pagina}
              className={`h-2 rounded-full transition-all ${i === pagina ? "w-6 bg-marca" : "w-2 bg-borda"}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
```

`apps/distribuidorapetshop/app/_componentes/prateleira.tsx`:

```tsx
import Link from "next/link";
import type { ItemVitrine } from "@/lib/vitrine";
import { CardProduto } from "./card-produto";
import { Carrossel } from "./carrossel";

export function TituloSecao({ sobretitulo, titulo, href }: { sobretitulo: string; titulo: string; href?: string }) {
  return (
    <header className="mb-4 flex items-end justify-between gap-4 border-b border-borda pb-2">
      <div>
        <p className="text-sm text-destaque">{sobretitulo}</p>
        <h2 className="text-2xl font-bold text-texto">{titulo}</h2>
      </div>
      {href && (
        <Link href={href} className="shrink-0 text-sm font-semibold text-marca hover:underline">
          Ver todos
        </Link>
      )}
    </header>
  );
}

export function Prateleira({ sobretitulo, titulo, itens, href }: { sobretitulo: string; titulo: string; itens: ItemVitrine[]; href?: string }) {
  if (itens.length === 0) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 py-6">
      <TituloSecao sobretitulo={sobretitulo} titulo={titulo} href={href} />
      <Carrossel rotulo={titulo}>
        {itens.map((i) => (
          <CardProduto key={i.id} item={i} />
        ))}
      </Carrossel>
    </section>
  );
}
```

- [ ] **Step 4: Run to verify they pass**

Run: `pnpm --filter distribuidorapetshop exec vitest run app/_componentes && pnpm --filter distribuidorapetshop exec tsc --noEmit`
Expected: PASS. (Se `next/image` reclamar no jsdom, adicione no topo de `card-produto.test.tsx`: `vi.mock("next/image", () => ({ default: (p: { alt: string; src: string }) => <img alt={p.alt} src={p.src} /> }));` e importe `vi` de `vitest`.)

- [ ] **Step 5: Commit**

```bash
git add apps/distribuidorapetshop/app/_componentes
git commit -m "feat(distribuidorapetshop): card de produto, botão de cesta, carrossel e prateleira

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Cabeçalho, menus, busca com sugestões, rodapé e layout

**Files:**
- Create: `apps/distribuidorapetshop/lib/config-loja.ts`
- Create: `apps/distribuidorapetshop/app/_componentes/logo.tsx`, `cabecalho.tsx`, `menu-departamentos.tsx`, `menu-mobile.tsx`, `busca-header.tsx`, `cesta-header.tsx`, `rodape.tsx`, `breadcrumb.tsx`, `icones.tsx`
- Create: `apps/distribuidorapetshop/app/_componentes/menu-departamentos.test.tsx`, `busca-header.test.tsx`
- Create: `apps/distribuidorapetshop/app/api/sugestoes/route.ts`
- Create: `apps/distribuidorapetshop/app/not-found.tsx`
- Modify: `apps/distribuidorapetshop/app/layout.tsx`

**Interfaces:**
- Consumes: `getArvoreLoja`, `NoLoja` (Task 9), `getVitrine` (Task 7), `buscar` (Task 8), `urlCategoria`, `urlProduto` (Task 9), `EMPRESA` (Task 6), `IconeCesta` (Task 10), `breadcrumbJsonLd`, `jsonLdScript` (`@mypet/core/seo`), `buildWhatsAppLink` (`@mypet/core/whatsapp`), `formatWhatsapp` (`@mypet/core/br-validation`), `cartTotals` (`@mypet/core/cart`).
- Produces:
  - `FAIXA_TOPO`, `BENEFICIOS`, `PRATELEIRAS`, `type PrateleiraConfig`, `linkWhatsApp(mensagem?: string): string` (`@/lib/config-loja`)
  - `<Breadcrumb itens={{ nome: string; href: string }[]} />` (com JSON-LD; "Início" é incluído automaticamente)
  - `<MenuDepartamentos arvore={NoLoja[]} />`, `<MenuMobile arvore={NoLoja[]} />`, `<BuscaHeader />`, `<CestaHeader />`, `<Cabecalho />`, `<Rodape />`, `<Logo />`
  - `GET /api/sugestoes?q=` → `{ itens: { nome: string; href: string; img: string; preco: number }[] }`

- [ ] **Step 1: Write the failing tests**

`apps/distribuidorapetshop/app/_componentes/menu-departamentos.test.tsx`:

```tsx
import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import type { NoLoja } from "@/lib/categorias";
import { MenuDepartamentos } from "./menu-departamentos";

const no = (slug: string, nome: string, filhos: NoLoja[] = []): NoLoja => ({ id: slug, slug, nome, nivel: 1, paiId: null, qtd: 1, filhos });
const ARVORE = [
  no("guias-coleiras-e-peitorais", "Guias, Coleiras e Peitorais", [no("guias-coleiras-e-peitorais-peitorais", "Peitorais"), no("guias-coleiras-e-peitorais-coleiras", "Coleiras")]),
  no("caes", "Cães", [no("caes-moda-e-conforto", "Moda e Conforto", [no("caes-moda-e-conforto-roupinhas", "Roupinhas")])]),
];

describe("MenuDepartamentos", () => {
  it("lista Ofertas e os departamentos com links de categoria", () => {
    render(<MenuDepartamentos arvore={ARVORE} />);
    const nav = screen.getByRole("navigation", { name: "Departamentos" });
    expect(within(nav).getByRole("link", { name: "Ofertas" })).toHaveAttribute("href", "/busca?oferta=1");
    expect(within(nav).getByRole("link", { name: "Cães" })).toHaveAttribute("href", "/caes");
  });

  it("o painel do departamento tem os níveis 2 e 3 e 'Ver todos'", () => {
    render(<MenuDepartamentos arvore={ARVORE} />);
    expect(screen.getByRole("link", { name: "Moda e Conforto" })).toHaveAttribute("href", "/caes-moda-e-conforto");
    expect(screen.getByRole("link", { name: "Roupinhas" })).toHaveAttribute("href", "/caes-moda-e-conforto-roupinhas");
    expect(screen.getByRole("link", { name: "+ Ver todos os produtos de Cães" })).toHaveAttribute("href", "/caes");
  });
});
```

`apps/distribuidorapetshop/app/_componentes/busca-header.test.tsx`:

```tsx
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { BuscaHeader } from "./busca-header";

afterEach(() => vi.restoreAllMocks());

describe("BuscaHeader", () => {
  it("é um formulário GET para /busca com o campo q", () => {
    render(<BuscaHeader />);
    const campo = screen.getByRole("combobox", { name: "Buscar produtos" });
    expect(campo).toHaveAttribute("name", "q");
    expect(campo.closest("form")).toHaveAttribute("action", "/busca");
  });

  it("mostra sugestões a partir de 2 letras", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ itens: [{ nome: "Peitoral Seda", href: "/peitoral-seda/p", img: "/p.jpg", preco: 29.9 }] })),
    );
    render(<BuscaHeader />);
    fireEvent.change(screen.getByRole("combobox", { name: "Buscar produtos" }), { target: { value: "pe" } });
    vi.advanceTimersByTime(300);
    expect(await screen.findByRole("link", { name: /Peitoral Seda/ })).toHaveAttribute("href", "/peitoral-seda/p");
    expect(globalThis.fetch).toHaveBeenCalledWith("/api/sugestoes?q=pe", expect.anything());
    vi.useRealTimers();
  });
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `pnpm --filter distribuidorapetshop exec vitest run app/_componentes/menu-departamentos.test.tsx app/_componentes/busca-header.test.tsx`
Expected: FAIL — módulos não encontrados.

- [ ] **Step 3: Implement**

`apps/distribuidorapetshop/lib/config-loja.ts`:

```ts
import { buildWhatsAppLink } from "@mypet/core/whatsapp";
import { EMPRESA } from "./empresa";

/** Faixa vermelha no topo de todas as páginas. */
export const FAIXA_TOPO = { texto: "Economize agora! Confira nossas ofertas", href: "/busca?oferta=1" };

export const BENEFICIOS = [
  { icone: "cartao", titulo: "Até 3x sem juros", texto: "no cartão de crédito" },
  { icone: "caminhao", titulo: "Entrega para todo o Brasil", texto: "frete calculado pelo CEP" },
  { icone: "atendimento", titulo: "Atendimento profissional", texto: "seg. a sex., das 8h às 17h" },
  { icone: "cadeado", titulo: "Loja 100% segura", texto: "pagamento processado pelo Asaas" },
] as const;

export type PrateleiraConfig = {
  sobretitulo: string;
  titulo: string;
  filtro: { emOferta: true } | { categoria: string };
  limite: number;
};

/** Prateleiras da home, na ordem. Prateleira sem produto não aparece. Slugs = categories.slug do hub. */
export const PRATELEIRAS: PrateleiraConfig[] = [
  { sobretitulo: "Aproveite as", titulo: "Melhores ofertas", filtro: { emOferta: true }, limite: 12 },
  { sobretitulo: "Mais giro na sua loja", titulo: "Peitorais", filtro: { categoria: "guias-coleiras-e-peitorais-peitorais" }, limite: 12 },
  { sobretitulo: "Moda pet", titulo: "Roupinhas", filtro: { categoria: "caes-moda-e-conforto-roupinhas" }, limite: 12 },
  { sobretitulo: "Reposição", titulo: "Coleiras", filtro: { categoria: "guias-coleiras-e-peitorais-coleiras" }, limite: 12 },
  { sobretitulo: "Conforto", titulo: "Camas e colchonetes", filtro: { categoria: "caes-moda-e-conforto-camas-e-colchonetes" }, limite: 12 },
];

export function linkWhatsApp(mensagem = "Olá! Vim pelo site da Distribuidora Pet Shop."): string {
  return buildWhatsAppLink(EMPRESA.whatsapp, mensagem);
}
```

`apps/distribuidorapetshop/app/_componentes/icones.tsx`:

```tsx
const base = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };

export const IconeCartao = () => (<svg {...base}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h4" /></svg>);
export const IconeCaminhao = () => (<svg {...base}><path d="M3 6h11v10H3zM14 9h4l3 3v4h-7" /><circle cx="7" cy="17" r="2" /><circle cx="17" cy="17" r="2" /></svg>);
export const IconeAtendimento = () => (<svg {...base}><path d="M4 13v-1a8 8 0 0 1 16 0v1" /><rect x="3" y="13" width="4" height="6" rx="1" /><rect x="17" y="13" width="4" height="6" rx="1" /></svg>);
export const IconeCadeado = () => (<svg {...base}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>);
export const IconeBusca = () => (<svg {...base} width={20} height={20}><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>);
export const IconeMenu = () => (<svg {...base}><path d="M4 6h16M4 12h16M4 18h16" /></svg>);
export const IconeWhatsApp = () => (<svg {...base} width={20} height={20}><path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z" /><path d="M9 9c0 3 3 6 6 6" /></svg>);

export const ICONES_BENEFICIO = { cartao: IconeCartao, caminhao: IconeCaminhao, atendimento: IconeAtendimento, cadeado: IconeCadeado };
```

`apps/distribuidorapetshop/app/_componentes/logo.tsx` (provisório em texto até o Fábio mandar o arquivo; trocado na Tarefa 18):

```tsx
export function Logo() {
  return (
    <span className="flex flex-col leading-none">
      <span className="text-lg font-bold uppercase tracking-wide text-marca">Distribuidora</span>
      <span className="text-xl font-bold uppercase text-destaque">Pet Shop</span>
    </span>
  );
}
```

`apps/distribuidorapetshop/app/_componentes/breadcrumb.tsx`:

```tsx
import Link from "next/link";
import { breadcrumbJsonLd, jsonLdScript } from "@mypet/core/seo";
import { clientConfig } from "@/client.config";

export function Breadcrumb({ itens }: { itens: { nome: string; href: string }[] }) {
  const todos = [{ nome: "Início", href: "/" }, ...itens];
  const ld = breadcrumbJsonLd(todos.map((i) => ({ name: i.nome, path: i.href })), clientConfig.domain);
  return (
    <nav aria-label="Você está em" className="py-3 text-xs text-texto-suave">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(ld) }} />
      <ol className="flex flex-wrap items-center gap-1">
        {todos.map((i, idx) => (
          <li key={i.href} className="flex items-center gap-1">
            {idx > 0 && <span aria-hidden="true">›</span>}
            {idx === todos.length - 1 ? (
              <span aria-current="page" className="font-semibold text-texto">{i.nome}</span>
            ) : (
              <Link href={i.href} className="hover:text-marca hover:underline">{i.nome}</Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
```

`apps/distribuidorapetshop/app/_componentes/menu-departamentos.tsx`:

```tsx
import Link from "next/link";
import type { NoLoja } from "@/lib/categorias";
import { urlCategoria } from "@/lib/seo-loja";

/** Barra de departamentos com mega menu por CSS (hover e foco de teclado), sem JS. */
export function MenuDepartamentos({ arvore }: { arvore: NoLoja[] }) {
  return (
    <nav aria-label="Departamentos" className="hidden border-t border-borda bg-white md:block">
      <ul className="mx-auto flex max-w-6xl items-center gap-8 px-4">
        <li>
          <Link href="/busca?oferta=1" className="block py-2.5 text-sm font-semibold text-destaque">Ofertas</Link>
        </li>
        {arvore.map((dep, idx) => (
          <li key={dep.id} className="group relative">
            <Link href={urlCategoria(dep.slug)} className="block py-2.5 text-sm text-texto group-hover:text-marca">
              {dep.nome}
            </Link>
            {dep.filhos.length > 0 && (
              <div
                className={`invisible absolute top-full z-50 w-[min(90vw,720px)] rounded-b-lg border-t-2 border-marca bg-white p-5 opacity-0 shadow-lg transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 ${idx > arvore.length / 2 ? "right-0" : "left-0"}`}
              >
                <div className="grid grid-cols-3 gap-6">
                  {dep.filhos.map((sub) => (
                    <div key={sub.id}>
                      <Link href={urlCategoria(sub.slug)} className="text-sm font-bold text-marca hover:underline">{sub.nome}</Link>
                      {sub.filhos.length > 0 && (
                        <ul className="mt-2 space-y-1">
                          {sub.filhos.map((f) => (
                            <li key={f.id}>
                              <Link href={urlCategoria(f.slug)} className="text-sm text-texto-suave hover:text-marca">{f.nome}</Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
                <Link href={urlCategoria(dep.slug)} className="mt-4 inline-block text-sm font-semibold text-destaque hover:underline">
                  + Ver todos os produtos de {dep.nome}
                </Link>
              </div>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
```

`apps/distribuidorapetshop/app/_componentes/menu-mobile.tsx`:

```tsx
"use client";

import Link from "next/link";
import { useState } from "react";
import type { NoLoja } from "@/lib/categorias";
import { urlCategoria } from "@/lib/seo-loja";
import { IconeMenu } from "./icones";

function Ramo({ no, fechar }: { no: NoLoja; fechar: () => void }) {
  if (no.filhos.length === 0) {
    return (
      <Link href={urlCategoria(no.slug)} onClick={fechar} className="block py-2 text-sm text-texto">{no.nome}</Link>
    );
  }
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center justify-between py-2 text-sm font-semibold text-texto">
        {no.nome}
        <span aria-hidden="true" className="transition group-open:rotate-90">›</span>
      </summary>
      <div className="border-l border-borda pl-3">
        <Link href={urlCategoria(no.slug)} onClick={fechar} className="block py-2 text-sm font-semibold text-marca">Ver todos</Link>
        {no.filhos.map((f) => (
          <Ramo key={f.id} no={f} fechar={fechar} />
        ))}
      </div>
    </details>
  );
}

export function MenuMobile({ arvore }: { arvore: NoLoja[] }) {
  const [aberto, setAberto] = useState(false);
  const fechar = () => setAberto(false);
  return (
    <div className="md:hidden">
      <button type="button" onClick={() => setAberto(true)} aria-label="Abrir menu de departamentos" aria-expanded={aberto} className="flex h-10 w-10 items-center justify-center text-marca">
        <IconeMenu />
      </button>
      {aberto && (
        <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Departamentos">
          <div className="h-full w-[85%] max-w-sm overflow-y-auto bg-white p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-base font-bold text-marca">Departamentos</span>
              <button type="button" onClick={fechar} aria-label="Fechar menu" className="h-10 w-10 text-2xl leading-none">×</button>
            </div>
            <Link href="/busca?oferta=1" onClick={fechar} className="block py-2 text-sm font-semibold text-destaque">Ofertas</Link>
            {arvore.map((n) => (
              <Ramo key={n.id} no={n} fechar={fechar} />
            ))}
          </div>
          <button type="button" aria-label="Fechar menu" onClick={fechar} className="flex-1 bg-black/40" />
        </div>
      )}
    </div>
  );
}
```

`apps/distribuidorapetshop/app/_componentes/busca-header.tsx`:

```tsx
"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { formatBRL } from "@mypet/core/catalog-utils";
import { IconeBusca } from "./icones";

type Sugestao = { nome: string; href: string; img: string; preco: number };

export function BuscaHeader() {
  const [termo, setTermo] = useState("");
  const [sugestoes, setSugestoes] = useState<Sugestao[]>([]);
  const [aberto, setAberto] = useState(false);
  const lista = useId();

  useEffect(() => {
    const q = termo.trim();
    if (q.length < 2) {
      setSugestoes([]);
      return;
    }
    const ctrl = new AbortController();
    const t = window.setTimeout(async () => {
      try {
        const r = await fetch(`/api/sugestoes?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        const json = (await r.json()) as { itens: Sugestao[] };
        setSugestoes(json.itens);
        setAberto(true);
      } catch {
        // Sem sugestão a busca normal continua funcionando.
      }
    }, 250);
    return () => {
      window.clearTimeout(t);
      ctrl.abort();
    };
  }, [termo]);

  return (
    <form action="/busca" method="get" role="search" className="relative flex-1" onKeyDown={(e) => e.key === "Escape" && setAberto(false)}>
      <label className="flex h-11 items-center gap-2 rounded-lg bg-fundo px-3">
        <IconeBusca />
        <input
          name="q"
          type="search"
          role="combobox"
          aria-label="Buscar produtos"
          aria-autocomplete="list"
          aria-expanded={aberto && sugestoes.length > 0}
          aria-controls={lista}
          autoComplete="off"
          placeholder="O que você procura?"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          onBlur={() => window.setTimeout(() => setAberto(false), 150)}
          onFocus={() => sugestoes.length > 0 && setAberto(true)}
          className="h-full w-full bg-transparent text-sm outline-none placeholder:text-texto-suave"
        />
      </label>
      {aberto && sugestoes.length > 0 && (
        <ul id={lista} role="listbox" className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-lg bg-white shadow-lg">
          {sugestoes.map((s) => (
            <li key={s.href} role="option" aria-selected={false}>
              <Link href={s.href} className="flex items-center gap-3 px-3 py-2 hover:bg-fundo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.img} alt="" width={40} height={40} className="h-10 w-10 object-contain" />
                <span className="flex-1 text-sm text-texto">{s.nome}</span>
                <span className="text-sm font-bold text-marca">{formatBRL(s.preco)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
```

`apps/distribuidorapetshop/app/_componentes/cesta-header.tsx`:

```tsx
"use client";

import Link from "next/link";
import { cartTotals } from "@mypet/core/cart";
import { formatBRL } from "@mypet/core/catalog-utils";
import { useCart } from "@mypet/core/components/cart-provider";
import { IconeCesta } from "./botao-cesta";

export function CestaHeader() {
  const { cart, totalItems } = useCart();
  const { totalValue } = cartTotals(cart.items);
  return (
    <Link href="/carrinho" className="flex items-center gap-2 text-marca" aria-label={`Cesta com ${totalItems} ${totalItems === 1 ? "item" : "itens"}`}>
      <span className="relative">
        <IconeCesta />
        {totalItems > 0 && (
          <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-destaque px-1 text-[11px] font-bold text-white">{totalItems}</span>
        )}
      </span>
      <span className="hidden text-xs leading-tight lg:block">
        <span className="block text-texto-suave">Cesta</span>
        <span className="block font-bold">{formatBRL(totalValue)}</span>
      </span>
    </Link>
  );
}
```

`apps/distribuidorapetshop/app/_componentes/cabecalho.tsx`:

```tsx
import Link from "next/link";
import { formatWhatsapp } from "@mypet/core/br-validation";
import { getArvoreLoja } from "@/lib/categorias-server";
import { FAIXA_TOPO, linkWhatsApp } from "@/lib/config-loja";
import { EMPRESA } from "@/lib/empresa";
import { BuscaHeader } from "./busca-header";
import { CestaHeader } from "./cesta-header";
import { IconeWhatsApp } from "./icones";
import { Logo } from "./logo";
import { MenuDepartamentos } from "./menu-departamentos";
import { MenuMobile } from "./menu-mobile";

export async function Cabecalho() {
  const arvore = await getArvoreLoja();
  return (
    <>
      <div className="bg-destaque text-sm text-white">
        <Link href={FAIXA_TOPO.href} className="mx-auto block max-w-6xl px-4 py-2 text-center font-medium">
          {FAIXA_TOPO.texto} ›
        </Link>
      </div>
      <div className="hidden bg-marca-escuro text-xs text-white md:block">
        <div className="mx-auto flex max-w-6xl justify-end gap-6 px-4 py-1.5">
          <a href={linkWhatsApp()} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 hover:underline">
            <IconeWhatsApp /> WhatsApp {formatWhatsapp(EMPRESA.whatsapp)}
          </a>
          <span>{EMPRESA.horario}</span>
        </div>
      </div>
      <header className="sticky top-0 z-40 bg-white shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 md:gap-6">
          <MenuMobile arvore={arvore} />
          <Link href="/" aria-label="Distribuidora Pet Shop — página inicial" className="shrink-0">
            <Logo />
          </Link>
          <div className="hidden flex-1 md:block">
            <BuscaHeader />
          </div>
          <a href={linkWhatsApp("Olá! Quero acompanhar meu pedido.")} target="_blank" rel="noopener noreferrer" className="ml-auto hidden text-xs leading-tight text-texto lg:block md:ml-0">
            <span className="block text-texto-suave">Já comprou?</span>
            <span className="block font-semibold text-marca">Acompanhar pedido</span>
          </a>
          <div className="ml-auto md:ml-0">
            <CestaHeader />
          </div>
        </div>
        <div className="px-4 pb-3 md:hidden">
          <BuscaHeader />
        </div>
        <MenuDepartamentos arvore={arvore} />
      </header>
    </>
  );
}
```

`apps/distribuidorapetshop/app/_componentes/rodape.tsx`:

```tsx
import Link from "next/link";
import { formatCnpj, formatWhatsapp } from "@mypet/core/br-validation";
import { linkWhatsApp } from "@/lib/config-loja";
import { EMPRESA, enderecoEmLinha } from "@/lib/empresa";
import { IconeWhatsApp } from "./icones";

const POLITICAS = [
  { href: "/politicas/entrega", nome: "Entrega" },
  { href: "/politicas/pagamento", nome: "Formas de pagamento" },
  { href: "/politicas/troca-e-devolucao", nome: "Troca e devolução" },
  { href: "/politicas/privacidade", nome: "Privacidade" },
];

export function Rodape() {
  return (
    <footer className="mt-12 bg-white">
      <div className="mx-auto max-w-6xl px-4 pt-8">
        <div className="rounded-2xl bg-marca p-6 text-white md:flex md:items-center md:justify-between">
          <div>
            <p className="text-xl font-bold">Está com problemas?</p>
            <p className="mt-1 text-sm text-white/90">Fale com a nossa equipe pelo WhatsApp. Atendimento {EMPRESA.horario.toLowerCase()}.</p>
          </div>
          <a href={linkWhatsApp()} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-marca md:mt-0">
            <IconeWhatsApp /> Falar no WhatsApp
          </a>
        </div>
        <div className="grid gap-8 py-8 text-sm md:grid-cols-4">
          <div>
            <p className="mb-3 font-bold text-texto">Institucional</p>
            <p className="text-texto-suave">Mais de 20 anos no mercado pet. Fabricação própria, kits para revenda e produtos de giro para pet shops.</p>
          </div>
          <div>
            <p className="mb-3 font-bold text-texto">Políticas</p>
            <ul className="space-y-2">
              {POLITICAS.map((p) => (
                <li key={p.href}><Link href={p.href} className="text-texto-suave hover:text-marca">{p.nome}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-3 font-bold text-texto">Atendimento</p>
            <p className="text-texto-suave">{EMPRESA.horario}</p>
            <p className="text-texto-suave">WhatsApp {formatWhatsapp(EMPRESA.whatsapp)}</p>
            <p className="text-texto-suave">{EMPRESA.email}</p>
          </div>
          <div>
            <p className="mb-3 font-bold text-texto">Formas de pagamento</p>
            <ul className="flex flex-wrap gap-2 text-xs font-semibold text-texto">
              {["Pix", "Visa", "Mastercard", "Elo", "Amex", "Hipercard"].map((f) => (
                <li key={f} className="rounded border border-borda px-2 py-1">{f}</li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-texto-suave">Cartão em até 3x sem juros (parcela mínima de R$ 40).</p>
          </div>
        </div>
      </div>
      <div className="bg-destaque py-4 text-center text-xs text-white">
        <p>{EMPRESA.razaoSocial} · CNPJ {formatCnpj(EMPRESA.cnpj)}</p>
        <p>{enderecoEmLinha(EMPRESA.endereco)}</p>
        <p>© {new Date().getFullYear()} {EMPRESA.nomeFantasia}. Todos os direitos reservados.</p>
      </div>
    </footer>
  );
}
```

> Com `cacheComponents`, `new Date()` fora de cache pode exigir Suspense. Se o build reclamar do rodapé, troque `{new Date().getFullYear()}` pelo ano fixo `2026` e registre no commit.

`apps/distribuidorapetshop/app/api/sugestoes/route.ts`:

```ts
import { buscar } from "@/lib/listagem";
import { urlProduto } from "@/lib/seo-loja";
import { getVitrine } from "@/lib/vitrine-server";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2 || q.length > 80) return Response.json({ itens: [] });
  const itens = buscar(await getVitrine(), q)
    .slice(0, 6)
    .map((i) => ({ nome: i.nome, href: urlProduto(i.slug), img: i.img, preco: i.preco }));
  return Response.json({ itens });
}
```

`apps/distribuidorapetshop/app/not-found.tsx`:

```tsx
import Link from "next/link";

export default function NaoEncontrado() {
  return (
    <main className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold text-marca">Página não encontrada</h1>
      <p className="mt-2 text-texto-suave">O endereço mudou ou o produto saiu do catálogo. Use a busca no topo ou veja as ofertas.</p>
      <Link href="/busca?oferta=1" className="mt-6 inline-block rounded-full bg-destaque px-6 py-3 font-semibold text-white">Ver ofertas</Link>
    </main>
  );
}
```

Em `apps/distribuidorapetshop/app/layout.tsx`, adicione os imports e troque o conteúdo do `CartProvider`:

```tsx
import { Cabecalho } from "./_componentes/cabecalho";
import { Rodape } from "./_componentes/rodape";
```

```tsx
          <CartProvider storageKey="distribuidorapetshop_cart">
            <Cabecalho />
            {children}
            <Rodape />
          </CartProvider>
```

- [ ] **Step 4: Run to verify they pass**

Run: `pnpm --filter distribuidorapetshop test && pnpm --filter distribuidorapetshop exec tsc --noEmit`
Expected: PASS e tsc sem erros.

- [ ] **Step 5: Conferir no navegador**

Run: `pnpm --filter distribuidorapetshop dev` e abra `http://localhost:4107`.
Expected: faixa vermelha no topo, barra de utilidades azul, logo, busca, cesta com "R$ 0,00", barra de departamentos com "Ofertas" + Cães, Gatos e Guias, Coleiras e Peitorais (a ordem segue o `sort_order` do hub); passar o mouse em um departamento abre o painel; no mobile (largura < 768px) aparece o menu hambúrguer com acordeão; digitar "pei" na busca mostra sugestões; rodapé com CNPJ. Pare o servidor.

- [ ] **Step 6: Commit**

```bash
git add apps/distribuidorapetshop/lib/config-loja.ts apps/distribuidorapetshop/app/_componentes apps/distribuidorapetshop/app/api/sugestoes apps/distribuidorapetshop/app/not-found.tsx apps/distribuidorapetshop/app/layout.tsx
git commit -m "feat(distribuidorapetshop): cabeçalho, mega menu, busca com sugestões e rodapé

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 12: Home no padrão Pague Menos

**Files:**
- Create: `apps/distribuidorapetshop/lib/home.ts`, `lib/home.test.ts`
- Create: `apps/distribuidorapetshop/app/_componentes/banners-home.tsx`, `faixa-beneficios.tsx`, `departamentos.tsx`, `marcas.tsx`
- Modify: `apps/distribuidorapetshop/app/page.tsx`

**Interfaces:**
- Consumes: `PRATELEIRAS`, `PrateleiraConfig`, `BENEFICIOS` (Task 11), `NoLoja`, `achatar`, `noPorSlug`, `idsDaSubarvore` (Task 9), `ordenar`, `facetas` (Task 8), `getBanners`, `Banner` (`@mypet/core/banners`, tipo `duplo` da Task 5), `Carrossel`, `Prateleira`, `TituloSecao` (Task 10), `urlCategoria` (Task 9).
- Produces:
  - `itensDaPrateleira(p: PrateleiraConfig, itens: ItemVitrine[], arvore: NoLoja[]): ItemVitrine[]`
  - `hrefDaPrateleira(p: PrateleiraConfig): string`
  - `cardsDeDepartamento(arvore: NoLoja[], itens: ItemVitrine[], limite?: number): { nome: string; href: string; img: string }[]`
  - `marcasEmDestaque(itens: ItemVitrine[], limite?: number): { nome: string; qtd: number }[]`

Ordem da home (igual à Pague Menos): banners de vitrine (`mini`) → faixa de benefícios → carrossel principal (`principal`) → "Navegue por departamentos" → 2 primeiras prateleiras → banner duplo (`duplo`) → demais prateleiras → "Nossas marcas". Sem banner `principal` cadastrado, aparece um banner institucional feito em código.

- [ ] **Step 1: Write the failing test** — `apps/distribuidorapetshop/lib/home.test.ts`

```ts
import { describe, expect, it } from "vitest";
import type { NoLoja } from "./categorias";
import type { ItemVitrine } from "./vitrine";
import { cardsDeDepartamento, hrefDaPrateleira, itensDaPrateleira, marcasEmDestaque } from "./home";

const item = (id: string, over: Partial<ItemVitrine> = {}): ItemVitrine => ({
  id, nome: id, marca: "M", slug: id, img: `/${id}.jpg`, categoriaId: "peitorais", preco: 10, precoDe: null, descontoPct: null, emEstoque: true, temVariacoes: false, ...over,
});
const no = (id: string, slug: string, nome: string, filhos: NoLoja[] = []): NoLoja => ({ id, slug, nome, nivel: 1, paiId: null, qtd: 1, filhos });
const ARVORE = [no("passeio", "passeio", "Passeio", [no("peitorais", "peitorais", "Peitorais"), no("coleiras", "coleiras", "Coleiras")])];

describe("itensDaPrateleira", () => {
  it("ofertas: só com preço de, maior desconto primeiro, até o limite", () => {
    const itens = [item("a", { precoDe: 20, descontoPct: 50 }), item("b"), item("c", { precoDe: 12, descontoPct: 17 }), item("d", { precoDe: 15, descontoPct: 33 })];
    const r = itensDaPrateleira({ sobretitulo: "", titulo: "", filtro: { emOferta: true }, limite: 2 }, itens, ARVORE);
    expect(r.map((i) => i.id)).toEqual(["a", "d"]);
  });

  it("categoria: inclui a subárvore, disponíveis primeiro; categoria inexistente fica vazia", () => {
    const itens = [item("a", { emEstoque: false }), item("b", { categoriaId: "coleiras" }), item("c", { categoriaId: "outra" })];
    const p = { sobretitulo: "", titulo: "", filtro: { categoria: "passeio" }, limite: 10 };
    expect(itensDaPrateleira(p, itens, ARVORE).map((i) => i.id)).toEqual(["b", "a"]);
    expect(itensDaPrateleira({ ...p, filtro: { categoria: "nao-existe" } }, itens, ARVORE)).toEqual([]);
  });

  it("href da prateleira", () => {
    expect(hrefDaPrateleira({ sobretitulo: "", titulo: "", filtro: { emOferta: true }, limite: 1 })).toBe("/busca?oferta=1");
    expect(hrefDaPrateleira({ sobretitulo: "", titulo: "", filtro: { categoria: "peitorais" }, limite: 1 })).toBe("/peitorais");
  });
});

describe("cardsDeDepartamento", () => {
  it("usa as folhas da árvore, com a foto do primeiro produto disponível", () => {
    const itens = [item("x", { categoriaId: "coleiras", emEstoque: false }), item("y", { categoriaId: "coleiras" }), item("z")];
    expect(cardsDeDepartamento(ARVORE, itens)).toEqual([
      { nome: "Peitorais", href: "/peitorais", img: "/z.jpg" },
      { nome: "Coleiras", href: "/coleiras", img: "/y.jpg" },
    ]);
  });
});

describe("marcasEmDestaque", () => {
  it("marcas com mais produtos primeiro, ignorando nomes genéricos", () => {
    const itens = [item("a", { marca: "Chalesco" }), item("b", { marca: "DG" }), item("c", { marca: "DG" }), item("d", { marca: "Marca Própria" }), item("e", { marca: null })];
    expect(marcasEmDestaque(itens)).toEqual([{ nome: "DG", qtd: 2 }, { nome: "Chalesco", qtd: 1 }]);
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter distribuidorapetshop exec vitest run lib/home.test.ts`
Expected: FAIL — `Failed to resolve import "./home"`.

- [ ] **Step 3: Implement**

`apps/distribuidorapetshop/lib/home.ts`:

```ts
import { achatar, idsDaSubarvore, noPorSlug, type NoLoja } from "./categorias";
import type { PrateleiraConfig } from "./config-loja";
import { facetas, ordenar } from "./listagem";
import { urlCategoria } from "./seo-loja";
import type { ItemVitrine } from "./vitrine";

export function itensDaPrateleira(p: PrateleiraConfig, itens: ItemVitrine[], arvore: NoLoja[]): ItemVitrine[] {
  if ("emOferta" in p.filtro) {
    return ordenar(itens.filter((i) => i.precoDe !== null && i.emEstoque), "maior-desconto").slice(0, p.limite);
  }
  const no = noPorSlug(arvore, p.filtro.categoria);
  if (!no) return [];
  const ids = new Set(idsDaSubarvore(no));
  return ordenar(itens.filter((i) => i.categoriaId !== null && ids.has(i.categoriaId)), "relevancia").slice(0, p.limite);
}

export function hrefDaPrateleira(p: PrateleiraConfig): string {
  return "emOferta" in p.filtro ? "/busca?oferta=1" : urlCategoria(p.filtro.categoria);
}

export function cardsDeDepartamento(arvore: NoLoja[], itens: ItemVitrine[], limite = 12) {
  return achatar(arvore)
    .filter((n) => n.filhos.length === 0)
    .map((n) => {
      const ids = new Set(idsDaSubarvore(n));
      const daCategoria = ordenar(itens.filter((i) => i.categoriaId !== null && ids.has(i.categoriaId)), "relevancia");
      return { nome: n.nome, href: urlCategoria(n.slug), img: daCategoria[0]?.img ?? "/placeholder-produto.svg" };
    })
    .slice(0, limite);
}

const GENERICAS = new Set(["marca propria", "sem marca", "generico", "generica", "diversos", "outros"]);
const chave = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function marcasEmDestaque(itens: ItemVitrine[], limite = 12) {
  return facetas(itens)
    .marcas.filter((m) => !GENERICAS.has(chave(m.nome)))
    .sort((a, b) => b.qtd - a.qtd || a.nome.localeCompare(b.nome, "pt-BR"))
    .slice(0, limite);
}
```

`apps/distribuidorapetshop/app/_componentes/banners-home.tsx`:

```tsx
import Link from "next/link";
import { getBanners, type Banner, type BannerType } from "@mypet/core/banners";
import type { Channel } from "@mypet/core/channels";
import { clientConfig } from "@/client.config";
import { Carrossel } from "./carrossel";

const CANAL = clientConfig.catalogChannel as Channel;

function ImagemBanner({ banner, className, prioridade = false }: { banner: Banner; className: string; prioridade?: boolean }) {
  // Banners vêm do Storage do admin (host variável): <img> simples, sem otimização do Next.
  // eslint-disable-next-line @next/next/no-img-element
  const img = <img src={banner.imageUrl} alt={banner.title ?? ""} className={`h-full w-full rounded-lg object-cover ${className}`} loading={prioridade ? "eager" : "lazy"} fetchPriority={prioridade ? "high" : "auto"} />;
  return banner.linkUrl ? <Link href={banner.linkUrl} className="block">{img}</Link> : img;
}

async function carregar(tipo: BannerType) {
  return getBanners(CANAL, tipo);
}

export async function BannersVitrine() {
  const banners = await carregar("mini");
  if (banners.length === 0) return null;
  return (
    <div className="mx-auto max-w-6xl px-4 pt-4">
      <Carrossel rotulo="Destaques" pontos={false} itemClassName="w-[70%] sm:w-[31%] lg:w-[calc((100%-48px)/5)]">
        {banners.map((b) => <ImagemBanner key={b.id} banner={b} className="aspect-[4/5]" />)}
      </Carrossel>
    </div>
  );
}

export async function BannerPrincipal() {
  const banners = await carregar("principal");
  if (banners.length === 0) {
    return (
      <div className="mx-auto max-w-6xl px-4 pt-4">
        <div className="flex aspect-[16/6] flex-col items-start justify-center rounded-lg bg-gradient-to-r from-marca to-marca-escuro px-8 text-white md:aspect-[16/5]">
          <p className="text-sm font-semibold uppercase tracking-wide text-white/80">Atacado para pet shops</p>
          <p className="mt-2 max-w-xl text-2xl font-bold md:text-4xl">Produtos para revenda com mais giro para a sua loja</p>
          <Link href="/busca?oferta=1" className="mt-5 rounded-full bg-destaque px-6 py-3 text-sm font-semibold">Ver ofertas</Link>
        </div>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-6xl px-4 pt-4">
      <Carrossel rotulo="Promoções" itemClassName="w-full" autoplayMs={6000}>
        {banners.map((b, i) => <ImagemBanner key={b.id} banner={b} className="aspect-[16/6] md:aspect-[16/5]" prioridade={i === 0} />)}
      </Carrossel>
    </div>
  );
}

export async function BannerDuplo() {
  const banners = await carregar("duplo");
  if (banners.length === 0) return null;
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <Carrossel rotulo="Campanhas" itemClassName="w-full md:w-[calc(50%-6px)]">
        {banners.map((b) => <ImagemBanner key={b.id} banner={b} className="aspect-[16/6]" />)}
      </Carrossel>
    </div>
  );
}
```

`apps/distribuidorapetshop/app/_componentes/faixa-beneficios.tsx`:

```tsx
import { BENEFICIOS } from "@/lib/config-loja";
import { ICONES_BENEFICIO } from "./icones";

export function FaixaBeneficios() {
  return (
    <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-4 px-4 py-5 md:grid-cols-4">
      {BENEFICIOS.map((b) => {
        const Icone = ICONES_BENEFICIO[b.icone];
        return (
          <li key={b.titulo} className="flex items-center gap-3 text-marca">
            <Icone />
            <span className="text-xs leading-tight text-texto">
              <b className="block text-sm">{b.titulo}</b>
              {b.texto}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
```

`apps/distribuidorapetshop/app/_componentes/departamentos.tsx`:

```tsx
import Image from "next/image";
import Link from "next/link";
import { Carrossel } from "./carrossel";
import { TituloSecao } from "./prateleira";

export function Departamentos({ cards }: { cards: { nome: string; href: string; img: string }[] }) {
  if (cards.length === 0) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 py-6">
      <TituloSecao sobretitulo="Navegue" titulo="Por departamentos" />
      <Carrossel rotulo="Departamentos" itemClassName="w-[42%] sm:w-[23%] lg:w-[calc((100%-60px)/6)]">
        {cards.map((c) => (
          <Link key={c.href} href={c.href} className="block overflow-hidden rounded-lg bg-white shadow-[0_1px_3px_rgba(0,0,0,0.08)]">
            <div className="aspect-[4/3] bg-white p-3">
              <Image src={c.img} alt="" width={240} height={180} className="h-full w-full object-contain" unoptimized={c.img.endsWith(".svg")} />
            </div>
            <p className="bg-marca px-2 py-2 text-center text-sm font-semibold text-white">{c.nome}</p>
          </Link>
        ))}
      </Carrossel>
    </section>
  );
}
```

`apps/distribuidorapetshop/app/_componentes/marcas.tsx`:

```tsx
import Link from "next/link";
import { TituloSecao } from "./prateleira";

const CORES = ["bg-destaque", "bg-marca", "bg-oferta", "bg-marca-escuro", "bg-destaque-escuro"];

export function Marcas({ marcas }: { marcas: { nome: string; qtd: number }[] }) {
  if (marcas.length === 0) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 py-6">
      <TituloSecao sobretitulo="Conheça" titulo="Nossas marcas" />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {marcas.map((m, i) => (
          <li key={m.nome}>
            <Link href={`/busca?marca=${encodeURIComponent(m.nome)}`} className="block overflow-hidden rounded-lg bg-white shadow-[0_1px_3px_rgba(0,0,0,0.08)]">
              <span className="flex h-20 items-center justify-center px-3 text-center text-base font-bold text-texto">{m.nome}</span>
              <span className={`flex items-center justify-between px-3 py-2 text-xs font-semibold text-white ${CORES[i % CORES.length]}`}>
                {m.qtd} {m.qtd === 1 ? "produto" : "produtos"} <span>Ver mais</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
```

`apps/distribuidorapetshop/app/page.tsx` (substitui o provisório):

```tsx
import type { Metadata } from "next";
import { canonicalUrl } from "@mypet/core/seo";
import { clientConfig } from "@/client.config";
import { getArvoreLoja } from "@/lib/categorias-server";
import { PRATELEIRAS } from "@/lib/config-loja";
import { cardsDeDepartamento, hrefDaPrateleira, itensDaPrateleira, marcasEmDestaque } from "@/lib/home";
import { getVitrine } from "@/lib/vitrine-server";
import { BannerDuplo, BannerPrincipal, BannersVitrine } from "./_componentes/banners-home";
import { Departamentos } from "./_componentes/departamentos";
import { FaixaBeneficios } from "./_componentes/faixa-beneficios";
import { Marcas } from "./_componentes/marcas";
import { Prateleira } from "./_componentes/prateleira";

export const metadata: Metadata = {
  alternates: { canonical: canonicalUrl(clientConfig.domain, "/") },
};

export default async function Home() {
  const [itens, arvore] = await Promise.all([getVitrine(), getArvoreLoja()]);
  const prateleiras = PRATELEIRAS.map((p) => ({ p, itens: itensDaPrateleira(p, itens, arvore) })).filter((x) => x.itens.length > 0);
  const renderizar = (lista: typeof prateleiras) =>
    lista.map(({ p, itens: doBloco }) => (
      <Prateleira key={p.titulo} sobretitulo={p.sobretitulo} titulo={p.titulo} itens={doBloco} href={hrefDaPrateleira(p)} />
    ));

  return (
    <main>
      <h1 className="sr-only">Distribuidora Pet Shop — produtos para revenda em pet shops</h1>
      <BannersVitrine />
      <FaixaBeneficios />
      <BannerPrincipal />
      <Departamentos cards={cardsDeDepartamento(arvore, itens)} />
      {renderizar(prateleiras.slice(0, 2))}
      <BannerDuplo />
      {renderizar(prateleiras.slice(2))}
      <Marcas marcas={marcasEmDestaque(itens)} />
    </main>
  );
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter distribuidorapetshop test && pnpm --filter distribuidorapetshop exec tsc --noEmit && pnpm --filter distribuidorapetshop build`
Expected: PASS, tsc sem erros, build conclui. Se o build acusar acesso a dado não cacheado fora de `<Suspense>` na home, confira se `getBanners`, `getVitrine` e `getCategories` estão com `"use cache"` (estão, no core e na Tarefa 7) e se nenhum componente da home lê `cookies()`/`headers()`.

- [ ] **Step 5: Conferir no navegador**

Run: `pnpm --filter distribuidorapetshop dev` → `http://localhost:4107`.
Expected: sem banners cadastrados, aparece o banner institucional azul; faixa de benefícios com 4 itens; "Por departamentos" com as folhas da árvore (Peitorais, Coleiras, Roupinhas, Camas...); prateleiras Peitorais, Roupinhas, Coleiras, Camas (a de "Melhores ofertas" não aparece enquanto não houver `promo_price`); "Nossas marcas". Adicionar um produto simples pelo botão redondo atualiza o contador e o valor da cesta no topo. Confira em 375px de largura também.

- [ ] **Step 6: Commit**

```bash
git add apps/distribuidorapetshop/lib/home.ts apps/distribuidorapetshop/lib/home.test.ts apps/distribuidorapetshop/app/_componentes apps/distribuidorapetshop/app/page.tsx
git commit -m "feat(distribuidorapetshop): home no padrão Pague Menos (banners, departamentos, prateleiras, marcas)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 13: Página de categoria e busca (filtros, ordenação, paginação, SEO)

**Files:**
- Create: `apps/distribuidorapetshop/lib/textos-categorias.ts`
- Modify: `apps/distribuidorapetshop/lib/seo-loja.ts`, `lib/seo-loja.test.ts` (canonical da listagem)
- Create: `apps/distribuidorapetshop/app/_componentes/listagem.tsx`, `filtros.tsx`, `gaveta.tsx`, `listagem.test.tsx`
- Create: `apps/distribuidorapetshop/app/[...caminho]/page.tsx`
- Create: `apps/distribuidorapetshop/app/[...caminho]/_categoria/pagina-categoria.tsx`
- Create: `apps/distribuidorapetshop/app/busca/page.tsx`

**Interfaces:**
- Consumes: Tasks 7–11 (`getVitrine`, `lerFiltros`, `aplicarFiltros`, `ordenar`, `paginar`, `facetas`, `hrefListagem`, `buscar`, `ORDENS`, `getArvoreLoja`, `noPorSlug`, `caminhoAte`, `idsDaSubarvore`, `resolverCaminho`, `urlCategoria`, `itemListJsonLd`, `robotsDaListagem`, `Breadcrumb`, `CardProduto`), `getBanners` (`"categoria"`), `faqPageJsonLd`, `canonicalUrl`, `jsonLdScript`.
- Produces:
  - `canonicalDaListagem(caminho: string, f: Filtros): string` (caminho relativo: com `?page=N` só quando não há filtro e N > 1)
  - `TEXTOS_CATEGORIAS: Record<string, { texto: string; perguntas: { pergunta: string; resposta: string }[] }>`
  - `<Listagem ... />` (ver props no código)
  - `app/[...caminho]/page.tsx` exporta `generateMetadata` e a página; o ramo de produto é a Tarefa 14 (por enquanto, `notFound()`).

- [ ] **Step 1: Write the failing tests**

No fim de `apps/distribuidorapetshop/lib/seo-loja.test.ts`:

```ts
import { canonicalDaListagem } from "./seo-loja";

describe("canonicalDaListagem", () => {
  const base = { marcas: [], faixa: null, oferta: false, estoque: false, ordem: "relevancia" as const, pagina: 1 };
  it("página 1 e ordem não entram; página > 1 entra; filtro aponta para a base", () => {
    expect(canonicalDaListagem("/peitorais", base)).toBe("/peitorais");
    expect(canonicalDaListagem("/peitorais", { ...base, ordem: "a-z" })).toBe("/peitorais");
    expect(canonicalDaListagem("/peitorais", { ...base, pagina: 3 })).toBe("/peitorais?page=3");
    expect(canonicalDaListagem("/peitorais", { ...base, pagina: 3, oferta: true })).toBe("/peitorais");
  });
});
```

`apps/distribuidorapetshop/app/_componentes/listagem.test.tsx`:

```tsx
import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { CartProvider } from "@mypet/core/components/cart-provider";
import { lerFiltros } from "@/lib/listagem";
import type { ItemVitrine } from "@/lib/vitrine";
import { Listagem } from "./listagem";

const item = (n: number, over: Partial<ItemVitrine> = {}): ItemVitrine => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, nome: `Peitoral ${String(n).padStart(2, "0")}`, marca: n % 2 ? "Marca A" : "Marca B",
  slug: `peitoral-${n}`, img: "/p.jpg", categoriaId: "c1", preco: 10 + n, precoDe: null, descontoPct: null, emEstoque: true, temVariacoes: false, ...over,
});
const ITENS = Array.from({ length: 30 }, (_, i) => item(i + 1));

const renderizar = (sp: Record<string, string> = {}) =>
  render(
    <CartProvider storageKey="teste_listagem">
      <Listagem titulo="Peitorais" base="/peitorais" itensBase={ITENS} filtros={lerFiltros(sp)} caminho={[{ nome: "Peitorais", href: "/peitorais" }]} />
    </CartProvider>,
  );

describe("Listagem", () => {
  it("H1, contador e 24 cards na primeira página", () => {
    renderizar();
    expect(screen.getByRole("heading", { level: 1, name: "Peitorais" })).toBeInTheDocument();
    expect(screen.getByText("30 produtos")).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(24);
  });

  it("paginação com links rastreáveis", () => {
    renderizar();
    const pag = screen.getByRole("navigation", { name: "Paginação" });
    expect(within(pag).getByRole("link", { name: "2" })).toHaveAttribute("href", "/peitorais?page=2");
    expect(within(pag).getByRole("link", { name: "Próxima página" })).toHaveAttribute("href", "/peitorais?page=2");
  });

  it("filtro de marca aplicado reduz a lista e pode ser removido", () => {
    renderizar({ marca: "Marca A" });
    expect(screen.getByText("15 produtos")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Remover filtro Marca A/ })[0]).toHaveAttribute("href", "/peitorais");
  });

  it("sem resultado mostra mensagem e link para limpar", () => {
    renderizar({ faixa: "acima-300" });
    expect(screen.getByText("Nenhum produto encontrado com esses filtros.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Limpar filtros" })).toHaveAttribute("href", "/peitorais");
  });
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `pnpm --filter distribuidorapetshop exec vitest run lib/seo-loja.test.ts app/_componentes/listagem.test.tsx`
Expected: FAIL — `canonicalDaListagem` não exportado e `./listagem` (componente) não encontrado.

- [ ] **Step 3: Implement**

No fim de `apps/distribuidorapetshop/lib/seo-loja.ts`:

```ts
/** Canonical relativo da listagem: filtros apontam para a base; páginas > 1 são canônicas de si mesmas. */
export function canonicalDaListagem(caminho: string, f: Filtros): string {
  if (temFiltro(f) || f.pagina <= 1) return caminho;
  return `${caminho}?page=${f.pagina}`;
}
```

`apps/distribuidorapetshop/lib/textos-categorias.ts`:

```ts
/**
 * Texto de SEO e FAQ por categoria (slug do hub). Aparecem no fim da página da categoria,
 * e o FAQ também vira JSON-LD. Vazio na v1: preencher junto com a frente de SEO
 * ("Categorias e SEO da loja MKX"), usando a base de palavras-chave.
 */
export const TEXTOS_CATEGORIAS: Record<string, { texto: string; perguntas: { pergunta: string; resposta: string }[] }> = {};
```

`apps/distribuidorapetshop/app/_componentes/gaveta.tsx`:

```tsx
"use client";

import { useState, type ReactNode } from "react";

/** Botão que abre um painel por baixo (mobile): usado para "Filtrar". */
export function Gaveta({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  const [aberta, setAberta] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAberta(true)} className="h-10 flex-1 rounded-full border border-marca text-sm font-semibold text-marca lg:hidden">
        {rotulo}
      </button>
      {aberta && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden" role="dialog" aria-modal="true" aria-label={rotulo}>
          <button type="button" aria-label="Fechar" onClick={() => setAberta(false)} className="flex-1 bg-black/40" />
          <div className="max-h-[80vh] overflow-y-auto rounded-t-2xl bg-white p-4" onClick={(e) => (e.target as HTMLElement).closest("a") && setAberta(false)}>
            <div className="mb-2 flex items-center justify-between">
              <span className="font-bold text-texto">{rotulo}</span>
              <button type="button" onClick={() => setAberta(false)} aria-label="Fechar" className="h-10 w-10 text-2xl leading-none">×</button>
            </div>
            {children}
          </div>
        </div>
      )}
    </>
  );
}
```

`apps/distribuidorapetshop/app/_componentes/filtros.tsx`:

```tsx
import Link from "next/link";
import type { NoLoja } from "@/lib/categorias";
import { facetas, hrefListagem, type Filtros } from "@/lib/listagem";
import { urlCategoria } from "@/lib/seo-loja";
import type { ItemVitrine } from "@/lib/vitrine";

type Props = { itensBase: ItemVitrine[]; filtros: Filtros; base: string; extra?: Record<string, string>; subcategorias?: NoLoja[] };

function Opcao({ href, ativo, rotulo, qtd }: { href: string; ativo: boolean; rotulo: string; qtd: number }) {
  return (
    <li>
      <Link href={href} rel="nofollow" aria-current={ativo ? "true" : undefined} className="flex items-center gap-2 py-1 text-sm text-texto hover:text-marca">
        <span aria-hidden="true" className={`flex h-4 w-4 items-center justify-center rounded border ${ativo ? "border-marca bg-marca text-[10px] text-white" : "border-borda"}`}>{ativo ? "✓" : ""}</span>
        <span className="flex-1">{rotulo}</span>
        <span className="text-xs text-texto-suave">({qtd})</span>
      </Link>
    </li>
  );
}

export function Filtros({ itensBase, filtros: f, base, extra, subcategorias = [] }: Props) {
  const fc = facetas(itensBase);
  const h = (mudar: Partial<Filtros>) => hrefListagem(base, f, mudar, extra);
  return (
    <div className="space-y-6">
      {subcategorias.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-bold uppercase text-texto">Categorias</h2>
          <ul>
            {subcategorias.map((s) => (
              <li key={s.id}><Link href={urlCategoria(s.slug)} className="block py-1 text-sm text-texto hover:text-marca">{s.nome} <span className="text-xs text-texto-suave">({s.qtd})</span></Link></li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2 className="mb-2 text-sm font-bold uppercase text-texto">Disponibilidade</h2>
        <ul>
          <Opcao href={h({ oferta: !f.oferta })} ativo={f.oferta} rotulo="Em oferta" qtd={fc.oferta} />
          <Opcao href={h({ estoque: !f.estoque })} ativo={f.estoque} rotulo="Em estoque" qtd={fc.estoque} />
        </ul>
      </section>
      {fc.faixas.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-bold uppercase text-texto">Faixa de preço</h2>
          <ul>
            {fc.faixas.map((x) => (
              <Opcao key={x.id} href={h({ faixa: f.faixa === x.id ? null : x.id })} ativo={f.faixa === x.id} rotulo={x.rotulo} qtd={x.qtd} />
            ))}
          </ul>
        </section>
      )}
      {fc.marcas.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-bold uppercase text-texto">Marca</h2>
          <ul className="max-h-64 overflow-y-auto">
            {fc.marcas.map((m) => {
              const ativo = f.marcas.includes(m.nome);
              const marcas = ativo ? f.marcas.filter((x) => x !== m.nome) : [...f.marcas, m.nome];
              return <Opcao key={m.nome} href={h({ marcas })} ativo={ativo} rotulo={m.nome} qtd={m.qtd} />;
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
```

`apps/distribuidorapetshop/app/_componentes/listagem.tsx`:

```tsx
import Link from "next/link";
import { jsonLdScript } from "@mypet/core/seo";
import { clientConfig } from "@/client.config";
import type { NoLoja } from "@/lib/categorias";
import { FAIXAS, ORDENS, aplicarFiltros, hrefListagem, ordenar, paginar, temFiltro, type Filtros as TFiltros } from "@/lib/listagem";
import { itemListJsonLd } from "@/lib/seo-loja";
import type { ItemVitrine } from "@/lib/vitrine";
import { Breadcrumb } from "./breadcrumb";
import { CardProduto } from "./card-produto";
import { Filtros } from "./filtros";
import { Gaveta } from "./gaveta";

export type ListagemProps = {
  titulo: string;
  intro?: string;
  base: string;
  extra?: Record<string, string>;
  itensBase: ItemVitrine[];
  filtros: TFiltros;
  caminho: { nome: string; href: string }[];
  subcategorias?: NoLoja[];
  banner?: { imageUrl: string; title: string | null; linkUrl: string | null } | null;
  rodape?: React.ReactNode;
};

function paginasVisiveis(atual: number, total: number): number[] {
  const ini = Math.max(1, Math.min(atual - 2, total - 4));
  return Array.from({ length: Math.min(5, total) }, (_, i) => ini + i);
}

export function Listagem({ titulo, intro, base, extra, itensBase, filtros: f, caminho, subcategorias, banner, rodape }: ListagemProps) {
  const filtrados = ordenar(aplicarFiltros(itensBase, f), f.ordem);
  const pag = paginar(filtrados, f.pagina);
  const h = (mudar: Partial<TFiltros>) => hrefListagem(base, f, mudar, extra);
  const ordemAtual = ORDENS.find((o) => o.id === f.ordem)!;

  const chips = [
    ...f.marcas.map((m) => ({ rotulo: m, href: h({ marcas: f.marcas.filter((x) => x !== m) }) })),
    ...(f.faixa ? [{ rotulo: FAIXAS.find((x) => x.id === f.faixa)!.rotulo, href: h({ faixa: null }) }] : []),
    ...(f.oferta ? [{ rotulo: "Em oferta", href: h({ oferta: false }) }] : []),
    ...(f.estoque ? [{ rotulo: "Em estoque", href: h({ estoque: false }) }] : []),
  ];
  const limpar = hrefListagem(base, { ...f, marcas: [], faixa: null, oferta: false, estoque: false }, {}, extra);
  const filtrosUi = <Filtros itensBase={itensBase} filtros={f} base={base} extra={extra} subcategorias={subcategorias} />;

  return (
    <main className="mx-auto max-w-6xl px-4 pb-8">
      <Breadcrumb itens={caminho} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(itemListJsonLd(pag.itens, clientConfig.domain)) }} />
      {banner && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={banner.imageUrl} alt={banner.title ?? ""} className="mb-4 aspect-[16/4] w-full rounded-lg object-cover" />
      )}
      <h1 className="text-2xl font-bold text-texto md:text-3xl">{titulo}</h1>
      {intro && <p className="mt-1 max-w-3xl text-sm text-texto-suave">{intro}</p>}

      <div className="mt-4 grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block" aria-label="Filtros">{filtrosUi}</aside>
        <section>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <p className="text-sm text-texto-suave">{pag.total} {pag.total === 1 ? "produto" : "produtos"}</p>
            <div className="ml-auto flex w-full gap-2 sm:w-auto">
              <Gaveta rotulo="Filtrar">{filtrosUi}</Gaveta>
              <details className="relative flex-1 sm:flex-none">
                <summary className="flex h-10 cursor-pointer list-none items-center justify-center rounded-full border border-marca px-4 text-sm font-semibold text-marca">
                  Ordenar: {ordemAtual.rotulo}
                </summary>
                <ul className="absolute right-0 z-30 mt-1 w-52 rounded-lg bg-white py-1 shadow-lg">
                  {ORDENS.map((o) => (
                    <li key={o.id}>
                      <Link href={h({ ordem: o.id })} rel="nofollow" aria-current={o.id === f.ordem ? "true" : undefined} className={`block px-4 py-2 text-sm hover:bg-fundo ${o.id === f.ordem ? "font-bold text-marca" : "text-texto"}`}>{o.rotulo}</Link>
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          </div>

          {chips.length > 0 && (
            <ul className="mb-4 flex flex-wrap gap-2">
              {chips.map((c) => (
                <li key={c.rotulo}>
                  <Link href={c.href} aria-label={`Remover filtro ${c.rotulo}`} className="inline-flex items-center gap-1 rounded-full bg-marca-claro px-3 py-1 text-xs font-semibold text-marca">{c.rotulo} ×</Link>
                </li>
              ))}
              <li><Link href={limpar} className="px-2 py-1 text-xs font-semibold text-destaque">Limpar tudo</Link></li>
            </ul>
          )}

          {pag.total === 0 ? (
            <div className="rounded-lg bg-white p-8 text-center">
              <p className="text-texto">Nenhum produto encontrado com esses filtros.</p>
              {temFiltro(f) && <Link href={limpar} className="mt-3 inline-block font-semibold text-marca">Limpar filtros</Link>}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {pag.itens.map((i, idx) => <CardProduto key={i.id} item={i} prioridade={idx < 4} />)}
            </div>
          )}

          {pag.totalPaginas > 1 && (
            <nav aria-label="Paginação" className="mt-8 flex items-center justify-center gap-1">
              {pag.pagina > 1 && <Link href={h({ pagina: pag.pagina - 1 })} aria-label="Página anterior" className="flex h-10 w-10 items-center justify-center rounded-full text-marca hover:bg-white">‹</Link>}
              {paginasVisiveis(pag.pagina, pag.totalPaginas).map((n) =>
                n === pag.pagina ? (
                  <span key={n} aria-current="page" className="flex h-10 w-10 items-center justify-center rounded-full bg-marca font-bold text-white">{n}</span>
                ) : (
                  <Link key={n} href={h({ pagina: n })} className="flex h-10 w-10 items-center justify-center rounded-full text-texto hover:bg-white">{n}</Link>
                ),
              )}
              {pag.pagina < pag.totalPaginas && <Link href={h({ pagina: pag.pagina + 1 })} aria-label="Próxima página" className="flex h-10 w-10 items-center justify-center rounded-full text-marca hover:bg-white">›</Link>}
            </nav>
          )}
          {rodape}
        </section>
      </div>
    </main>
  );
}
```

`apps/distribuidorapetshop/app/[...caminho]/_categoria/pagina-categoria.tsx`:

```tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getBanners } from "@mypet/core/banners";
import type { Channel } from "@mypet/core/channels";
import { canonicalUrl, faqPageJsonLd, jsonLdScript } from "@mypet/core/seo";
import { clientConfig } from "@/client.config";
import { caminhoAte, idsDaSubarvore, noPorSlug } from "@/lib/categorias";
import { getArvoreLoja } from "@/lib/categorias-server";
import type { Filtros } from "@/lib/listagem";
import { canonicalDaListagem, robotsDaListagem, urlCategoria } from "@/lib/seo-loja";
import { TEXTOS_CATEGORIAS } from "@/lib/textos-categorias";
import { getVitrine } from "@/lib/vitrine-server";
import { Listagem } from "../../_componentes/listagem";

const intro = (nome: string, qtd: number) =>
  `${qtd} ${qtd === 1 ? "produto" : "produtos"} de ${nome.toLowerCase()} para revenda no seu pet shop, com até 3x sem juros e entrega para todo o Brasil.`;

export async function metadataCategoria(slug: string, f: Filtros): Promise<Metadata> {
  const no = noPorSlug(await getArvoreLoja(), slug);
  if (!no) return { title: "Página não encontrada" };
  return {
    title: `${no.nome} para revenda`,
    description: intro(no.nome, no.qtd),
    alternates: { canonical: canonicalUrl(clientConfig.domain, canonicalDaListagem(urlCategoria(slug), f)) },
    robots: robotsDaListagem(f),
  };
}

export async function PaginaCategoria({ slug, filtros }: { slug: string; filtros: Filtros }) {
  const [itens, arvore] = await Promise.all([getVitrine(), getArvoreLoja()]);
  const no = noPorSlug(arvore, slug);
  if (!no) notFound();
  const ids = new Set(idsDaSubarvore(no));
  const itensBase = itens.filter((i) => i.categoriaId !== null && ids.has(i.categoriaId));
  const [banner] = await getBanners(clientConfig.catalogChannel as Channel, "categoria", no.id);
  const textos = TEXTOS_CATEGORIAS[slug];

  return (
    <Listagem
      titulo={no.nome}
      intro={intro(no.nome, no.qtd)}
      base={urlCategoria(slug)}
      itensBase={itensBase}
      filtros={filtros}
      caminho={caminhoAte(arvore, slug).map((n) => ({ nome: n.nome, href: urlCategoria(n.slug) }))}
      subcategorias={no.filhos}
      banner={banner ?? null}
      rodape={
        textos && (
          <div className="mt-10 rounded-lg bg-white p-6 text-sm leading-6 text-texto-suave">
            <p className="whitespace-pre-line">{textos.texto}</p>
            {textos.perguntas.length > 0 && (
              <>
                <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(faqPageJsonLd(textos.perguntas)) }} />
                <h2 className="mt-6 text-lg font-bold text-texto">Perguntas frequentes</h2>
                {textos.perguntas.map((q) => (
                  <details key={q.pergunta} className="border-b border-borda py-3">
                    <summary className="cursor-pointer font-semibold text-texto">{q.pergunta}</summary>
                    <p className="mt-2">{q.resposta}</p>
                  </details>
                ))}
              </>
            )}
          </div>
        )
      }
    />
  );
}
```

`apps/distribuidorapetshop/app/[...caminho]/page.tsx`:

```tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { resolverCaminho } from "@/lib/categorias";
import { lerFiltros, type ParamsBusca } from "@/lib/listagem";
import { PaginaCategoria, metadataCategoria } from "./_categoria/pagina-categoria";

type Props = { params: Promise<{ caminho: string[] }>; searchParams: Promise<ParamsBusca> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const rota = resolverCaminho((await params).caminho);
  if (rota.tipo === "categoria") return metadataCategoria(rota.slug, lerFiltros(await searchParams));
  return { title: "Página não encontrada" };
}

export default function Pagina(props: Props) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-6xl px-4 py-10 text-texto-suave">Carregando…</p>}>
      <Conteudo {...props} />
    </Suspense>
  );
}

async function Conteudo({ params, searchParams }: Props) {
  const rota = resolverCaminho((await params).caminho);
  if (rota.tipo === "categoria") return <PaginaCategoria slug={rota.slug} filtros={lerFiltros(await searchParams)} />;
  notFound();
}
```

`apps/distribuidorapetshop/app/busca/page.tsx`:

```tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { buscar, lerFiltros, type ParamsBusca } from "@/lib/listagem";
import { getVitrine } from "@/lib/vitrine-server";
import { Listagem } from "../_componentes/listagem";

type Props = { searchParams: Promise<ParamsBusca> };

export const metadata: Metadata = { title: "Busca", robots: { index: false, follow: true } };

export default function PaginaBusca(props: Props) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-6xl px-4 py-10 text-texto-suave">Buscando…</p>}>
      <Resultado {...props} />
    </Suspense>
  );
}

async function Resultado({ searchParams }: Props) {
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim() ?? "";
  const filtros = lerFiltros(sp);
  const itens = buscar(await getVitrine(), q);
  const titulo = q ? `Resultados para "${q}"` : filtros.oferta ? "Ofertas" : "Todos os produtos";
  return (
    <Listagem
      titulo={titulo}
      base="/busca"
      extra={q ? { q } : undefined}
      itensBase={itens}
      filtros={filtros}
      caminho={[{ nome: titulo, href: q ? `/busca?q=${encodeURIComponent(q)}` : "/busca" }]}
    />
  );
}
```

- [ ] **Step 4: Run to verify they pass**

Run: `pnpm --filter distribuidorapetshop test && pnpm --filter distribuidorapetshop exec tsc --noEmit && pnpm --filter distribuidorapetshop build`
Expected: PASS, tsc limpo, build conclui.

- [ ] **Step 5: Conferir no navegador**

`pnpm --filter distribuidorapetshop dev`, depois:
- `http://localhost:4107/guias-coleiras-e-peitorais-peitorais`: breadcrumb Início › Guias, Coleiras e Peitorais › Peitorais; contador; grid de 4 colunas com a coluna de filtros à esquerda no desktop; 2 colunas e botões "Filtrar"/"Ordenar" no mobile.
- Clicar em uma marca filtra e mostra o chip; "Ordenar: Menor preço" reordena; a paginação aparece se houver mais de 24.
- Ver o código-fonte: `<link rel="canonical" href="https://www.distribuidorapetshop.com.br/guias-coleiras-e-peitorais-peitorais">` e, com `?marca=...`, `<meta name="robots" content="noindex, follow">`.
- `http://localhost:4107/busca?q=peitoral` lista resultados; `/busca?oferta=1` mostra "Ofertas" (vazio enquanto não houver `promo_price`).
- `http://localhost:4107/nao-existe` mostra a página "Página não encontrada".
- Some o total de produtos das categorias de nível 1 e compare com o número anotado na Tarefa 7, passo 6.

- [ ] **Step 6: Commit**

```bash
git add apps/distribuidorapetshop/lib/seo-loja.ts apps/distribuidorapetshop/lib/seo-loja.test.ts apps/distribuidorapetshop/lib/textos-categorias.ts apps/distribuidorapetshop/app/_componentes "apps/distribuidorapetshop/app/[...caminho]" apps/distribuidorapetshop/app/busca
git commit -m "feat(distribuidorapetshop): página de categoria e busca com filtros, ordenação e paginação

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 14: Página de produto (galeria, compra, especificações, relacionados, SEO)

**Files:**
- Create: `apps/distribuidorapetshop/lib/produto.ts`, `lib/produto.test.ts`
- Create: `apps/distribuidorapetshop/lib/produto-server.ts`
- Create: `apps/distribuidorapetshop/app/[...caminho]/_produto/galeria.tsx`
- Create: `apps/distribuidorapetshop/app/[...caminho]/_produto/buy-box.tsx`, `buy-box.test.tsx`
- Create: `apps/distribuidorapetshop/app/[...caminho]/_produto/pagina-produto.tsx`
- Modify: `apps/distribuidorapetshop/app/[...caminho]/page.tsx`

**Interfaces:**
- Consumes: `effectivePrice`, `discountPercent` (Task 1), `opts.path` do JSON-LD (Task 4), `getProductById`, `getProductIdBySlug` (`@mypet/core/catalog`), `VariantSelector`, `useSelectedVariant` (`@mypet/core/components/variant-selector`), Tasks 7–13.
- Produces:
  - `type LinhaPrecoProduto = { product_id: string; sale_price: number | string | null; promo_price: number | string | null }`
  - `type VarianteLoja = ProductVariant & { precoDe: number | null; descontoPct: number | null }`
  - `type ProdutoCompra = { id: string; nome: string; marca: string | null; sku: string; barcode: string | null; img: string; salePrice: number | null; priceLabel: string | null; precoDe: number | null; descontoPct: number | null; stockQty: number | null; variants: VarianteLoja[] }`
  - `montarProdutoLoja(produto, linhas)`, `variantesDaCompra(p: ProdutoCompra): VarianteLoja[]`, `galeria(p: { img: string; variants: { img: string }[] }): string[]`, `nomeDoProduto(p: { name: string; channelTitle: string | null }): string`, `precoAPartirDe(p: { salePrice: number | null; variants: { salePrice: number | null }[] }): number | null`
  - `getProdutoLoja(slug): Promise<ProdutoLoja | null>`, `getSlugDoProduto(id): Promise<string | null>`
  - `<BuyBox produto={ProdutoCompra} online={boolean} />`, `<Galeria produto={ProdutoCompra} nome={string} />`
  - `metadataProduto(slug)`, `<PaginaProduto slug />`

- [ ] **Step 1: Write the failing tests**

`apps/distribuidorapetshop/lib/produto.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import type { ProductVariant } from "@mypet/core/catalog-utils";
import { galeria, montarProdutoLoja, nomeDoProduto, precoAPartirDe, variantesDaCompra, type ProdutoCompra } from "./produto";

const variante = (id: string, img: string): ProductVariant => ({ id, name: `Var ${id}`, sku: id, barcode: null, img, axis: [{ eixo: "Tamanho", valor: id }], salePrice: 1, priceLabel: "R$ 1,00", stockQty: 1 });

describe("montarProdutoLoja", () => {
  it("aplica a promoção no produto e em cada variação; sem linha fica sem preço", () => {
    const p = montarProdutoLoja(
      { id: "p", salePrice: 50, priceLabel: "R$ 50,00", variants: [variante("v1", "/1.jpg"), variante("v2", "/2.jpg")] },
      [
        { product_id: "p", sale_price: 50, promo_price: 40 },
        { product_id: "v1", sale_price: "30", promo_price: null },
      ],
    );
    expect(p).toMatchObject({ salePrice: 40, precoDe: 50, descontoPct: 20 });
    expect(p.priceLabel).toMatch(/R\$\s40,00/);
    expect(p.variants[0]).toMatchObject({ id: "v1", salePrice: 30, precoDe: null, descontoPct: null });
    expect(p.variants[1]).toMatchObject({ id: "v2", salePrice: null, priceLabel: null });
  });
});

describe("variantesDaCompra", () => {
  it("produto simples vira uma variação dele mesmo", () => {
    const compra: ProdutoCompra = { id: "p", nome: "Cama", marca: null, sku: "C1", barcode: "789", img: "/c.jpg", salePrice: 99, priceLabel: "R$ 99,00", precoDe: null, descontoPct: null, stockQty: 3, variants: [] };
    expect(variantesDaCompra(compra)).toEqual([
      { id: "p", name: "Cama", sku: "C1", barcode: "789", img: "/c.jpg", axis: [], salePrice: 99, priceLabel: "R$ 99,00", stockQty: 3, precoDe: null, descontoPct: null },
    ]);
  });
});

describe("galeria", () => {
  it("foto principal e das variações, sem repetir nem placeholder", () => {
    expect(galeria({ img: "/a.jpg", variants: [{ img: "/b.jpg" }, { img: "/a.jpg" }, { img: "/placeholder-produto.svg" }] })).toEqual(["/a.jpg", "/b.jpg"]);
    expect(galeria({ img: "/placeholder-produto.svg", variants: [] })).toEqual(["/placeholder-produto.svg"]);
  });
});

describe("nomeDoProduto e precoAPartirDe", () => {
  it("título do canal tem prioridade", () => {
    expect(nomeDoProduto({ name: "CAMA EUROPA", channelTitle: " Cama Europa Gorgurinho " })).toBe("Cama Europa Gorgurinho");
    expect(nomeDoProduto({ name: "Cama Europa", channelTitle: null })).toBe("Cama Europa");
  });
  it("menor preço entre o produto e as variações", () => {
    expect(precoAPartirDe({ salePrice: null, variants: [{ salePrice: 30 }, { salePrice: null }, { salePrice: 25 }] })).toBe(25);
    expect(precoAPartirDe({ salePrice: null, variants: [] })).toBeNull();
  });
});
```

`apps/distribuidorapetshop/app/[...caminho]/_produto/buy-box.test.tsx`:

```tsx
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ClientConfigProvider } from "@mypet/core/theme";
import { CartProvider } from "@mypet/core/components/cart-provider";
import { clientConfig } from "@/client.config";
import type { ProdutoCompra } from "@/lib/produto";
import { BuyBox } from "./buy-box";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), busca: "" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace }),
  useSearchParams: () => new URLSearchParams(nav.busca),
}));

const ID = "11111111-1111-4111-8111-111111111111";
const simples = (over: Partial<ProdutoCompra> = {}): ProdutoCompra => ({
  id: ID, nome: "Kit Peitoral Premium", marca: "Distribuidora", sku: "KPP12", barcode: null, img: "/k.jpg",
  salePrice: 96, priceLabel: "R$ 96,00", precoDe: 120, descontoPct: 20, stockQty: 10, variants: [], ...over,
});
const renderizar = (p: ProdutoCompra) =>
  render(
    <ClientConfigProvider config={clientConfig}>
      <CartProvider storageKey="teste_pdp">
        <BuyBox produto={p} online={false} />
      </CartProvider>
    </ClientConfigProvider>,
  );

beforeEach(() => {
  localStorage.clear();
  nav.push.mockReset();
  nav.busca = "";
});

describe("BuyBox", () => {
  it("mostra marca, nome, selo, de/por e parcela", () => {
    renderizar(simples());
    expect(screen.getByRole("heading", { level: 1, name: "Kit Peitoral Premium" })).toBeInTheDocument();
    expect(screen.getByText("Oferta -20%")).toBeInTheDocument();
    expect(screen.getByText(/R\$\s120,00/)).toBeInTheDocument();
    expect(screen.getAllByText(/R\$\s96,00/).length).toBeGreaterThan(0);
    expect(screen.getByText(/até 2x de R\$\s48,00 sem juros/)).toBeInTheDocument();
  });

  it("adiciona a quantidade escolhida com o preço promocional", () => {
    renderizar(simples());
    fireEvent.click(screen.getByRole("button", { name: "Aumentar quantidade" }));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar à cesta" }));
    const cesta = JSON.parse(localStorage.getItem("teste_pdp") ?? "{}");
    expect(cesta.items[0]).toMatchObject({ id: ID, qty: 2, unitPrice: 96, listPrice: 120 });
    expect(screen.getByRole("status")).toHaveTextContent("2 unidades adicionadas à cesta.");
  });

  it("Comprar agora adiciona e vai para a cesta", () => {
    renderizar(simples());
    fireEvent.click(screen.getByRole("button", { name: "Comprar agora" }));
    expect(nav.push).toHaveBeenCalledWith("/carrinho");
  });

  it("sem estoque troca a compra pela consulta no WhatsApp", () => {
    renderizar(simples({ stockQty: 0 }));
    expect(screen.queryByRole("button", { name: "Adicionar à cesta" })).toBeNull();
    expect(screen.getByRole("link", { name: "Consultar no WhatsApp" })).toHaveAttribute("href", expect.stringContaining("https://wa.me/"));
  });

  it("trocar a variação troca o preço", () => {
    renderizar(
      simples({
        salePrice: null, priceLabel: null, precoDe: null, descontoPct: null,
        variants: [
          { id: "22222222-2222-4222-8222-222222222222", name: "Peitoral P", sku: "PP", barcode: null, img: "/p.jpg", axis: [{ eixo: "Tamanho", valor: "P" }], salePrice: 30, priceLabel: "R$ 30,00", stockQty: 5, precoDe: null, descontoPct: null },
          { id: "33333333-3333-4333-8333-333333333333", name: "Peitoral G", sku: "PG", barcode: null, img: "/g.jpg", axis: [{ eixo: "Tamanho", valor: "G" }], salePrice: 40, priceLabel: "R$ 40,00", stockQty: 5, precoDe: null, descontoPct: null },
        ],
      }),
    );
    expect(screen.getAllByText(/R\$\s30,00/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "G" }));
    expect(screen.getAllByText(/R\$\s40,00/).length).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `pnpm --filter distribuidorapetshop exec vitest run lib/produto.test.ts "app/[...caminho]/_produto"`
Expected: FAIL — módulos não encontrados.

- [ ] **Step 3: Implement**

`apps/distribuidorapetshop/lib/produto.ts`:

```ts
import { discountPercent, effectivePrice } from "@mypet/core/channel-price";
import { PLACEHOLDER_IMAGE, formatPrice, type ProductVariant } from "@mypet/core/catalog-utils";
import { hasSellablePrice } from "@mypet/core/retail";
import { nomeLegivel } from "@mypet/core/seo";

export type LinhaPrecoProduto = { product_id: string; sale_price: number | string | null; promo_price: number | string | null };
export type VarianteLoja = ProductVariant & { precoDe: number | null; descontoPct: number | null };

export type ProdutoCompra = {
  id: string;
  nome: string;
  marca: string | null;
  sku: string;
  barcode: string | null;
  img: string;
  salePrice: number | null;
  priceLabel: string | null;
  precoDe: number | null;
  descontoPct: number | null;
  stockQty: number | null;
  variants: VarianteLoja[];
};

type ComPreco = { id: string; salePrice: number | null; priceLabel: string | null };

function aplicar<T extends ComPreco>(alvo: T, porId: Map<string, LinhaPrecoProduto>) {
  const ef = effectivePrice(porId.get(alvo.id) ?? null);
  const preco = ef?.price ?? null;
  return {
    ...alvo,
    salePrice: preco,
    priceLabel: formatPrice(preco),
    precoDe: ef?.listPrice ?? null,
    descontoPct: ef ? discountPercent(ef.price, ef.listPrice) : null,
  };
}

/** Troca o preço do cadastro pelo preço efetivo do canal (promoção válida) no produto e nas variações. */
export function montarProdutoLoja<T extends ComPreco & { variants: ProductVariant[] }>(produto: T, linhas: LinhaPrecoProduto[]) {
  const porId = new Map(linhas.map((l) => [l.product_id, l]));
  const variants: VarianteLoja[] = produto.variants.map((v) => aplicar(v, porId));
  return { ...aplicar(produto, porId), variants };
}

export function variantesDaCompra(p: ProdutoCompra): VarianteLoja[] {
  if (p.variants.length > 0) return p.variants;
  return [
    { id: p.id, name: p.nome, sku: p.sku, barcode: p.barcode, img: p.img, axis: [], salePrice: p.salePrice, priceLabel: p.priceLabel, stockQty: p.stockQty, precoDe: p.precoDe, descontoPct: p.descontoPct },
  ];
}

export function galeria(p: { img: string; variants: { img: string }[] }): string[] {
  const unicas = [...new Set([p.img, ...p.variants.map((v) => v.img)].filter((u) => u && u !== PLACEHOLDER_IMAGE))];
  return unicas.length > 0 ? unicas : [PLACEHOLDER_IMAGE];
}

export function nomeDoProduto(p: { name: string; channelTitle: string | null }): string {
  return p.channelTitle?.trim() || nomeLegivel(p.name);
}

export function precoAPartirDe(p: { salePrice: number | null; variants: { salePrice: number | null }[] }): number | null {
  const precos = [p.salePrice, ...p.variants.map((v) => v.salePrice)].filter(hasSellablePrice);
  return precos.length > 0 ? Math.min(...precos) : null;
}
```

`apps/distribuidorapetshop/lib/produto-server.ts`:

```ts
import { cacheLife, cacheTag } from "next/cache";
import { getProductById, getProductIdBySlug } from "@mypet/core/catalog";
import { getCatalogClient } from "@mypet/core/supabase";
import { clientConfig } from "@/client.config";
import { montarProdutoLoja, type LinhaPrecoProduto } from "./produto";

const CANAL = clientConfig.catalogChannel;

async function getPrecosCanal(ids: string[]): Promise<LinhaPrecoProduto[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");
  const { data, error } = await getCatalogClient()
    .from("product_channel_prices")
    .select("product_id, sale_price, promo_price")
    .eq("channel", CANAL)
    .in("product_id", ids);
  if (error) throw new Error(`[produto] preços: ${error.message}`);
  return (data ?? []) as LinhaPrecoProduto[];
}

export async function getSlugDoProduto(id: string): Promise<string | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");
  const { data } = await getCatalogClient().from("product_channel_links").select("slug").eq("channel", CANAL).eq("product_id", id).maybeSingle();
  return (data?.slug as string | null | undefined) ?? null;
}

export async function getProdutoLoja(slug: string) {
  const id = await getProductIdBySlug(slug, CANAL);
  if (!id) return null;
  const produto = await getProductById(id, CANAL);
  if (!produto) return null;
  const precos = await getPrecosCanal([produto.id, ...produto.variants.map((v) => v.id)]);
  return montarProdutoLoja(produto, precos);
}

export type ProdutoLoja = NonNullable<Awaited<ReturnType<typeof getProdutoLoja>>>;
```

`apps/distribuidorapetshop/app/[...caminho]/_produto/buy-box.tsx`:

```tsx
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatBRL } from "@mypet/core/catalog-utils";
import { useCart } from "@mypet/core/components/cart-provider";
import { VariantSelector, useSelectedVariant } from "@mypet/core/components/variant-selector";
import { hasSellablePrice, inStockFromQty, installmentLabel } from "@mypet/core/retail";
import { buildProductInterestMessage, buildWhatsAppLink } from "@mypet/core/whatsapp";
import { EMPRESA, RETAIL } from "@/lib/empresa";
import { variantesDaCompra, type ProdutoCompra, type VarianteLoja } from "@/lib/produto";

export function BuyBox({ produto, online }: { produto: ProdutoCompra; online: boolean }) {
  const variantes = variantesDaCompra(produto);
  const { selected, select } = useSelectedVariant(variantes);
  const v = selected as VarianteLoja;
  const [qtd, setQtd] = useState(1);
  const [aviso, setAviso] = useState("");
  const { addItem } = useCart();
  const router = useRouter();

  const preco = v.salePrice;
  const temPreco = hasSellablePrice(preco);
  const emEstoque = inStockFromQty(v.stockQty) !== false;
  const vendavel = temPreco && emEstoque;
  const max = typeof v.stockQty === "number" && v.stockQty > 0 ? v.stockQty : 999;
  const parcela = vendavel ? installmentLabel(preco, RETAIL.installments) : null;
  const consulta = buildWhatsAppLink(EMPRESA.whatsapp, buildProductInterestMessage(produto.variants.length > 0 ? v.name : produto.nome));

  const linha = () => ({
    id: v.id,
    name: produto.variants.length > 0 ? v.name : produto.nome,
    sku: v.sku,
    brand: produto.marca,
    img: v.img,
    unitPrice: preco as number,
    ...(v.precoDe !== null ? { listPrice: v.precoDe } : {}),
  });
  const adicionar = () => {
    addItem(linha(), qtd);
    setAviso(`${qtd} ${qtd === 1 ? "unidade adicionada" : "unidades adicionadas"} à cesta.`);
  };
  const comprarAgora = () => {
    addItem(linha(), qtd);
    router.push("/carrinho");
  };
  const trocar = (id: string) => {
    select(id);
    setQtd(1);
    setAviso("");
  };
  // `online` é usado pela Tarefa 15 (cálculo de frete).
  void online;

  return (
    <div>
      {produto.marca && (
        <Link href={`/busca?marca=${encodeURIComponent(produto.marca)}`} className="text-sm font-bold uppercase text-marca hover:underline">{produto.marca}</Link>
      )}
      <h1 className="mt-1 text-2xl font-semibold leading-tight text-texto">{produto.nome}</h1>
      <p className="mt-1 text-xs text-texto-suave">
        Cód.: {v.sku || produto.sku}
        {v.barcode ? ` · EAN ${v.barcode}` : ""}
      </p>

      <div className="mt-4 rounded-lg border border-borda p-4">
        {v.descontoPct !== null && (
          <span className="mb-2 inline-block rounded bg-destaque-claro px-2 py-0.5 text-xs font-semibold text-destaque">Oferta -{v.descontoPct}%</span>
        )}
        {v.precoDe !== null && (
          <p className="text-sm text-texto-suave">de <s>{formatBRL(v.precoDe)}</s> por</p>
        )}
        {temPreco ? <p className="text-3xl font-bold text-marca">{formatBRL(preco)}</p> : <p className="text-lg font-semibold text-texto">Preço sob consulta</p>}
        {parcela && <p className="text-sm text-texto-suave">{parcela}</p>}
        <p className={`mt-2 text-sm font-semibold ${emEstoque ? "text-green-700" : "text-texto-suave"}`}>{emEstoque ? "Em estoque" : "Indisponível no momento"}</p>
      </div>

      <div className="mt-4">
        <VariantSelector variants={variantes} selectedId={v.id} onSelect={trocar} />
      </div>

      {vendavel ? (
        <div className="mt-4 grid gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 items-center rounded-full border border-borda">
              <button type="button" onClick={() => setQtd((q) => Math.max(1, q - 1))} aria-label="Diminuir quantidade" className="h-12 w-10 text-xl">−</button>
              <input
                aria-label="Quantidade"
                inputMode="numeric"
                value={qtd}
                onChange={(e) => {
                  const n = Number.parseInt(e.target.value.replace(/\D/g, ""), 10);
                  setQtd(Number.isFinite(n) ? Math.min(max, Math.max(1, n)) : 1);
                }}
                className="w-12 text-center font-bold outline-none"
              />
              <button type="button" onClick={() => setQtd((q) => Math.min(max, q + 1))} aria-label="Aumentar quantidade" className="h-12 w-10 text-xl">+</button>
            </div>
            <button type="button" onClick={adicionar} className="h-12 flex-1 rounded-full bg-marca px-6 font-semibold text-white hover:bg-marca-escuro">Adicionar à cesta</button>
          </div>
          <button type="button" onClick={comprarAgora} className="h-12 rounded-full bg-destaque font-semibold text-white hover:bg-destaque-escuro">Comprar agora</button>
          <p role="status" className="min-h-5 text-sm font-semibold text-green-700">{aviso}</p>
        </div>
      ) : (
        <a href={consulta} target="_blank" rel="noopener noreferrer" className="mt-4 flex h-12 items-center justify-center rounded-full border-2 border-green-600 font-semibold text-green-700">
          Consultar no WhatsApp
        </a>
      )}

      <ul className="mt-6 grid gap-2 text-sm text-texto-suave">
        <li>🔒 Compra segura: pagamento processado pelo Asaas</li>
        <li>🚚 Entrega para todo o Brasil, frete calculado pelo CEP</li>
        <li>↩️ Troca e devolução em até 7 dias — <Link href="/politicas/troca-e-devolucao" className="text-marca underline">ver política</Link></li>
      </ul>

      {vendavel && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-borda bg-white p-3 md:hidden">
          <span className="flex-1 text-lg font-bold text-marca">{formatBRL(preco)}</span>
          <button type="button" onClick={adicionar} className="h-11 rounded-full bg-marca px-5 text-sm font-semibold text-white">Adicionar</button>
        </div>
      )}
    </div>
  );
}
```

`apps/distribuidorapetshop/app/[...caminho]/_produto/galeria.tsx`:

```tsx
"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useSelectedVariant } from "@mypet/core/components/variant-selector";
import { galeria, variantesDaCompra, type ProdutoCompra } from "@/lib/produto";

export function Galeria({ produto, nome }: { produto: ProdutoCompra; nome: string }) {
  const imagens = galeria(produto);
  const { selected } = useSelectedVariant(variantesDaCompra(produto));
  const [atual, setAtual] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const trilho = useRef<HTMLDivElement>(null);

  const irPara = (i: number) => {
    setAtual(i);
    const el = trilho.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };

  // Escolher uma variação mostra a foto dela (no desktop e no carrossel do mobile).
  useEffect(() => {
    const idx = imagens.indexOf(selected.img);
    if (idx >= 0) irPara(idx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected.id]);

  const src = imagens[atual] ?? imagens[0];
  return (
    <>
      {/* Mobile: troca de foto deslizando, com bolinhas. */}
      <div className="md:hidden">
        <div
          ref={trilho}
          onScroll={(e) => {
            const el = e.currentTarget;
            const i = Math.round(el.scrollLeft / el.clientWidth);
            if (i !== atual) setAtual(i);
          }}
          className="sem-barra flex snap-x snap-mandatory overflow-x-auto rounded-lg bg-white"
        >
          {imagens.map((img, i) => (
            <div key={img} className="relative aspect-square w-full shrink-0 snap-center">
              <Image src={img} alt={i === 0 ? nome : ""} fill priority={i === 0} sizes="100vw" className="object-contain" unoptimized={img.endsWith(".svg")} />
            </div>
          ))}
        </div>
        {imagens.length > 1 && (
          <div className="mt-2 flex justify-center gap-2">
            {imagens.map((img, i) => (
              <button
                key={img}
                type="button"
                onClick={() => irPara(i)}
                aria-label={`Ver foto ${i + 1} de ${imagens.length}`}
                aria-current={i === atual}
                className={`h-2.5 w-2.5 rounded-full ${i === atual ? "bg-marca" : "bg-borda"}`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Desktop: miniaturas verticais e zoom no hover. */}
      <div className="hidden gap-3 md:flex">
      {imagens.length > 1 && (
        <ul aria-label="Fotos do produto" className="sem-barra flex max-h-[480px] flex-col gap-2 overflow-y-auto">
          {imagens.map((img, i) => (
            <li key={img} className="shrink-0">
              <button
                type="button"
                onClick={() => setAtual(i)}
                aria-label={`Miniatura ${i + 1} de ${imagens.length}`}
                aria-current={i === atual}
                className={`block h-16 w-16 overflow-hidden rounded border-2 bg-white ${i === atual ? "border-marca" : "border-borda"}`}
              >
                <Image src={img} alt="" width={64} height={64} className="h-full w-full object-contain" unoptimized={img.endsWith(".svg")} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div
        className="relative aspect-square flex-1 cursor-zoom-in overflow-hidden rounded-lg bg-white"
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
        }}
        onMouseLeave={() => setZoom(null)}
      >
        <Image
          src={src}
          alt={nome}
          fill
          priority
          sizes="(max-width: 768px) 100vw, 520px"
          className="object-contain transition-transform duration-150"
          style={zoom ? { transform: "scale(2)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
          unoptimized={src.endsWith(".svg")}
        />
      </div>
      </div>
    </>
  );
}
```

`apps/distribuidorapetshop/app/[...caminho]/_produto/pagina-produto.tsx`:

```tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { formatBRL } from "@mypet/core/catalog-utils";
import { checkoutOptions } from "@mypet/core/features";
import { canonicalUrl, jsonLdScript, metaDescription, productGroupJsonLd, productJsonLd } from "@mypet/core/seo";
import { clientConfig } from "@/client.config";
import { caminhoAte } from "@/lib/categorias";
import { getArvoreLoja } from "@/lib/categorias-server";
import { ordenar } from "@/lib/listagem";
import { nomeDoProduto, precoAPartirDe, type ProdutoCompra } from "@/lib/produto";
import { getProdutoLoja, getSlugDoProduto } from "@/lib/produto-server";
import { urlCategoria, urlProduto } from "@/lib/seo-loja";
import { getVitrine } from "@/lib/vitrine-server";
import { Breadcrumb } from "../../_componentes/breadcrumb";
import { Prateleira } from "../../_componentes/prateleira";
import { BuyBox } from "./buy-box";
import { Galeria } from "./galeria";

const DIAS_PARA_DEVOLUCAO = 7;

export async function metadataProduto(slug: string): Promise<Metadata> {
  const p = await getProdutoLoja(slug);
  if (!p) return { title: "Produto não encontrado" };
  const nome = nomeDoProduto(p);
  const preco = precoAPartirDe(p);
  const desc = metaDescription(
    p.channelMetaDescription ?? p.channelDescription ?? p.description,
    `Compre ${nome} para revenda na ${clientConfig.name}${preco ? ` a partir de ${formatBRL(preco)}` : ""}. Até 3x sem juros e entrega para todo o Brasil.`,
  );
  return {
    title: nome,
    description: desc,
    alternates: { canonical: canonicalUrl(clientConfig.domain, urlProduto(slug)) },
    openGraph: { title: nome, description: desc, images: [p.img] },
  };
}

export async function PaginaProduto({ slug }: { slug: string }) {
  const p = await getProdutoLoja(slug);
  if (!p) notFound();
  // Slug de uma variação: a página certa é a do produto-pai com a variação marcada.
  if (p.productRole === "variant" && p.parentProductId) {
    const slugPai = await getSlugDoProduto(p.parentProductId);
    if (slugPai) permanentRedirect(`${urlProduto(slugPai)}?variante=${p.id}`);
  }

  const [itens, arvore] = await Promise.all([getVitrine(), getArvoreLoja()]);
  const nome = nomeDoProduto(p);
  const descricao = p.channelDescription ?? p.description;
  const caminho = p.category ? caminhoAte(arvore, p.category.slug) : [];
  const relacionados = ordenar(itens.filter((i) => i.categoriaId === p.categoryId && i.id !== p.id), "relevancia").slice(0, 12);

  const seo = { ...p, name: nome, description: descricao, slug };
  const opts = { offers: true, returnPolicy: { days: DIAS_PARA_DEVOLUCAO }, path: urlProduto(slug) };
  const ld = productGroupJsonLd(seo, clientConfig.domain, opts) ?? productJsonLd(seo, clientConfig.domain, opts);

  const compra: ProdutoCompra = {
    id: p.id, nome, marca: p.brand, sku: p.sku, barcode: p.barcode, img: p.img,
    salePrice: p.salePrice, priceLabel: p.priceLabel, precoDe: p.precoDe, descontoPct: p.descontoPct,
    stockQty: p.stockQty, variants: p.variants,
  };
  const online = checkoutOptions(clientConfig.features).online;
  const dimensoes = [p.width_cm, p.height_cm, p.length_cm].every(Boolean) ? `${p.width_cm} × ${p.height_cm} × ${p.length_cm} cm` : null;
  const specs = [
    ["Marca", p.brand],
    ["Código", p.sku],
    ["EAN", p.barcode],
    ["Peso", p.weight_kg ? `${p.weight_kg} kg` : null],
    ["Dimensões (L × A × C)", dimensoes],
  ].filter((s): s is [string, string] => Boolean(s[1]));

  return (
    <>
      <main className="mx-auto max-w-6xl px-4 pb-24 md:pb-8">
        <Breadcrumb itens={[...caminho.map((n) => ({ nome: n.nome, href: urlCategoria(n.slug) })), { nome, href: urlProduto(slug) }]} />
        {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(ld) }} />}
        <div className="grid gap-8 rounded-lg bg-white p-4 md:grid-cols-2 md:p-6">
          <Suspense fallback={<div className="aspect-square rounded-lg bg-fundo" />}>
            <Galeria produto={compra} nome={nome} />
          </Suspense>
          <Suspense fallback={<h1 className="text-2xl font-semibold text-texto">{nome}</h1>}>
            <BuyBox produto={compra} online={online} />
          </Suspense>
        </div>
        <div className="mt-6 grid gap-6 md:grid-cols-[2fr_1fr]">
          {descricao && (
            <section className="rounded-lg bg-white p-6">
              <h2 className="mb-3 text-lg font-bold text-texto">Descrição do produto</h2>
              <div className="whitespace-pre-line text-sm leading-6 text-texto-suave">{descricao}</div>
            </section>
          )}
          {specs.length > 0 && (
            <section className="rounded-lg bg-white p-6">
              <h2 className="mb-3 text-lg font-bold text-texto">Especificações</h2>
              <dl className="divide-y divide-borda text-sm">
                {specs.map(([rotulo, valor]) => (
                  <div key={rotulo} className="flex justify-between gap-4 py-2">
                    <dt className="text-texto-suave">{rotulo}</dt>
                    <dd className="text-right font-semibold text-texto">{valor}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
      </main>
      <Prateleira sobretitulo="Veja também" titulo="Da mesma categoria" itens={relacionados} href={p.category ? urlCategoria(p.category.slug) : undefined} />
    </>
  );
}
```

Em `apps/distribuidorapetshop/app/[...caminho]/page.tsx`, adicione o import e os ramos de produto:

```tsx
import { PaginaProduto, metadataProduto } from "./_produto/pagina-produto";
```

Em `generateMetadata`, antes do `if (rota.tipo === "categoria")`:

```tsx
  if (rota.tipo === "produto") return metadataProduto(rota.slug);
```

Em `Conteudo`, antes do `if (rota.tipo === "categoria")`:

```tsx
  if (rota.tipo === "produto") return <PaginaProduto slug={rota.slug} />;
```

- [ ] **Step 4: Run to verify they pass**

Run: `pnpm --filter distribuidorapetshop test && pnpm --filter distribuidorapetshop exec tsc --noEmit && pnpm --filter distribuidorapetshop build`
Expected: PASS, tsc limpo, build conclui.

- [ ] **Step 5: Conferir no navegador**

`pnpm --filter distribuidorapetshop dev`; de uma categoria, abra um produto **com variações** (ex.: um peitoral) e um **simples**:
- URL `/{slug}/p`; breadcrumb com a categoria; galeria com miniaturas (verticais no desktop), zoom ao passar o mouse; ao escolher uma variação, a foto e o preço mudam e a URL ganha `?variante=`.
- "Adicionar à cesta" atualiza a cesta do topo; "Comprar agora" leva a `/carrinho`; produto sem estoque mostra "Consultar no WhatsApp".
- No mobile, deslizar a foto troca a imagem e as bolinhas acompanham; a barra fixa com preço e "Adicionar" aparece no rodapé da tela.
- Código-fonte: `canonical` em `https://www.distribuidorapetshop.com.br/{slug}/p` e JSON-LD `Product` ou `ProductGroup` com `url` em `/{slug}/p`.
- Valide uma URL no Rich Results Test do Google depois do deploy de preview (Tarefa 17).

- [ ] **Step 6: Commit**

```bash
git add apps/distribuidorapetshop/lib/produto.ts apps/distribuidorapetshop/lib/produto.test.ts apps/distribuidorapetshop/lib/produto-server.ts "apps/distribuidorapetshop/app/[...caminho]"
git commit -m "feat(distribuidorapetshop): página de produto com galeria, variações, de/por e JSON-LD

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 15: Cesta, checkout (Asaas + Melhor Envio), pedido, webhook e frete na página do produto

**Files:**
- Create (copiados do azpetshop): `apps/distribuidorapetshop/lib/checkout-env.ts`, `lib/pedido-emails.ts`, `lib/pedido-emails.test.ts`
- Create: `apps/distribuidorapetshop/app/checkout/actions.ts`, `actions.test.ts`, `page.tsx`, `checkout-form.tsx`
- Create: `apps/distribuidorapetshop/app/carrinho/actions.ts`, `page.tsx`, `cesta-conteudo.tsx`, `cesta-conteudo.test.tsx`
- Create: `apps/distribuidorapetshop/app/pedido/[id]/page.tsx`
- Create: `apps/distribuidorapetshop/app/api/webhooks/asaas/route.ts`
- Create: `apps/distribuidorapetshop/app/[...caminho]/_produto/calculo-frete.tsx`
- Modify: `apps/distribuidorapetshop/app/[...caminho]/_produto/buy-box.tsx`

**Interfaces:**
- Consumes: `usePromoPrice` (Task 1), `acceptCnpj` (Task 2), `channel` no webhook (Task 3), `quoteCheckout`, `startCheckout` (`@mypet/core/retail-checkout-server`), `parseCep`, `parseCheckoutInput`, `parseCheckoutLines` (`@mypet/core/retail-checkout`), `handleAsaasWebhook`, `getRetailOrder`, `getRetailOrderById`, `RETAIL_STATUS_LABEL`, `createRetailLead`, `buildRetailQuoteMessage`, `buildWhatsAppLink`, `cartTotals`.
- Produces:
  - `cotarFrete({ items, cep }): Promise<{ ok: true; subtotal: number; options: ShippingOption[] } | { ok: false; error: string }>`
  - `iniciarPagamento(input): Promise<{ ok: true; paymentUrl: string } | { ok: false; error: string }>`
  - `finalizarNoWhatsApp({ nome, whatsapp }): Promise<{ ok: true } | { ok: false; error: string }>`
  - `<CalculoFrete id={string} qtd={number} />`

- [ ] **Step 1: Copiar os módulos de servidor que não mudam**

```bash
cd /c/Projetos/mypet-landing
cp apps/azpetshop/lib/checkout-env.ts apps/azpetshop/lib/pedido-emails.ts apps/azpetshop/lib/pedido-emails.test.ts apps/distribuidorapetshop/lib/
sed -i 's/AZ Pet Shop/Distribuidora Pet Shop/g; s/azpetshop\.com\.br/distribuidorapetshop.com.br/g' apps/distribuidorapetshop/lib/pedido-emails.test.ts
grep -n -i "az pet\|azpet" apps/distribuidorapetshop/lib/checkout-env.ts apps/distribuidorapetshop/lib/pedido-emails.ts apps/distribuidorapetshop/lib/pedido-emails.test.ts
```

Expected: o último `grep` não imprime nada (os dois módulos leem `EMPRESA` e `clientConfig` do próprio app).

Run: `pnpm --filter distribuidorapetshop exec vitest run lib/pedido-emails.test.ts`
Expected: PASS.

- [ ] **Step 2: Write the failing tests**

`apps/distribuidorapetshop/app/checkout/actions.test.ts`:

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";

const quoteCheckout = vi.fn();
const startCheckout = vi.fn();
vi.mock("@mypet/core/retail-checkout-server", () => ({
  quoteCheckout: (...a: unknown[]) => quoteCheckout(...a),
  startCheckout: (...a: unknown[]) => startCheckout(...a),
}));
let online = true;
vi.mock("@mypet/core/features", async (orig) => ({
  ...(await orig<typeof import("@mypet/core/features")>()),
  checkoutOptions: () => ({ online, whatsapp: true }),
}));
vi.mock("@mypet/core/supabase", () => ({ getHubServiceClient: () => ({}) }));
vi.mock("@/lib/checkout-env", () => ({
  checkoutEnv: () => ({ asaas: {}, melhorEnvio: {}, siteUrl: "https://loja.test", equipeEmail: "e@x.com" }),
}));

import { cotarFrete, iniciarPagamento } from "./actions";

const ID = "11111111-1111-4111-8111-111111111111";
const pedido = (doc: string) => ({
  items: [{ id: ID, qty: 1 }],
  customer: { nome: "Pet Shop Bicho Feliz", cpf: doc, email: "compras@bicho.com.br", whatsapp: "11988887777" },
  address: { cep: "01001000", logradouro: "Rua A", numero: "1", complemento: "", bairro: "Sé", cidade: "São Paulo", uf: "SP" },
  shippingServiceId: 1,
});

beforeEach(() => {
  quoteCheckout.mockReset();
  startCheckout.mockReset();
  online = true;
});

describe("checkout da Distribuidora", () => {
  it("cota no canal distribuidora cobrando a promoção, com regra de 3x", async () => {
    quoteCheckout.mockResolvedValue({ ok: true, subtotal: 10, options: [] });
    await cotarFrete({ items: [{ id: ID, qty: 1 }], cep: "01001-000" });
    expect(quoteCheckout.mock.calls[0][0]).toMatchObject({
      channel: "distribuidora",
      usePromoPrice: true,
      installments: { max: 3, minInstallment: 40 },
      siteUrl: "https://loja.test",
    });
    expect(quoteCheckout.mock.calls[0][1]).toEqual({ items: [{ id: ID, qty: 1 }], cep: "01001000" });
  });

  it("aceita CNPJ no pagamento", async () => {
    startCheckout.mockResolvedValue({ ok: true, orderId: "o1", paymentUrl: "https://asaas.test/c/1" });
    expect(await iniciarPagamento(pedido("11.222.333/0001-81"))).toEqual({ ok: true, paymentUrl: "https://asaas.test/c/1" });
    expect(startCheckout.mock.calls[0][1].customer.cpf).toBe("11222333000181");
  });

  it("documento inválido não cria pedido", async () => {
    expect(await iniciarPagamento(pedido("123"))).toEqual({ ok: false, error: "Informe um CPF ou CNPJ válido." });
    expect(startCheckout).not.toHaveBeenCalled();
  });

  it("checkout online desligado recusa sem chamar o servidor", async () => {
    online = false;
    const msg = "Pagamento indisponível no momento. Tente novamente mais tarde.";
    expect(await cotarFrete({ items: [{ id: ID, qty: 1 }], cep: "01001000" })).toEqual({ ok: false, error: msg });
    expect(await iniciarPagamento(pedido("52998224725"))).toEqual({ ok: false, error: msg });
    expect(quoteCheckout).not.toHaveBeenCalled();
    expect(startCheckout).not.toHaveBeenCalled();
  });
});
```

`apps/distribuidorapetshop/app/carrinho/cesta-conteudo.test.tsx`:

```tsx
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { CartProvider } from "@mypet/core/components/cart-provider";

vi.mock("./actions", () => ({ finalizarNoWhatsApp: vi.fn(async () => ({ ok: true })) }));
import { CestaConteudo } from "./cesta-conteudo";

const ID = "11111111-1111-4111-8111-111111111111";
const guardar = (qty: number) =>
  localStorage.setItem("teste_cesta_pg", JSON.stringify({ items: [{ id: ID, name: "Coleira Nylon", sku: "", brand: "DG", img: "/c.jpg", qty, unitPrice: 50, listPrice: 60 }] }));
const renderizar = (checkout: { online: boolean; whatsapp: boolean }) =>
  render(<CartProvider storageKey="teste_cesta_pg"><CestaConteudo checkout={checkout} /></CartProvider>);

beforeEach(() => localStorage.clear());

describe("CestaConteudo", () => {
  it("cesta vazia mostra chamada para a loja", () => {
    renderizar({ online: true, whatsapp: false });
    expect(screen.getByText("Sua cesta está vazia")).toBeInTheDocument();
  });

  it("lista itens com subtotal e leva ao checkout quando o pagamento online está ligado", () => {
    guardar(3);
    renderizar({ online: true, whatsapp: false });
    expect(screen.getByText("Coleira Nylon")).toBeInTheDocument();
    expect(screen.getAllByText(/R\$\s150,00/).length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "Fechar compra" })).toHaveAttribute("href", "/checkout");
    expect(screen.queryByRole("button", { name: /WhatsApp/ })).toBeNull();
  });

  it("muda quantidade e remove", () => {
    guardar(1);
    renderizar({ online: true, whatsapp: false });
    fireEvent.click(screen.getByRole("button", { name: "Aumentar quantidade de Coleira Nylon" }));
    expect(screen.getAllByText(/R\$\s100,00/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Remover Coleira Nylon" }));
    expect(screen.getByText("Sua cesta está vazia")).toBeInTheDocument();
  });

  it("com WhatsApp, mostra o formulário de envio do pedido", () => {
    guardar(1);
    renderizar({ online: false, whatsapp: true });
    expect(screen.queryByRole("link", { name: "Fechar compra" })).toBeNull();
    expect(screen.getByRole("button", { name: "Enviar pedido pelo WhatsApp" })).toBeInTheDocument();
  });
});
```

Run: `pnpm --filter distribuidorapetshop exec vitest run app/checkout app/carrinho`
Expected: FAIL — `./actions` e `./cesta-conteudo` não encontrados.

- [ ] **Step 3: Implement**

`apps/distribuidorapetshop/app/checkout/actions.ts`:

```ts
"use server";

import { checkoutOptions } from "@mypet/core/features";
import { getHubServiceClient } from "@mypet/core/supabase";
import { parseCep, parseCheckoutInput, parseCheckoutLines } from "@mypet/core/retail-checkout";
import { quoteCheckout, startCheckout, type CheckoutDeps } from "@mypet/core/retail-checkout-server";
import type { ShippingOption } from "@mypet/core/melhor-envio";
import { clientConfig } from "@/client.config";
import { checkoutEnv } from "@/lib/checkout-env";
import { RETAIL } from "@/lib/empresa";

const INDISPONIVEL = "Pagamento indisponível no momento. Tente novamente mais tarde.";

function deps(): CheckoutDeps | null {
  let env: ReturnType<typeof checkoutEnv>;
  try {
    env = checkoutEnv();
  } catch (e) {
    console.error("[checkout] configuração ausente:", e instanceof Error ? e.message : e);
    return null;
  }
  return {
    supabase: getHubServiceClient(),
    channel: clientConfig.catalogChannel,
    melhorEnvio: env.melhorEnvio,
    asaas: env.asaas,
    installments: RETAIL.installments,
    siteUrl: env.siteUrl,
    // A vitrine mostra o preço promocional: o checkout cobra o mesmo.
    usePromoPrice: true,
  };
}

export async function cotarFrete(input: {
  items: unknown;
  cep: unknown;
}): Promise<{ ok: true; subtotal: number; options: ShippingOption[] } | { ok: false; error: string }> {
  if (!checkoutOptions(clientConfig.features).online) return { ok: false, error: INDISPONIVEL };
  const items = parseCheckoutLines(input.items);
  if (!items.ok) return items;
  const cep = parseCep(input.cep);
  if (!cep.ok) return cep;
  const d = deps();
  if (!d) return { ok: false, error: INDISPONIVEL };
  return quoteCheckout(d, { items: items.value, cep: cep.value });
}

export async function iniciarPagamento(input: unknown): Promise<{ ok: true; paymentUrl: string } | { ok: false; error: string }> {
  if (!checkoutOptions(clientConfig.features).online) return { ok: false, error: INDISPONIVEL };
  const parsed = parseCheckoutInput(input, { acceptCnpj: true });
  if (!parsed.ok) return parsed;
  const d = deps();
  if (!d) return { ok: false, error: INDISPONIVEL };
  const result = await startCheckout(d, parsed.value);
  return result.ok ? { ok: true, paymentUrl: result.paymentUrl } : result;
}
```

`apps/distribuidorapetshop/app/carrinho/actions.ts`:

```ts
"use server";

import type { Channel } from "@mypet/core/channels";
import { createRetailLead } from "@mypet/core/leads-server";
import { clientConfig } from "@/client.config";

export async function finalizarNoWhatsApp(input: { nome: string; whatsapp: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  const nome = input.nome?.trim();
  const whatsapp = input.whatsapp?.trim();
  if (!nome || !whatsapp) return { ok: false, error: "Informe seu nome e WhatsApp." };
  // Best-effort: histórico de quem mandou pedido pelo WhatsApp. Falha aqui não impede o pedido.
  const lead = await createRetailLead({ channel: clientConfig.catalogChannel as Channel, nome, whatsapp });
  if (!lead.ok) console.error("[distribuidorapetshop] lead não gravado:", lead.error);
  return { ok: true };
}
```

`apps/distribuidorapetshop/app/carrinho/cesta-conteudo.tsx`:

```tsx
"use client";

import Link from "next/link";
import { useState } from "react";
import { cartTotals } from "@mypet/core/cart";
import { formatBRL } from "@mypet/core/catalog-utils";
import { useCart } from "@mypet/core/components/cart-provider";
import { buildRetailQuoteMessage, buildWhatsAppLink } from "@mypet/core/whatsapp";
import { EMPRESA } from "@/lib/empresa";
import { finalizarNoWhatsApp } from "./actions";

export function CestaConteudo({ checkout }: { checkout: { online: boolean; whatsapp: boolean } }) {
  const { cart, updateQty, removeItem, clear } = useCart();
  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [enviado, setEnviado] = useState(false);
  const { totalValue, totalUnits } = cartTotals(cart.items);

  if (enviado) {
    return (
      <div className="rounded-lg bg-white p-8 text-center">
        <p className="text-xl font-bold text-marca">Pedido enviado!</p>
        <p className="mt-2 text-texto-suave">Abrimos o WhatsApp com os itens. Nossa equipe responde por lá.</p>
        <Link href="/" className="mt-6 inline-block rounded-full bg-destaque px-6 py-3 font-semibold text-white">Voltar à loja</Link>
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="rounded-lg bg-white p-8 text-center">
        <p className="text-xl font-bold text-texto">Sua cesta está vazia</p>
        <Link href="/" className="mt-6 inline-block rounded-full bg-destaque px-6 py-3 font-semibold text-white">Ver produtos</Link>
      </div>
    );
  }

  const enviarWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setErro("");
    const r = await finalizarNoWhatsApp({ nome, whatsapp });
    if (!r.ok) {
      setErro(r.error);
      setEnviando(false);
      return;
    }
    window.open(buildWhatsAppLink(EMPRESA.whatsapp, buildRetailQuoteMessage(cart.items, { nome, whatsapp })), "_blank");
    clear();
    setEnviado(true);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <ul className="divide-y divide-borda rounded-lg bg-white">
        {cart.items.map((i) => (
          <li key={`${i.id}-${i.campaignId ?? ""}`} className="flex items-center gap-4 p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={i.img} alt="" className="h-16 w-16 shrink-0 rounded object-contain" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-texto">{i.name}</p>
              {typeof i.unitPrice === "number" && <p className="text-xs text-texto-suave">{formatBRL(i.unitPrice)} cada</p>}
              <button type="button" onClick={() => removeItem(i.id)} aria-label={`Remover ${i.name}`} className="mt-1 text-xs font-semibold text-destaque">Remover</button>
            </div>
            <div className="flex h-9 items-center rounded-full border border-borda">
              <button type="button" onClick={() => updateQty(i.id, i.qty - 1)} aria-label={`Diminuir quantidade de ${i.name}`} className="h-9 w-8">−</button>
              <span className="min-w-6 text-center text-sm font-bold">{i.qty}</span>
              <button type="button" onClick={() => updateQty(i.id, i.qty + 1)} aria-label={`Aumentar quantidade de ${i.name}`} className="h-9 w-8">+</button>
            </div>
            {typeof i.unitPrice === "number" && <p className="w-24 text-right font-bold text-marca">{formatBRL(i.unitPrice * i.qty)}</p>}
          </li>
        ))}
      </ul>

      <aside className="h-fit rounded-lg bg-white p-5">
        <p className="flex justify-between text-sm text-texto-suave"><span>{totalUnits} {totalUnits === 1 ? "item" : "itens"}</span><span>{formatBRL(totalValue)}</span></p>
        <p className="mt-2 flex justify-between text-lg font-bold text-texto"><span>Subtotal</span><span>{formatBRL(totalValue)}</span></p>
        <p className="mt-1 text-xs text-texto-suave">Frete calculado no próximo passo. Os valores são conferidos de novo antes do pagamento.</p>
        {checkout.online && (
          <Link href="/checkout" className="mt-4 flex h-12 items-center justify-center rounded-full bg-destaque font-semibold text-white hover:bg-destaque-escuro">Fechar compra</Link>
        )}
        {checkout.whatsapp && (
          <form onSubmit={enviarWhatsApp} className="mt-4 grid gap-2">
            {checkout.online && <p className="text-sm font-semibold text-texto">Prefere fechar pelo WhatsApp?</p>}
            <input required value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Seu nome ou nome da loja" aria-label="Seu nome ou nome da loja" className="h-11 rounded-lg border border-borda px-3 text-sm" />
            <input required value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="WhatsApp com DDD" aria-label="WhatsApp com DDD" inputMode="tel" className="h-11 rounded-lg border border-borda px-3 text-sm" />
            {erro && <p role="alert" className="text-sm text-destaque">{erro}</p>}
            <button type="submit" disabled={enviando} className="h-12 rounded-full bg-green-600 font-semibold text-white disabled:opacity-50">
              {enviando ? "Enviando…" : "Enviar pedido pelo WhatsApp"}
            </button>
          </form>
        )}
      </aside>
    </div>
  );
}
```

`apps/distribuidorapetshop/app/carrinho/page.tsx`:

```tsx
import type { Metadata } from "next";
import { checkoutOptions } from "@mypet/core/features";
import { clientConfig } from "@/client.config";
import { CestaConteudo } from "./cesta-conteudo";

export const metadata: Metadata = { title: "Cesta", robots: { index: false } };

export default function PaginaCesta() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="mb-4 text-2xl font-bold text-texto">Minha cesta</h1>
      <CestaConteudo checkout={checkoutOptions(clientConfig.features)} />
    </main>
  );
}
```

`apps/distribuidorapetshop/app/checkout/checkout-form.tsx` (adaptado do azpetshop: aceita CPF ou CNPJ e usa o visual da loja):

```tsx
"use client";

import { useState } from "react";
import { cartTotals } from "@mypet/core/cart";
import { useCart } from "@mypet/core/components/cart-provider";
import { formatBRL } from "@mypet/core/catalog-utils";
import { formatCep, formatCnpj, formatCpf, formatWhatsapp, onlyDigits } from "@mypet/core/br-validation";
import type { ShippingOption } from "@mypet/core/melhor-envio";
import { buildRetailQuoteMessage, buildWhatsAppLink } from "@mypet/core/whatsapp";
import { EMPRESA } from "@/lib/empresa";
import { cotarFrete, iniciarPagamento } from "./actions";

const campo = "flex flex-col gap-1 text-sm font-semibold text-texto";
const entrada = "h-11 rounded-lg border border-borda px-3 text-base font-normal outline-none focus:border-marca";

const formatarDocumento = (v: string) => (onlyDigits(v).length > 11 ? formatCnpj(v) : formatCpf(v)) || v;

export function CheckoutForm() {
  const { cart } = useCart();
  const items = cart.items.map((i) => ({ id: i.id, qty: i.qty }));
  const [cliente, setCliente] = useState({ nome: "", cpf: "", email: "", whatsapp: "" });
  const [endereco, setEndereco] = useState({ cep: "", logradouro: "", numero: "", complemento: "", bairro: "", cidade: "", uf: "" });
  const [subtotal, setSubtotal] = useState<number | null>(null);
  const [opcoes, setOpcoes] = useState<ShippingOption[]>([]);
  const [servico, setServico] = useState<number | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");

  const frete = opcoes.find((o) => o.serviceId === servico) ?? null;
  const total = subtotal !== null && frete ? Math.round((subtotal + frete.price) * 100) / 100 : null;
  // O servidor relê os preços; se mudaram desde que o item foi para a cesta, o cliente é avisado antes de pagar.
  const precoMudou = subtotal !== null && Math.abs(subtotal - cartTotals(cart.items).totalValue) >= 0.01;
  // Plano B quando o frete ou o pagamento falham: fechar o mesmo pedido pelo WhatsApp.
  const linkWhatsApp = buildWhatsAppLink(EMPRESA.whatsapp, buildRetailQuoteMessage(cart.items, { nome: cliente.nome, whatsapp: cliente.whatsapp }));

  async function calcularFrete() {
    setErro("");
    setOcupado(true);
    setOpcoes([]);
    setServico(null);
    setSubtotal(null);
    const cep = onlyDigits(endereco.cep);
    try {
      try {
        const via = await fetch(`https://viacep.com.br/ws/${cep}/json/`).then((r) => r.json());
        if (via && !via.erro) {
          setEndereco((a) => ({ ...a, logradouro: a.logradouro || via.logradouro, bairro: a.bairro || via.bairro, cidade: a.cidade || via.localidade, uf: a.uf || via.uf }));
        }
      } catch {
        // Sem ViaCEP o cliente preenche o endereço à mão.
      }
      const r = await cotarFrete({ items, cep });
      if (!r.ok) {
        setErro(r.error);
        return;
      }
      setSubtotal(r.subtotal);
      setOpcoes(r.options);
    } catch {
      setErro("Não foi possível continuar. Tente novamente.");
    } finally {
      setOcupado(false);
    }
  }

  async function pagar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setOcupado(true);
    try {
      const r = await iniciarPagamento({ items, customer: cliente, address: endereco, shippingServiceId: servico });
      if (!r.ok) {
        setOcupado(false);
        setErro(r.error);
        return;
      }
      // Sem setOcupado(false): a página está saindo para o Asaas.
      window.location.assign(r.paymentUrl);
    } catch {
      setOcupado(false);
      setErro("Não foi possível continuar. Tente novamente.");
    }
  }

  if (cart.items.length === 0) return <p className="rounded-lg bg-white p-6">Sua cesta está vazia.</p>;

  return (
    <form onSubmit={pagar} className="grid gap-6">
      <fieldset className="grid gap-3 rounded-lg bg-white p-5">
        <legend className="mb-2 text-lg font-bold text-texto">Seus dados</legend>
        <label className={campo}>Nome completo ou razão social<input className={entrada} value={cliente.nome} onChange={(e) => setCliente({ ...cliente, nome: e.target.value })} autoComplete="name" required /></label>
        <label className={campo}>CPF ou CNPJ<input className={entrada} value={cliente.cpf} onChange={(e) => setCliente({ ...cliente, cpf: formatarDocumento(e.target.value) })} inputMode="numeric" required /></label>
        <label className={campo}>E-mail<input className={entrada} type="email" value={cliente.email} onChange={(e) => setCliente({ ...cliente, email: e.target.value })} autoComplete="email" required /></label>
        <label className={campo}>WhatsApp<input className={entrada} value={cliente.whatsapp} onChange={(e) => setCliente({ ...cliente, whatsapp: formatWhatsapp(e.target.value) })} inputMode="tel" autoComplete="tel" required /></label>
      </fieldset>

      <fieldset className="grid gap-3 rounded-lg bg-white p-5">
        <legend className="mb-2 text-lg font-bold text-texto">Entrega</legend>
        <div className="flex items-end gap-2">
          <label className={`${campo} flex-1`}>CEP<input className={entrada} value={endereco.cep} onChange={(e) => { setEndereco({ ...endereco, cep: formatCep(e.target.value) || e.target.value }); setOpcoes([]); setServico(null); setSubtotal(null); }} inputMode="numeric" autoComplete="postal-code" required /></label>
          <button type="button" onClick={calcularFrete} disabled={ocupado} className="h-11 rounded-full bg-marca px-5 text-sm font-semibold text-white disabled:opacity-50">Calcular frete</button>
        </div>
        <label className={campo}>Rua<input className={entrada} value={endereco.logradouro} onChange={(e) => setEndereco({ ...endereco, logradouro: e.target.value })} required /></label>
        <div className="grid grid-cols-[1fr_2fr] gap-2">
          <label className={campo}>Número<input className={entrada} value={endereco.numero} onChange={(e) => setEndereco({ ...endereco, numero: e.target.value })} required /></label>
          <label className={campo}>Complemento<input className={entrada} value={endereco.complemento} onChange={(e) => setEndereco({ ...endereco, complemento: e.target.value })} /></label>
        </div>
        <label className={campo}>Bairro<input className={entrada} value={endereco.bairro} onChange={(e) => setEndereco({ ...endereco, bairro: e.target.value })} required /></label>
        <div className="grid grid-cols-[3fr_1fr] gap-2">
          <label className={campo}>Cidade<input className={entrada} value={endereco.cidade} onChange={(e) => setEndereco({ ...endereco, cidade: e.target.value })} required /></label>
          <label className={campo}>UF<input className={entrada} value={endereco.uf} maxLength={2} onChange={(e) => setEndereco({ ...endereco, uf: e.target.value.toUpperCase() })} required /></label>
        </div>
        {opcoes.length > 0 && (
          <div role="radiogroup" aria-label="Opções de frete" className="grid gap-2">
            {opcoes.map((o) => (
              <label key={o.serviceId} className={`flex items-center gap-3 rounded-lg border-2 p-3 text-sm ${servico === o.serviceId ? "border-marca" : "border-borda"}`}>
                <input type="radio" name="frete" checked={servico === o.serviceId} onChange={() => setServico(o.serviceId)} />
                <span className="flex-1">{`${o.company} ${o.name}`.trim()}{o.deliveryDays ? ` — até ${o.deliveryDays} dias úteis` : ""}</span>
                <b>{formatBRL(o.price)}</b>
              </label>
            ))}
          </div>
        )}
      </fieldset>

      {subtotal !== null && (
        <div className="grid gap-1 rounded-lg bg-white p-5 text-sm">
          <p className="flex justify-between"><span>Produtos</span><span>{formatBRL(subtotal)}</span></p>
          <p className="flex justify-between"><span>Frete</span><span>{frete ? formatBRL(frete.price) : "—"}</span></p>
          <p className="flex justify-between text-lg font-bold"><span>Total</span><span>{total !== null ? formatBRL(total) : "—"}</span></p>
          <p className="text-xs text-texto-suave">Pix ou cartão em até 3x sem juros (parcela mínima de R$ 40), mesmo valor nas duas formas.</p>
          {precoMudou && <p role="status" className="mt-1 font-semibold text-destaque">Alguns preços mudaram desde que você adicionou os itens à cesta. O valor acima é o atualizado.</p>}
        </div>
      )}

      {erro && (
        <div role="alert" className="grid gap-1">
          <p className="font-semibold text-destaque">{erro}</p>
          <p className="text-sm">
            Tente de novo ou{" "}
            <a href={linkWhatsApp} target="_blank" rel="noopener noreferrer" className="font-semibold text-green-700 underline">feche o pedido pelo WhatsApp</a>.
          </p>
        </div>
      )}

      <button type="submit" disabled={ocupado || !frete} className="h-12 rounded-full bg-destaque font-semibold text-white disabled:opacity-50">
        {ocupado ? "Aguarde…" : "Ir para o pagamento"}
      </button>
      <p className="text-xs text-texto-suave">Você será levado à página segura do Asaas para pagar com Pix ou cartão.</p>
    </form>
  );
}
```

`apps/distribuidorapetshop/app/checkout/page.tsx`:

```tsx
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { checkoutOptions } from "@mypet/core/features";
import { clientConfig } from "@/client.config";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "Finalizar compra", robots: { index: false } };

export default function PaginaCheckout() {
  if (!checkoutOptions(clientConfig.features).online) redirect("/carrinho");
  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      <Link href="/carrinho" className="text-sm font-semibold text-marca">← Voltar à cesta</Link>
      <h1 className="mb-4 mt-3 text-2xl font-bold text-texto">Finalizar compra</h1>
      <CheckoutForm />
    </main>
  );
}
```

`apps/distribuidorapetshop/app/pedido/[id]/page.tsx`:

```tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatCep } from "@mypet/core/br-validation";
import { formatBRL } from "@mypet/core/catalog-utils";
import { RETAIL_STATUS_LABEL, type RetailOrderStatus } from "@mypet/core/retail-order-status";
import { getRetailOrder } from "@mypet/core/retail-orders-server";
import { getHubServiceClient } from "@mypet/core/supabase";

export const metadata: Metadata = { title: "Seu pedido", robots: { index: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string | string[] }> };

export default function PaginaPedido(props: Props) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-2xl px-4 py-10 text-texto-suave">Carregando pedido…</p>}>
      <Pedido {...props} />
    </Suspense>
  );
}

async function Pedido({ params, searchParams }: Props) {
  const { id } = await params;
  const { t } = await searchParams;
  const token = Array.isArray(t) ? t[0] : t;
  const order = await getRetailOrder(getHubServiceClient(), id, token ?? "");
  if (!order) notFound();
  const status = RETAIL_STATUS_LABEL[order.status as RetailOrderStatus] ?? order.status;

  return (
    <main className="mx-auto grid max-w-2xl gap-4 px-4 py-6">
      <h1 className="text-2xl font-bold text-texto">Pedido {order.number}</h1>
      <p className="text-lg font-semibold text-marca">{status}</p>
      {order.status === "aguardando_pagamento" && order.paymentUrl && (
        <p className="text-sm">Ainda não recebemos a confirmação do pagamento. Se você já pagou, ela chega em instantes. <a href={order.paymentUrl} className="font-semibold text-marca underline">Voltar ao pagamento</a></p>
      )}
      {order.status === "expirado" && <p className="text-sm">O prazo para pagar terminou e nada foi cobrado. <Link href="/carrinho" className="font-semibold text-marca underline">Fazer o pedido de novo</Link></p>}
      <section className="grid gap-1 rounded-lg bg-white p-5 text-sm">
        {order.items.map((i) => (
          <p key={i.name} className="flex justify-between"><span>{i.qty}x {i.name}</span><span>{formatBRL(i.unitPrice * i.qty)}</span></p>
        ))}
        <p className="flex justify-between"><span>Frete</span><span>{formatBRL(order.shippingPrice)}</span></p>
        <p className="flex justify-between font-bold"><span>Total</span><span>{formatBRL(order.total)}</span></p>
      </section>
      {order.shipping && (
        <section className="rounded-lg bg-white p-5 text-sm leading-6">
          <b>Entrega:</b> {[order.shipping.logradouro, order.shipping.numero, order.shipping.complemento].filter(Boolean).join(", ")} — {order.shipping.bairro}, {order.shipping.cidade}/{order.shipping.uf} — CEP {formatCep(order.shipping.cep)}
          <br />
          {order.shipping.serviceName}
          {order.shipping.deliveryDays ? `, até ${order.shipping.deliveryDays} dias úteis após a confirmação do pagamento` : ""}
          {order.shipping.trackingCode && (<><br /><b>Rastreio:</b> {order.shipping.trackingCode}</>)}
        </section>
      )}
    </main>
  );
}
```

`apps/distribuidorapetshop/app/api/webhooks/asaas/route.ts`:

```ts
import { after } from "next/server";
import { getHubServiceClient } from "@mypet/core/supabase";
import { handleAsaasWebhook } from "@mypet/core/retail-webhook-server";
import { getRetailOrderById } from "@mypet/core/retail-orders-server";
import { clientConfig } from "@/client.config";
import { webhookEnv } from "@/lib/checkout-env";
import { avisarPedidoPago, pedidoParaEmail, smtpMailer } from "@/lib/pedido-emails";

export async function POST(request: Request) {
  let env: ReturnType<typeof webhookEnv>;
  try {
    env = webhookEnv();
  } catch (err) {
    console.error("[asaas-webhook] configuração inválida:", (err as Error).message);
    return new Response("erro de configuração", { status: 500 });
  }
  const supabase = getHubServiceClient();
  const body = await request.json().catch(() => null);

  const result = await handleAsaasWebhook(
    {
      supabase,
      asaas: env.asaas,
      // Conta Asaas compartilhada com a AZ Pet Shop: só processa pedidos desta loja.
      channel: clientConfig.catalogChannel,
      onPaid: async (orderId) => {
        after(async () => {
          try {
            const order = await getRetailOrderById(supabase, orderId);
            if (!order?.accessToken) return;
            await avisarPedidoPago(pedidoParaEmail(order, env.siteUrl, order.accessToken), smtpMailer(), env.equipeEmail);
          } catch (err) {
            console.error("[asaas-webhook] aviso de pedido pago falhou:", (err as Error).message);
          }
        });
      },
    },
    { token: request.headers.get("asaas-access-token"), body },
  );
  return new Response(result.body, { status: result.status });
}
```

`apps/distribuidorapetshop/app/[...caminho]/_produto/calculo-frete.tsx`:

```tsx
"use client";

import { useState } from "react";
import { formatCep, onlyDigits } from "@mypet/core/br-validation";
import { formatBRL } from "@mypet/core/catalog-utils";
import type { ShippingOption } from "@mypet/core/melhor-envio";
import { cotarFrete } from "../../checkout/actions";

export function CalculoFrete({ id, qtd }: { id: string; qtd: number }) {
  const [cep, setCep] = useState("");
  const [opcoes, setOpcoes] = useState<ShippingOption[]>([]);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function calcular(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setOpcoes([]);
    setOcupado(true);
    try {
      const r = await cotarFrete({ items: [{ id, qty: qtd }], cep: onlyDigits(cep) });
      if (r.ok) setOpcoes(r.options);
      else setErro(r.error);
    } catch {
      setErro("Não conseguimos calcular o frete agora. Tente novamente.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <form onSubmit={calcular} className="mt-4 rounded-lg border border-borda p-4">
      <label className="text-sm font-semibold text-texto" htmlFor="cep-frete">Calcular frete e prazo</label>
      <div className="mt-2 flex gap-2">
        <input id="cep-frete" value={cep} onChange={(e) => setCep(formatCep(e.target.value) || e.target.value)} inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" className="h-10 flex-1 rounded-lg border border-borda px-3 text-sm" />
        <button type="submit" disabled={ocupado} className="h-10 rounded-full bg-marca px-4 text-sm font-semibold text-white disabled:opacity-50">{ocupado ? "…" : "Calcular"}</button>
      </div>
      <a href="https://buscacepinter.correios.com.br/" target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs text-marca underline">Não sei meu CEP</a>
      {erro && <p role="alert" className="mt-2 text-sm text-destaque">{erro}</p>}
      {opcoes.length > 0 && (
        <ul className="mt-3 grid gap-1 text-sm">
          {opcoes.map((o) => (
            <li key={o.serviceId} className="flex justify-between gap-2">
              <span>{`${o.company} ${o.name}`.trim()}{o.deliveryDays ? ` — até ${o.deliveryDays} dias úteis` : ""}</span>
              <b>{formatBRL(o.price)}</b>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
```

Em `apps/distribuidorapetshop/app/[...caminho]/_produto/buy-box.tsx`:
- adicione `import { CalculoFrete } from "./calculo-frete";`
- apague as linhas `// \`online\` é usado pela Tarefa 15 (cálculo de frete).` e `void online;`
- logo antes de `<ul className="mt-6 grid gap-2 text-sm text-texto-suave">`, adicione:

```tsx
      {online && vendavel && <CalculoFrete id={v.id} qtd={qtd} />}
```

- [ ] **Step 4: Run to verify they pass**

Run: `pnpm --filter distribuidorapetshop test && pnpm --filter distribuidorapetshop exec tsc --noEmit && pnpm --filter distribuidorapetshop build`
Expected: PASS, tsc limpo, build conclui.

- [ ] **Step 5: Conferir no navegador (modo WhatsApp, que é o atual)**

`pnpm --filter distribuidorapetshop dev`: adicione 2 produtos, abra `/carrinho` → itens, subtotal, formulário "Enviar pedido pelo WhatsApp" (sem "Fechar compra", porque `checkout` ainda é `"whatsapp"`); `/checkout` redireciona para `/carrinho`. O fluxo online (Asaas sandbox) é conferido na Tarefa 18, com as credenciais.

- [ ] **Step 6: Commit**

```bash
git add apps/distribuidorapetshop/lib/checkout-env.ts apps/distribuidorapetshop/lib/pedido-emails.ts apps/distribuidorapetshop/lib/pedido-emails.test.ts apps/distribuidorapetshop/app/checkout apps/distribuidorapetshop/app/carrinho apps/distribuidorapetshop/app/pedido apps/distribuidorapetshop/app/api/webhooks "apps/distribuidorapetshop/app/[...caminho]/_produto"
git commit -m "feat(distribuidorapetshop): cesta, checkout com CNPJ e promoção, pedido, webhook e frete no produto

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 16: SEO técnico — barra final, redirects da MKX, sitemap, robots, políticas e revalidação

**Files:**
- Create: `apps/distribuidorapetshop/proxy.ts`
- Create: `apps/distribuidorapetshop/lib/redirects-mkx.ts`, `lib/redirects-mkx.test.ts`
- Create: `apps/distribuidorapetshop/lib/sitemap-loja.ts`, `lib/sitemap-loja.test.ts`
- Create (copiados): `apps/distribuidorapetshop/lib/politicas.ts`, `lib/politicas.test.ts`
- Create: `apps/distribuidorapetshop/app/politicas/[slug]/page.tsx`, `app/sitemap.ts`, `app/robots.ts`, `app/api/revalidate-catalog/route.ts`
- Modify: `apps/distribuidorapetshop/next.config.ts`

**Interfaces:**
- Consumes: `achatar`, `NoLoja` (Task 9), `ItemVitrine` (Task 7), `urlProduto`, `urlCategoria` (Task 9), `POLITICAS` (copiado), `createCatalogRevalidationHandler` (`@mypet/core/catalog-revalidation`).
- Produces:
  - `REDIRECIONAMENTOS_MKX: { de: string; para: string }[]`, `validarRedirecionamentos(lista): string[]`, `redirecionamentosMkx(lista?): { source: string; destination: string; statusCode: 301 }[]`
  - `entradasSitemap({ dominio, itens, arvore, politicas }): MetadataRoute.Sitemap`

- [ ] **Step 1: Write the failing tests**

`apps/distribuidorapetshop/lib/redirects-mkx.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { REDIRECIONAMENTOS_MKX, redirecionamentosMkx, validarRedirecionamentos } from "./redirects-mkx";

describe("redirects da MKX", () => {
  it("cada URL antiga vira duas regras 301 (com e sem barra final)", () => {
    expect(redirecionamentosMkx([{ de: "/produtos/tapete-higienico/", para: "/caes-higiene-tapete-higienico" }])).toEqual([
      { source: "/produtos/tapete-higienico", destination: "/caes-higiene-tapete-higienico", statusCode: 301 },
      { source: "/produtos/tapete-higienico/", destination: "/caes-higiene-tapete-higienico", statusCode: 301 },
    ]);
  });

  it("acusa caminho sem barra inicial, duplicado, para si mesmo e em cadeia", () => {
    expect(
      validarRedirecionamentos([
        { de: "produtos/a", para: "/a" },
        { de: "/b", para: "/c" },
        { de: "/b/", para: "/d" },
        { de: "/e", para: "/e" },
        { de: "/f", para: "/b" },
      ]),
    ).toEqual([
      "produtos/a: caminho precisa começar com /",
      "/b/: URL antiga repetida",
      "/e: aponta para si mesma",
      "/f: aponta para /b, que também é redirecionada",
    ]);
  });

  it("a lista real é válida", () => {
    expect(validarRedirecionamentos(REDIRECIONAMENTOS_MKX)).toEqual([]);
  });
});
```

`apps/distribuidorapetshop/lib/sitemap-loja.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import type { NoLoja } from "./categorias";
import type { ItemVitrine } from "./vitrine";
import { entradasSitemap } from "./sitemap-loja";

const no = (slug: string, paiId: string | null, filhos: NoLoja[] = []): NoLoja => ({ id: slug, slug, nome: slug, nivel: 1, paiId, qtd: 1, filhos });
const item = (slug: string): ItemVitrine => ({ id: slug, nome: slug, marca: null, slug, img: "", categoriaId: null, preco: 1, precoDe: null, descontoPct: null, emEstoque: true, temVariacoes: false });

describe("entradasSitemap", () => {
  it("home, categorias, produtos e políticas com URLs absolutas", () => {
    const r = entradasSitemap({
      dominio: "www.distribuidorapetshop.com.br",
      itens: [item("peitoral-seda")],
      arvore: [no("caes", null, [no("caes-passeio", "caes")])],
      politicas: [{ slug: "entrega" }],
    });
    expect(r.map((e) => [e.url, e.priority])).toEqual([
      ["https://www.distribuidorapetshop.com.br/", 1],
      ["https://www.distribuidorapetshop.com.br/caes", 0.9],
      ["https://www.distribuidorapetshop.com.br/caes-passeio", 0.8],
      ["https://www.distribuidorapetshop.com.br/peitoral-seda/p", 0.6],
      ["https://www.distribuidorapetshop.com.br/politicas/entrega", 0.2],
    ]);
  });
});
```

Run: `pnpm --filter distribuidorapetshop exec vitest run lib/redirects-mkx.test.ts lib/sitemap-loja.test.ts`
Expected: FAIL — módulos não encontrados.

- [ ] **Step 2: Implement**

`apps/distribuidorapetshop/lib/redirects-mkx.ts`:

```ts
export type RedirecionamentoMkx = { de: string; para: string };

/**
 * URLs antigas da loja MKX que têm tráfego ou links (GSC) → URLs novas. 301 de propósito.
 * Preenchida na Tarefa 18 a partir do GSC (frente "Categorias e SEO da loja MKX").
 * Produto que não está na loja nova aponta para a categoria dele.
 */
export const REDIRECIONAMENTOS_MKX: RedirecionamentoMkx[] = [];

const semBarra = (p: string) => p.replace(/\/+$/, "") || "/";

export function validarRedirecionamentos(lista: RedirecionamentoMkx[]): string[] {
  const erros: string[] = [];
  const antigas = new Set<string>();
  for (const r of lista) {
    if (!r.de.startsWith("/") || !r.para.startsWith("/")) {
      erros.push(`${r.de}: caminho precisa começar com /`);
      continue;
    }
    const de = semBarra(r.de);
    if (antigas.has(de)) erros.push(`${r.de}: URL antiga repetida`);
    else if (de === semBarra(r.para)) erros.push(`${r.de}: aponta para si mesma`);
    antigas.add(de);
  }
  for (const r of lista) {
    if (r.para.startsWith("/") && semBarra(r.para) !== semBarra(r.de) && antigas.has(semBarra(r.para))) {
      erros.push(`${r.de}: aponta para ${r.para}, que também é redirecionada`);
    }
  }
  return erros;
}

export function redirecionamentosMkx(lista: RedirecionamentoMkx[] = REDIRECIONAMENTOS_MKX) {
  return lista.flatMap(({ de, para }) => {
    const origem = semBarra(de);
    return [
      { source: origem, destination: para, statusCode: 301 as const },
      { source: `${origem}/`, destination: para, statusCode: 301 as const },
    ];
  });
}
```

`apps/distribuidorapetshop/lib/sitemap-loja.ts`:

```ts
import type { MetadataRoute } from "next";
import { achatar, type NoLoja } from "./categorias";
import { urlCategoria, urlProduto } from "./seo-loja";
import type { ItemVitrine } from "./vitrine";

export function entradasSitemap(p: { dominio: string; itens: ItemVitrine[]; arvore: NoLoja[]; politicas: { slug: string }[] }): MetadataRoute.Sitemap {
  const base = `https://${p.dominio}`;
  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    ...achatar(p.arvore).map((n) => ({ url: `${base}${urlCategoria(n.slug)}`, changeFrequency: "daily" as const, priority: n.paiId ? 0.8 : 0.9 })),
    ...p.itens.map((i) => ({ url: `${base}${urlProduto(i.slug)}`, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...p.politicas.map((x) => ({ url: `${base}/politicas/${x.slug}`, changeFrequency: "yearly" as const, priority: 0.2 })),
  ];
}
```

Copie as políticas (texto genérico, lê `EMPRESA`):

```bash
cd /c/Projetos/mypet-landing
cp apps/azpetshop/lib/politicas.ts apps/azpetshop/lib/politicas.test.ts apps/distribuidorapetshop/lib/
grep -n -i "az pet\|azpet\|6x" apps/distribuidorapetshop/lib/politicas.ts
```

Expected: o `grep` não imprime nada. Se imprimir, troque o trecho por texto da Distribuidora (parcelamento: "até 3x sem juros, parcela mínima de R$ 40").

`apps/distribuidorapetshop/app/politicas/[slug]/page.tsx`:

```tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { canonicalUrl } from "@mypet/core/seo";
import { clientConfig } from "@/client.config";
import { POLITICAS, getPolitica } from "@/lib/politicas";
import { Breadcrumb } from "../../_componentes/breadcrumb";

export function generateStaticParams() {
  return POLITICAS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const politica = getPolitica((await params).slug);
  if (!politica) return { title: "Página não encontrada" };
  return {
    title: politica.titulo,
    description: politica.resumo,
    alternates: { canonical: canonicalUrl(clientConfig.domain, `/politicas/${politica.slug}`) },
  };
}

export default async function PaginaPolitica({ params }: { params: Promise<{ slug: string }> }) {
  const politica = getPolitica((await params).slug);
  if (!politica) notFound();
  return (
    <main className="mx-auto max-w-3xl px-4 pb-12">
      <Breadcrumb itens={[{ nome: politica.titulo, href: `/politicas/${politica.slug}` }]} />
      <h1 className="text-3xl font-bold text-texto">{politica.titulo}</h1>
      <p className="mt-2 text-texto-suave">{politica.resumo}</p>
      {politica.secoes.map((s) => (
        <section key={s.titulo} className="mt-6">
          <h2 className="text-lg font-bold text-texto">{s.titulo}</h2>
          {s.paragrafos.map((p) => (
            <p key={p} className="mt-2 leading-7 text-texto-suave">{p}</p>
          ))}
        </section>
      ))}
    </main>
  );
}
```

`apps/distribuidorapetshop/app/sitemap.ts`:

```ts
import type { MetadataRoute } from "next";
import { clientConfig } from "@/client.config";
import { getArvoreLoja } from "@/lib/categorias-server";
import { POLITICAS } from "@/lib/politicas";
import { entradasSitemap } from "@/lib/sitemap-loja";
import { getVitrine } from "@/lib/vitrine-server";

// Cesta, checkout, pedido e busca ficam fora (noindex).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [itens, arvore] = await Promise.all([getVitrine(), getArvoreLoja()]);
  return entradasSitemap({ dominio: clientConfig.domain, itens, arvore, politicas: POLITICAS });
}
```

`apps/distribuidorapetshop/app/robots.ts`:

```ts
import type { MetadataRoute } from "next";
import { clientConfig } from "@/client.config";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/carrinho", "/checkout", "/pedido/", "/busca", "/api/"] },
    sitemap: `https://${clientConfig.domain}/sitemap.xml`,
  };
}
```

`apps/distribuidorapetshop/app/api/revalidate-catalog/route.ts`:

```ts
import { revalidateTag } from "next/cache";
import { createCatalogRevalidationHandler } from "@mypet/core/catalog-revalidation";

export const POST = createCatalogRevalidationHandler({
  secret: process.env.CATALOG_REVALIDATE_SECRET,
  // Em Route Handlers, `updateTag` não é permitido. `expire: 0` força dados novos na próxima visita.
  invalidateCatalog: () => revalidateTag("catalog", { expire: 0 }),
});
```

`apps/distribuidorapetshop/proxy.ts`:

```ts
import { NextResponse, type NextRequest } from "next/server";

// Com skipTrailingSlashRedirect (next.config.ts) a loja tira a barra final ela mesma:
// uma URL só por página. As URLs antigas da MKX com barra que estão no mapa de 301
// são resolvidas antes, pelos redirects do next.config.ts.
export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname !== "/" && pathname.endsWith("/")) {
    const url = new URL(request.url);
    url.pathname = pathname.replace(/\/+$/, "");
    return NextResponse.redirect(url, 308);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next|api).*)"],
};
```

Em `apps/distribuidorapetshop/next.config.ts`, adicione o import e a função `redirects` dentro de `nextConfig` (depois de `skipTrailingSlashRedirect: true,`):

```ts
import { redirecionamentosMkx } from "./lib/redirects-mkx";
```

```ts
  // URLs antigas da MKX → loja nova (301, mapa em lib/redirects-mkx.ts).
  async redirects() {
    return redirecionamentosMkx();
  },
```

- [ ] **Step 3: Run to verify it passes**

Run: `pnpm --filter distribuidorapetshop test && pnpm --filter distribuidorapetshop exec tsc --noEmit && pnpm --filter distribuidorapetshop build`
Expected: PASS, tsc limpo, build conclui.

- [ ] **Step 4: Conferir**

`pnpm --filter distribuidorapetshop dev`:
- `http://localhost:4107/sitemap.xml` lista home, categorias, produtos (`/{slug}/p`) e políticas.
- `http://localhost:4107/robots.txt` bloqueia `/carrinho`, `/checkout`, `/pedido/`, `/busca`, `/api/`.
- `curl -sI http://localhost:4107/guias-coleiras-e-peitorais-peitorais/` → `308` com `location` sem a barra.
- `http://localhost:4107/politicas/entrega` abre com o CNPJ e o endereço da DPZ Commerce.

- [ ] **Step 5: Commit**

```bash
git add apps/distribuidorapetshop/proxy.ts apps/distribuidorapetshop/next.config.ts apps/distribuidorapetshop/lib/redirects-mkx.ts apps/distribuidorapetshop/lib/redirects-mkx.test.ts apps/distribuidorapetshop/lib/sitemap-loja.ts apps/distribuidorapetshop/lib/sitemap-loja.test.ts apps/distribuidorapetshop/lib/politicas.ts apps/distribuidorapetshop/lib/politicas.test.ts apps/distribuidorapetshop/app/politicas apps/distribuidorapetshop/app/sitemap.ts apps/distribuidorapetshop/app/robots.ts apps/distribuidorapetshop/app/api/revalidate-catalog
git commit -m "feat(distribuidorapetshop): sitemap, robots, políticas, barra final e mapa de 301 da MKX

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 17: Verificação geral e deploy de preview

**Files:** nenhum arquivo novo (só correções que a verificação apontar). Atualiza a nota da frente no Obsidian.

- [ ] **Step 1: Suítes de teste do monorepo**

Run: `pnpm --filter @mypet/core test && pnpm --filter azpetshop test && pnpm --filter distribuidorapetshop test && pnpm --filter admin exec tsc --noEmit`
Expected: tudo verde, exceto os 7 testes de `checkout-form` do azpetshop no jsdom, que **já falhavam antes** (registrado na frente "Checkout online AZ Pet Shop"). Qualquer outra falha é regressão desta frente: corrija antes de seguir.

- [ ] **Step 2: Build de produção dos apps afetados**

Run: `pnpm --filter distribuidorapetshop build && pnpm --filter azpetshop build && pnpm --filter admin build`
Expected: os três concluem.

- [ ] **Step 3: Conferência no navegador (desktop 1280px e mobile 375px)**

Com `pnpm --filter distribuidorapetshop dev`, percorra e anote o resultado:
1. Home: banners/vitrine, benefícios, departamentos, prateleiras, marcas, rodapé.
2. Mega menu (hover e Tab do teclado) e menu mobile.
3. Busca com sugestões; `/busca?q=...`; filtros e ordenação; paginação.
4. Categoria de nível 1 e de nível 3; breadcrumb; canonical e noindex com filtro (ver código-fonte).
5. Produto simples e produto com variações; galeria; Comprar agora; sem estoque → WhatsApp.
6. Cesta: quantidade, remover, subtotal; envio pelo WhatsApp.
7. 404 em `/nao-existe` e em `/nao-existe/p`.

- [ ] **Step 4: Dados que dependem do Fábio (levantar e listar)**

Rode no Supabase e guarde o resultado para o relatório final:

```sql
-- Produtos-pai com variações com preço no canal, mas o pai não está vinculado/ativo no canal
-- (as variações ficam invisíveis na vitrine até o pai ser vinculado).
select pai.id, pai.name, pai.status,
       exists (select 1 from product_channel_links l where l.product_id = pai.id and l.channel = 'distribuidora') as pai_vinculado
from products pai
where pai.id in (
  select v.parent_product_id from products v
  join product_channel_prices c on c.product_id = v.id and c.channel = 'distribuidora' and c.sale_price > 0
  where v.status = 'active' and v.product_role = 'variant'
)
and not (pai.status = 'active' and exists (select 1 from product_channel_links l where l.product_id = pai.id and l.channel = 'distribuidora'))
order by pai.name;
```

- [ ] **Step 5: Projeto na Vercel (preview)**

Peça ao Fábio para criar o projeto na Vercel (ele tem o acesso):
- Root Directory: `apps/distribuidorapetshop`; Framework: Next.js; comandos do `vercel.json`.
- Env vars (Preview e Production): `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CATALOG_REVALIDATE_SECRET`, `NEXT_PUBLIC_GA_ID` (se houver) e as do checkout (Tarefa 18).
- Sem domínio ainda: usar a URL `*.vercel.app` do preview.

No preview, rode o PageSpeed Insights em uma página de produto e em uma de categoria (meta: LCP < 2,5 s no mobile) e o Rich Results Test em um produto. Anote os resultados.

- [ ] **Step 6: Registrar a frente**

Atualize `C:\Users\My Pet\OneDrive\Documentos\Obsidian Vault\Frentes\mypet-landing\Loja própria Distribuidora Pet Shop.md`: `status: aguardando`, `espera: acao`, `proximo_passo` = "Tarefa 18 (troca de domínio): logo, contato, credenciais, mapa de 301", `bloqueio` com o que falta, `atualizada_em`, e uma entrada no Diário com os commits e os resultados dos passos 1–5.

- [ ] **Step 7: Commit das correções (se houver)**

```bash
git add apps/distribuidorapetshop
git commit -m "fix(distribuidorapetshop): ajustes da verificação geral

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 18: Troca de domínio (sair da MKX)

Esta tarefa depende de coisas do Fábio. Cada passo de código só começa quando o insumo chegar; os passos manuais são dele.

**Files:**
- Modify: `apps/distribuidorapetshop/app/_componentes/logo.tsx`, `public/logo.(svg|png)`
- Modify: `apps/distribuidorapetshop/lib/empresa.ts` (contato confirmado, `CONTATO_PENDENTE = false`)
- Modify: `apps/distribuidorapetshop/lib/redirects-mkx.ts` (mapa real)
- Modify: `packages/core/src/features.ts`, `packages/core/src/features.test.ts` (`checkout: "ambos"`)

- [ ] **Step 1: Logo (insumo: arquivo do Fábio)**

Salve em `apps/distribuidorapetshop/public/logo.svg` (ou `.png`, mínimo 400px de largura) e troque `logo.tsx` por:

```tsx
import Image from "next/image";

export function Logo() {
  return <Image src="/logo.svg" alt="Distribuidora Pet Shop" width={150} height={60} priority className="h-12 w-auto md:h-14" />;
}
```

Ajuste `width`/`height` para a proporção real do arquivo. Se o arquivo for `.png`, troque o `src`.

- [ ] **Step 2: Contato confirmado (insumo: e-mail e WhatsApp da Distribuidora)**

Em `lib/empresa.ts`, troque `email` e `whatsapp` pelos confirmados e `CONTATO_PENDENTE` para `false`. Run: `pnpm --filter distribuidorapetshop test` → PASS.

- [ ] **Step 3: Mapa de 301 (insumo: exportação do GSC das páginas da MKX)**

Use a planilha de páginas do GSC (últimos 16 meses, ordenada por cliques) da frente "Categorias e SEO da loja MKX". Para cada URL com clique ou backlink, preencha `REDIRECIONAMENTOS_MKX`: categoria → categoria nova (`/{slug}`); produto que existe na loja nova → `/{slug}/p`; produto que não existe → categoria mais próxima. Exemplo de formato:

```ts
export const REDIRECIONAMENTOS_MKX: RedirecionamentoMkx[] = [
  { de: "/produtos/tapete-higienico/", para: "/caes-higiene-tapete-higienico" },
];
```

(o destino precisa ser uma categoria que **exista** na árvore da loja; confira abrindo a URL no preview). Run: `pnpm --filter distribuidorapetshop test` → o teste "a lista real é válida" passa. Commit:

```bash
git add apps/distribuidorapetshop/lib/redirects-mkx.ts apps/distribuidorapetshop/lib/empresa.ts apps/distribuidorapetshop/app/_componentes/logo.tsx apps/distribuidorapetshop/public
git commit -m "feat(distribuidorapetshop): logo, contato confirmado e mapa de 301 da MKX

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 4: Credenciais e webhook (Fábio)**

Na Vercel do projeto `distribuidorapetshop` (Production e Preview): `ASAAS_BASE_URL`, `ASAAS_API_KEY`, `ASAAS_WEBHOOK_TOKEN`, `MELHOR_ENVIO_BASE_URL`, `MELHOR_ENVIO_TOKEN`, `LOJA_CEP_ORIGEM`, `SITE_URL=https://www.distribuidorapetshop.com.br`, `PEDIDOS_EMAIL_EQUIPE`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` (as mesmas da AZ Pet Shop, exceto `SITE_URL` e, se quiser, `PEDIDOS_EMAIL_EQUIPE`). No Asaas, cadastrar um webhook novo `https://www.distribuidorapetshop.com.br/api/webhooks/asaas` com os eventos `CHECKOUT_PAID`, `CHECKOUT_CANCELED`, `CHECKOUT_EXPIRED` e o mesmo token.

- [ ] **Step 5: Ligar o checkout online (teste primeiro)**

Em `packages/core/src/features.test.ts`, adicione:

```ts
  it("distribuidoraPetshop com checkout online e WhatsApp", () => {
    expect(checkoutOptions(SITES.distribuidoraPetshop.features)).toEqual({ online: true, whatsapp: true });
  });
```

Run: `pnpm --filter @mypet/core exec vitest run src/features.test.ts` → FAIL. Em `features.ts`, troque o `checkout` do `distribuidoraPetshop` para `"ambos"` e apague o comentário de "whatsapp até as credenciais". Run de novo → PASS. Depois: `pnpm --filter distribuidorapetshop test && pnpm --filter distribuidorapetshop build`.

```bash
git add packages/core/src/features.ts packages/core/src/features.test.ts
git commit -m "feat(distribuidorapetshop): liga o checkout online (Asaas + Melhor Envio)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 6: Pedido real no preview (Fábio + Claude)**

No preview com credenciais de produção: pedido de valor baixo com CNPJ, frete cotado, pagamento por Pix. Conferir: o pedido aparece em `orders` com `channel = 'distribuidora'`; o webhook da **Distribuidora** marca `pago` e baixa o estoque; o e-mail sai com "Distribuidora Pet Shop"; o webhook da AZ Pet Shop responde "outro canal" (ver logs da Vercel do azpetshop). Repetir com cartão em 3x num valor ≥ R$ 120.

- [ ] **Step 7: Virada do DNS (Fábio)**

1. Na Vercel do `distribuidorapetshop`, adicionar `www.distribuidorapetshop.com.br` e `distribuidorapetshop.com.br` (redirect para o `www`).
2. No registrador do domínio, apontar os registros para a Vercel (os valores que a Vercel mostrar). **Não mexer** no subdomínio `ofertas.` (app distribuidora-instagram).
3. Depois que propagar: abrir 10 URLs antigas do mapa de 301 e conferir `301` → URL nova (`curl -sI <url>`).
4. No GSC: enviar `https://www.distribuidorapetshop.com.br/sitemap.xml`; acompanhar "Páginas" (404 e "redirecionamento") nas 2 semanas seguintes.
5. Só depois de 1 semana sem problema: cancelar a MKX.

- [ ] **Step 8: Registrar a frente**

Atualize a nota da frente: `status: concluido` só depois do passo 7 verificado (no ar e redirects conferidos); senão `aguardando` com o tipo certo em `espera`. Diário com os commits e o resultado do pedido real.
