# BuzzPet — Parte 1: fundação — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dar à BuzzPet um canal próprio (`buzzpet`) no banco, no core, no admin e no Hub Catálogo, com travas de canal genéricas, revalidação por loja no Hub e um checklist de nova loja.

**Architecture:** O enum `public.channel_kind` do Supabase `hub_catalogo` vira a única fonte dos canais válidos: `orders.channel` e `retail_subscriptions.channel` passam a ser do tipo do enum, sem lista fixa. O monorepo (`C:\Projetos\mypet-landing`) e o Hub Catálogo (`C:\Projetos\Hub Catálogo`, repositório separado) ganham o valor `buzzpet` nas listas de canal. A revalidação de cache que o Hub faz na AZ Pet passa a valer para uma lista de lojas.

**Tech Stack:** Next.js 16 (apps), Supabase Postgres, Vitest, pnpm workspaces; Hub Catálogo em Next.js com Vitest.

**Spec:** `C:\Projetos\mypet-landing\docs\superpowers\specs\2026-12-23-buzzpet-fundacao-design.md`

## Global Constraints

- Trabalhar direto na `main` dos dois repositórios, sem worktree.
- Migrations do banco: arquivo versionado em `supabase/migrations/` do mypet-landing **e** aplicação via Supabase MCP (`apply_migration`) só com ok explícito do Fábio, uma por vez.
- Qualquer escrita de dados no banco (DELETE/UPDATE) só com ok explícito do Fábio.
- Push só no fim, com ok do Fábio. O push da main do mypet-landing depende da migration `20261212120000` aplicada.
- Hub Catálogo tem trabalho de outra sessão sem commit (revalidação da AZ Pet + `outputs/`, `scripts/`, `docs/manual-de-uso.html`). Nunca usar `git add -A` ou `git add .` lá; adicionar arquivo por arquivo.
- No mypet-landing também há arquivos de outras sessões sem commit (`apps/distribuidora/**`, `packages/core/src/components/*`, `apps/*/AGENTS.md`, `apps/*/CLAUDE.md`, `m.html`, docs da azpetshop). Mesma regra: `git add` só dos arquivos da tarefa.
- Rótulo do canal: "Buzzpet" (escrita da marca). Cores no Hub: fundo `#EFE8DC`, ponto `#A9523A`.
- Commits em português, no padrão `tipo(escopo): descrição`, terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Textos e comentários em português com acentuação correta.

---

### Task 1: Migrations do canal e das travas genéricas (arquivos + levantamento)

**Files:**
- Create: `C:\Projetos\mypet-landing\supabase\migrations\20261223120000_channel_kind_buzzpet.sql`
- Create: `C:\Projetos\mypet-landing\supabase\migrations\20261223120100_channel_travas_genericas.sql`

**Interfaces:**
- Produces: valor `'buzzpet'` em `public.channel_kind`; `orders.channel` e `retail_subscriptions.channel` do tipo `public.channel_kind`.

- [ ] **Step 1: Achar o projeto Supabase**

Via MCP `list_projects`, pegar o `id` do projeto do catálogo (o que tem as tabelas `products`, `product_channel_prices`, `orders`). Confirmar com `list_tables` (schema `public`) que `orders` existe e que `retail_subscriptions` **ainda não** existe (a migration da compra programada está pendente).

- [ ] **Step 2: Levantamento (somente leitura) via `execute_sql`**

```sql
-- 1) valores atuais do enum
select unnest(enum_range(null::public.channel_kind))::text as canal;

-- 2) canais em uso nos pedidos (todos precisam existir no enum)
select channel, count(*) from public.orders group by channel;

-- 3) constraints que citam canal
select conrelid::regclass as tabela, conname, pg_get_constraintdef(oid) as def
from pg_constraint
where pg_get_constraintdef(oid) ilike '%channel%'
  and connamespace = 'public'::regnamespace;

-- 4) políticas que citam canal por nome
select tablename, policyname, qual, with_check
from pg_policies
where schemaname = 'public' and (qual ilike '%azpetshop%' or with_check ilike '%azpetshop%'
  or qual ilike '%distribuidora%' or qual ilike '%mypetbrasil%');

-- 5) views/regras que dependem de orders.channel
select distinct dependent_view.relname as view_name
from pg_depend
join pg_rewrite on pg_depend.objid = pg_rewrite.oid
join pg_class as dependent_view on pg_rewrite.ev_class = dependent_view.oid
join pg_class as source_table on pg_depend.refobjid = source_table.oid
join pg_attribute on pg_depend.refobjid = pg_attribute.attrelid and pg_depend.refobjsubid = pg_attribute.attnum
where source_table.relname = 'orders' and pg_attribute.attname = 'channel';
```

Expected: enum com `mypetbrasil, amazon, mercadolivre, distribuidora, azpetshop, ffa_fabrica` (ordem pode variar); `orders.channel` só com valores desse enum; uma constraint `orders_channel_check` com lista fixa. Anotar qualquer outra constraint de canal em tabela de pedido/lead/assinatura (ex.: `leads`) e qualquer view do item 5.

- [ ] **Step 3: Escrever a migration do enum**

`20261223120000_channel_kind_buzzpet.sql`:

```sql
-- Canal próprio da BuzzPet (www.buzzpet.com.br, apps/buzzpet).
-- Fica sozinha num arquivo: o valor novo de um enum não pode ser usado na mesma
-- transação que o cria.
alter type public.channel_kind add value if not exists 'buzzpet';
```

- [ ] **Step 4: Escrever a migration das travas genéricas**

`20261223120100_channel_travas_genericas.sql` (base; acrescentar no mesmo arquivo o tratamento de qualquer outra constraint de lista fixa achada no Step 2, no mesmo formato, e recriar views do item 5 se existirem):

```sql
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
```

Nota: confirmar o nome real da constraint de `retail_subscriptions` depois de aplicar a `20261212120000` (Task 2, Step 2). O Postgres nomeia check inline como `<tabela>_<coluna>_check`; se for outro, ajustar o arquivo antes de aplicar.

- [ ] **Step 5: Commit**

```bash
cd /c/Projetos/mypet-landing
git add supabase/migrations/20261223120000_channel_kind_buzzpet.sql supabase/migrations/20261223120100_channel_travas_genericas.sql
git commit -m "feat(db): canal buzzpet no enum e travas de canal genéricas em pedidos e assinaturas

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Aplicar as três migrations (com ok do Fábio em cada uma)

**Files:** nenhum (aplicação no banco).

**Interfaces:**
- Consumes: arquivos da Task 1 e `C:\Projetos\mypet-landing\supabase\migrations\20261212120000_retail_programada.sql`.

- [ ] **Step 1: Pedir ok e aplicar a compra programada**

Perguntar ao Fábio: "Posso aplicar no Supabase a migration 20261212120000_retail_programada (tabelas da compra programada e colunas de assinatura em orders)?". Com ok, `apply_migration` com `name: "retail_programada"` e o conteúdo exato do arquivo.

- [ ] **Step 2: Conferir o nome da constraint de canal da assinatura**

```sql
select conname, pg_get_constraintdef(oid)
from pg_constraint
where conrelid = 'public.retail_subscriptions'::regclass and pg_get_constraintdef(oid) ilike '%channel%';
```

Expected: `retail_subscriptions_channel_check` com `CHECK ((channel = 'azpetshop'::text))` ou equivalente. Se o nome for outro, corrigir `20261223120100_channel_travas_genericas.sql` e fazer commit `fix(db): nome da constraint de canal da assinatura`.

- [ ] **Step 3: Pedir ok e aplicar o enum**

Perguntar: "Posso aplicar a migration 20261223120000_channel_kind_buzzpet (adiciona o canal buzzpet ao enum)?". Com ok, `apply_migration` com `name: "channel_kind_buzzpet"`.

- [ ] **Step 4: Pedir ok e aplicar as travas genéricas**

Perguntar: "Posso aplicar a migration 20261223120100_channel_travas_genericas (orders.channel e retail_subscriptions.channel passam a ser do tipo do enum, sem lista fixa)?". Com ok, `apply_migration` com `name: "channel_travas_genericas"`.

- [ ] **Step 5: Verificar**

```sql
select 'buzzpet'::public.channel_kind;
select table_name, column_name, udt_name
from information_schema.columns
where table_schema = 'public' and column_name = 'channel' and table_name in ('orders', 'retail_subscriptions');
select count(*) from pg_constraint where conname in ('orders_channel_check', 'retail_subscriptions_channel_check');
```

Expected: o cast funciona; as duas colunas com `udt_name = channel_kind`; contagem 0.

- [ ] **Step 6: Rodar os advisors de segurança**

MCP `get_advisors` (type `security`). Expected: nenhum aviso novo ligado a `retail_subscriptions`, `retail_subscription_*` ou `orders`. Se houver (ex.: tabela sem RLS), reportar ao Fábio antes de seguir.

---

### Task 3: Canal `buzzpet` no core

**Files:**
- Modify: `C:\Projetos\mypet-landing\packages\core\src\channels.ts`
- Test: `C:\Projetos\mypet-landing\packages\core\src\channels.test.ts`

**Interfaces:**
- Produces: `Channel` inclui `"buzzpet"`; `CHANNEL_LABELS.buzzpet === "Buzzpet"`; `isChannel("buzzpet") === true`.

- [ ] **Step 1: Atualizar o teste**

Em `channels.test.ts`, trocar as duas listas esperadas e acrescentar casos:

```ts
describe("CHANNELS", () => {
  it("contém todos os canais de site", () => {
    expect(CHANNELS).toEqual(["mypetbrasil", "distribuidora", "ffa_fabrica", "azpetshop", "buzzpet"]);
  });

  it("mantém todos os tipos de canal", () => {
    expect(ALL_CHANNEL_KINDS).toEqual(["mypetbrasil", "distribuidora", "ffa_fabrica", "azpetshop", "buzzpet"]);
  });
});
```

No `describe("isChannel")`, dentro de "aceita os canais válidos", acrescentar:

```ts
    expect(isChannel("buzzpet")).toBe(true);
```

No `describe("CHANNEL_LABELS")`, acrescentar:

```ts
  it("expõe o label da Buzzpet", () => {
    expect(CHANNEL_LABELS.buzzpet).toBe("Buzzpet");
  });
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd /c/Projetos/mypet-landing && pnpm --filter @mypet/core exec vitest run src/channels.test.ts`
Expected: FAIL (listas sem `buzzpet`, label indefinido).

- [ ] **Step 3: Implementar**

`channels.ts`:

```ts
export const ALL_CHANNEL_KINDS = ["mypetbrasil", "distribuidora", "ffa_fabrica", "azpetshop", "buzzpet"] as const;

export const CHANNELS = ALL_CHANNEL_KINDS;

export type Channel = (typeof CHANNELS)[number];

export const CHANNEL_LABELS: Record<Channel, string> = {
  mypetbrasil: "My Pet Brasil",
  distribuidora: "Distribuidora",
  ffa_fabrica: "FFA Fábrica",
  azpetshop: "AZ Pet Shop",
  buzzpet: "Buzzpet",
};
```

(`isChannel` fica igual.)

- [ ] **Step 4: Rodar teste e tipos**

Run: `pnpm --filter @mypet/core exec vitest run src/channels.test.ts` → PASS.
Run: `pnpm --filter @mypet/core exec tsc --noEmit` → sem erros. Se algum `Record<Channel, …>` em outro arquivo reclamar da chave nova, acrescentar a entrada `buzzpet` com o mesmo valor usado para `azpetshop` naquele mapa e citar no commit.

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/channels.ts packages/core/src/channels.test.ts
git commit -m "feat(core): canal buzzpet na lista de canais

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Admin enxerga pedidos da Buzzpet

**Files:**
- Modify: `C:\Projetos\mypet-landing\apps\admin\lib\orders.ts:10-18`
- Modify: `C:\Projetos\mypet-landing\apps\admin\app\(dashboard)\pedidos\page.tsx:11-15` e `:50-55`
- Test: `C:\Projetos\mypet-landing\apps\admin\lib\orders.test.ts`

**Interfaces:**
- Consumes: `CHANNEL_LABELS` de `@mypet/core/channels` (Task 3).
- Produces: `RETAIL_CHANNELS: readonly string[]` exportado de `apps/admin/lib/orders.ts`; `allowedManualStatuses("buzzpet", …)` com a regra do varejo.

- [ ] **Step 1: Teste**

Em `orders.test.ts`, acrescentar (junto dos testes de `allowedManualStatuses`, importando `RETAIL_CHANNELS` no import existente de `./orders`):

```ts
describe("allowedManualStatuses no varejo da Buzzpet", () => {
  it("buzzpet segue a regra do varejo (pago só pelo webhook)", () => {
    expect(allowedManualStatuses("buzzpet", "pago")).toEqual(["pago", "entregue", "cancelado"]);
  });

  it("RETAIL_CHANNELS lista as lojas com checkout de varejo", () => {
    expect(RETAIL_CHANNELS).toEqual(["azpetshop", "buzzpet"]);
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm --filter admin exec vitest run lib/orders.test.ts`
Expected: FAIL (`RETAIL_CHANNELS` não exportado; buzzpet cai na regra antiga).

- [ ] **Step 3: Implementar em `orders.ts`**

Substituir o bloco do `allowedManualStatuses`:

```ts
/** Lojas com checkout de varejo (Asaas): "pago" e "enviado" não são escolhidos à mão. */
export const RETAIL_CHANNELS: readonly string[] = ["azpetshop", "buzzpet"];

/**
 * Status que o admin pode escolher à mão. No varejo "pago" vem só do webhook do
 * Asaas e "enviado" só de "Marcar enviado"; sobram o atual, entregue e cancelado.
 * Os demais canais usam apenas os status antigos.
 */
export function allowedManualStatuses(channel: string, current: OrderStatus): OrderStatus[] {
  const list = RETAIL_CHANNELS.includes(channel) ? [current, "entregue", "cancelado"] : [...LEGACY_MANUAL_STATUSES, current];
  return [...new Set<OrderStatus>(list as OrderStatus[])];
}
```

- [ ] **Step 4: Rótulos e filtro da página de pedidos**

Em `page.tsx`, trocar o mapa local:

```ts
import { CHANNEL_LABELS } from "@mypet/core/channels";

const CHANNEL_LABEL: Record<string, string> = CHANNEL_LABELS;

/** Canais que gravam pedido hoje (filtro da lista). */
const ORDER_CHANNELS = ["mypetbrasil", "distribuidora", "azpetshop", "buzzpet"] as const;
```

E as opções do `<select name="channel">`:

```tsx
          <option value="">Todos os canais</option>
          {ORDER_CHANNELS.map((c) => (
            <option key={c} value={c}>{CHANNEL_LABELS[c]}</option>
          ))}
```

(`@mypet/core/channels` já está no `exports` de `packages/core/package.json`.)

- [ ] **Step 5: Rodar testes e tipos**

Run: `pnpm --filter admin exec vitest run` → PASS.
Run: `pnpm --filter admin exec tsc --noEmit` → sem erros.

- [ ] **Step 6: Commit**

```bash
git add apps/admin/lib/orders.ts apps/admin/lib/orders.test.ts "apps/admin/app/(dashboard)/pedidos/page.tsx"
git commit -m "feat(admin): pedidos da Buzzpet com filtro, rótulo e regra de status do varejo

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```


---

### Task 5: BuzzPet lê e grava com o canal `buzzpet`

**Files:**
- Modify: `C:\Projetos\mypet-landing\apps\buzzpet\client.config.ts:12-14`
- Modify: `C:\Projetos\mypet-landing\apps\buzzpet\app\cotacao\actions.test.ts:15-25`
- Modify: `C:\Projetos\mypet-landing\apps\buzzpet\app\checkout\actions.test.ts:40`

**Interfaces:**
- Consumes: `Channel` com `"buzzpet"` (Task 3); enum do banco com `buzzpet` (Task 2).

- [ ] **Step 1: Ajustar os testes para o canal novo**

`app/cotacao/actions.test.ts`: título do teste vira `"grava o lead de varejo no canal buzzpet e retorna ok"` e o esperado `channel: "buzzpet"`.

`app/checkout/actions.test.ts:40`:

```ts
    expect(quoteCheckout.mock.calls[0][0]).toMatchObject({ channel: "buzzpet", siteUrl: "https://loja.test" });
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm --filter buzzpet exec vitest run app/cotacao app/checkout`
Expected: FAIL (ainda `azpetshop`).

- [ ] **Step 3: Trocar o canal**

`client.config.ts`, substituir as duas linhas:

```ts
  // Canal do catálogo ainda é o da AZ Pet (o enum channel_kind não tem "buzzpet").
  catalogChannel: "azpetshop",
```

por:

```ts
  catalogChannel: "buzzpet",
```

- [ ] **Step 4: Conferir o filtro de canal do webhook**

Run: `pnpm --filter @mypet/core exec vitest run src/retail-webhook-server.test.ts -t "outra loja"`
Expected: PASS. Esse teste do core garante que, com `channel` informado, o webhook ignora pedido de outra loja; a rota da BuzzPet (`app/api/webhooks/asaas/route.ts`) já passa `channel: clientConfig.catalogChannel` para `handleAsaasWebhook` e `handleProgramadaWebhook`. Nada a mudar na rota.

- [ ] **Step 5: Suíte, tipos e build da BuzzPet**

Run: `pnpm --filter buzzpet exec vitest run` → PASS (todos).
Run: `pnpm --filter buzzpet exec tsc --noEmit` → sem erros.
Run: `pnpm --filter buzzpet build` → build ok. As páginas podem vir com vitrine vazia: o canal `buzzpet` ainda não tem produtos vinculados.

- [ ] **Step 6: Commit**

```bash
git add apps/buzzpet/client.config.ts apps/buzzpet/app/cotacao/actions.test.ts apps/buzzpet/app/checkout/actions.test.ts
git commit -m "feat(buzzpet): catálogo, pedidos e leads no canal buzzpet

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Hub Catálogo — preservar o trabalho pendente da revalidação da AZ Pet

**Files (só commit, sem editar):** os arquivos da revalidação da AZ Pet que estão sem commit no Hub.

- [ ] **Step 1: Pedir ok ao Fábio**

Mostrar `git -C "/c/Projetos/Hub Catálogo" status --short` e perguntar: "No Hub há um trabalho sem commit de outra sessão: revalidação automática da AZ Pet depois de cada edição (19 rotas, botão em Lojas, nav com quebra de linha). A fundação mexe nesses mesmos arquivos. Posso fazer o commit desse trabalho como está, separado, antes de mexer? Os arquivos de outputs/, scripts/ e docs/manual-de-uso.html ficam de fora."

Sem ok: parar a Task 6 e as Tasks 7–8 e reportar.

- [ ] **Step 2: Rodar a suíte antes do commit**

Run: `cd "/c/Projetos/Hub Catálogo" && npx vitest run src/modules/lojas` (o Hub usa npm, `package-lock.json`).
Expected: PASS. Se falhar, reportar ao Fábio sem commitar.

- [ ] **Step 3: Commit só dos arquivos da revalidação**

```bash
cd "/c/Projetos/Hub Catálogo"
git add src/app/api/categories/\[id\]/route.ts src/app/api/categories/reorder/route.ts src/app/api/categories/route.ts \
  "src/app/api/channels/category/[productId]/route.ts" src/app/api/channels/links/route.ts \
  src/app/api/import/products/route.ts src/app/api/import/products/stream/route.ts \
  "src/app/api/kits/[id]/route.ts" src/app/api/kits/route.ts src/app/api/media/upload/route.ts \
  "src/app/api/products/[id]/attributes/route.ts" "src/app/api/products/[id]/bullets/route.ts" \
  "src/app/api/products/[id]/route.ts" "src/app/api/products/[id]/sources/[sourceSlug]/cost/route.ts" \
  src/app/api/products/category/route.ts src/app/api/products/route.ts src/app/api/products/variant-groups/route.ts \
  "src/app/api/recortes/[produtoId]/manual/route.ts" "src/app/api/recortes/[produtoId]/route.ts" \
  src/app/dashboard/dashboard-nav.tsx src/app/dashboard/lojas/page.tsx \
  src/app/api/azpetshop src/modules/lojas/components/az-revalidate-button.tsx \
  src/modules/lojas/services/az-revalidate-after-write.ts src/modules/lojas/services/az-revalidate-after-write.test.ts
git status --short | grep "^A\|^M" 
git commit -m "feat(lojas): revalida o catálogo da AZ Petshop depois de cada edição e botão Atualizar loja agora

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

Expected do `git status`: só os arquivos listados acima no índice.

---

### Task 7: Hub Catálogo — canal `buzzpet`

**Files:**
- Modify: `C:\Projetos\Hub Catálogo\src\modules\channels\types\channel.ts:1-35`
- Modify: `C:\Projetos\Hub Catálogo\src\modules\products\components\product-detail.tsx:66`
- Test: `C:\Projetos\Hub Catálogo\src\modules\channels\types\channel.test.ts`

**Interfaces:**
- Produces: `ChannelKind` inclui `"buzzpet"`; `CHANNEL_LABELS.buzzpet === "Buzzpet"`; `CONTENT_CHANNELS` inclui `"buzzpet"`.

- [ ] **Step 1: Teste**

Acrescentar em `channel.test.ts`:

```ts
describe("Buzzpet channel", () => {
  it("is available as a selectable channel", () => {
    expect(ALL_CHANNEL_KINDS).toContain("buzzpet");
    expect(CHANNEL_LABELS.buzzpet).toBe("Buzzpet");
    expect(isChannelKind("buzzpet")).toBe(true);
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd "/c/Projetos/Hub Catálogo" && npx vitest run src/modules/channels/types/channel.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementar em `channel.ts`**

```ts
export type ChannelKind =
  | "mypetbrasil"
  | "amazon"
  | "mercadolivre"
  | "distribuidora"
  | "azpetshop"
  | "ffa_fabrica"
  | "buzzpet";

export const ALL_CHANNEL_KINDS: ChannelKind[] = [
  "mypetbrasil",
  "amazon",
  "mercadolivre",
  "distribuidora",
  "azpetshop",
  "ffa_fabrica",
  "buzzpet",
];

export const CHANNEL_LABELS: Record<ChannelKind, string> = {
  mypetbrasil: "MyPetBrasil",
  amazon: "Amazon",
  mercadolivre: "Mercado Livre",
  distribuidora: "Distribuidora",
  azpetshop: "AZ Petshop",
  ffa_fabrica: "FFA Fabrica",
  buzzpet: "Buzzpet",
};

export const CHANNEL_COLORS: Partial<Record<ChannelKind, { bg: string; dot: string }>> = {
  mypetbrasil: { bg: "#DFF5E3", dot: "#22A447" },
  distribuidora: { bg: "#FCE4EC", dot: "#E0457B" },
  azpetshop: { bg: "#E1F0FB", dot: "#2F8FDB" },
  mercadolivre: { bg: "#FFF6CC", dot: "#F2C200" },
  buzzpet: { bg: "#EFE8DC", dot: "#A9523A" },
};
```

(Manter o comentário existente acima de `CHANNEL_COLORS`.)

- [ ] **Step 4: Conteúdo próprio do canal**

`product-detail.tsx:66`:

```ts
const CONTENT_CHANNELS: ChannelKind[] = ["mypetbrasil", "distribuidora", "azpetshop", "buzzpet", "mercadolivre"];
```

- [ ] **Step 5: Achar outros mapas por canal**

Run: `cd "/c/Projetos/Hub Catálogo" && grep -rn "Record<ChannelKind" src --include=*.ts --include=*.tsx | grep -v test`
Depois `npx tsc --noEmit`. Para cada `Record<ChannelKind, …>` completo que quebrar, acrescentar `buzzpet` com o mesmo valor de `azpetshop` (loja própria fora da MKX). Em `mkx-client.ts`, conferir que `buzzpet` cai no "não é loja MKX" (null), como `azpetshop`.

- [ ] **Step 6: Testes e tipos**

Run: `npx vitest run` → PASS. `npx tsc --noEmit` → sem erros.

- [ ] **Step 7: Commit**

```bash
git add src/modules/channels/types/channel.ts src/modules/channels/types/channel.test.ts src/modules/products/components/product-detail.tsx
# + os arquivos ajustados no Step 5, um por um
git commit -m "feat(canais): canal Buzzpet com conteúdo próprio

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Hub Catálogo — revalidação por loja (AZ Pet e Buzzpet)

**Files:**
- Modify: `C:\Projetos\Hub Catálogo\src\modules\lojas\services\az-revalidate.ts` (vira a lista de lojas; nome do arquivo fica para não mexer nas 19 rotas)
- Modify: `C:\Projetos\Hub Catálogo\src\modules\lojas\services\az-revalidate.test.ts`
- Modify: `C:\Projetos\Hub Catálogo\src\modules\lojas\services\az-revalidate-after-write.ts:62-65`
- Create: `C:\Projetos\Hub Catálogo\src\app\api\lojas\revalidar\route.ts`
- Delete: `C:\Projetos\Hub Catálogo\src\app\api\azpetshop\revalidar\route.ts`
- Modify: `C:\Projetos\Hub Catálogo\src\modules\lojas\components\az-revalidate-button.tsx`
- Modify: `C:\Projetos\Hub Catálogo\src\app\dashboard\lojas\page.tsx`

**Interfaces:**
- Consumes: `withAzRevalidation`/`scheduleAzRevalidation` (Task 6), que seguem com o mesmo nome e assinatura.
- Produces:
  - `type RevalidateStore = { channel: "azpetshop" | "buzzpet"; label: string; site: string; urlEnv: string; defaultUrl: string }`
  - `REVALIDATE_STORES: RevalidateStore[]`
  - `findRevalidateStore(channel: string): RevalidateStore | null`
  - `revalidateStoreCatalog(store: RevalidateStore, fetchImpl?: typeof fetch): Promise<AzRevalidateResult>`
  - `revalidateAllStores(fetchImpl?: typeof fetch): Promise<AzRevalidateResult>` (resumo único: `ok` se todas ok ou puladas; `skipped` se todas puladas; `message` com as mensagens juntas)
  - `revalidateAzCatalog` continua exportada (chama a loja `azpetshop`) para não quebrar nada.

- [ ] **Step 1: Testes novos em `az-revalidate.test.ts`**

Manter os testes existentes de `revalidateAzCatalog` e acrescentar (limpando também `BUZZPET_REVALIDATE_URL` no `afterEach`):

```ts
import { REVALIDATE_STORES, findRevalidateStore, revalidateAllStores, revalidateStoreCatalog } from "./az-revalidate";

describe("lojas com revalidação", () => {
  it("lista AZ Petshop e Buzzpet", () => {
    expect(REVALIDATE_STORES.map((s) => s.channel)).toEqual(["azpetshop", "buzzpet"]);
    expect(findRevalidateStore("buzzpet")?.defaultUrl).toBe("https://www.buzzpet.com.br/api/revalidate-catalog");
    expect(findRevalidateStore("mypetbrasil")).toBeNull();
  });

  it("Buzzpet: POST com Bearer na URL padrão e mensagem com o nome da loja", async () => {
    process.env.CATALOG_REVALIDATE_SECRET = "s3";
    const f = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    const r = await revalidateStoreCatalog(findRevalidateStore("buzzpet")!, f);
    expect(r).toEqual({ ok: true, message: "Buzzpet: catálogo revalidado." });
    expect(f).toHaveBeenCalledWith("https://www.buzzpet.com.br/api/revalidate-catalog", {
      method: "POST",
      headers: { authorization: "Bearer s3" },
    });
  });

  it("URL da loja pode vir do env", async () => {
    process.env.CATALOG_REVALIDATE_SECRET = "s3";
    process.env.BUZZPET_REVALIDATE_URL = "https://preview.buzzpet.test/api/revalidate-catalog";
    const f = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    await revalidateStoreCatalog(findRevalidateStore("buzzpet")!, f);
    expect(f.mock.calls[0][0]).toBe("https://preview.buzzpet.test/api/revalidate-catalog");
  });

  it("todas as lojas: ok quando todas respondem ok", async () => {
    process.env.CATALOG_REVALIDATE_SECRET = "s3";
    const f = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    const r = await revalidateAllStores(f);
    expect(f).toHaveBeenCalledTimes(2);
    expect(r.ok).toBe(true);
    expect(r.message).toContain("AZ Petshop");
    expect(r.message).toContain("Buzzpet");
  });

  it("todas as lojas: uma falha deixa ok=false e não pula as outras", async () => {
    process.env.CATALOG_REVALIDATE_SECRET = "s3";
    const f = vi
      .fn()
      .mockResolvedValueOnce(new Response("x", { status: 500 }))
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));
    const r = await revalidateAllStores(f);
    expect(f).toHaveBeenCalledTimes(2);
    expect(r).toMatchObject({ ok: false });
    expect(r.message).toMatch(/500/);
  });

  it("todas as lojas sem secret: skipped", async () => {
    const r = await revalidateAllStores(vi.fn());
    expect(r).toMatchObject({ ok: true, skipped: true });
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx vitest run src/modules/lojas/services/az-revalidate.test.ts`
Expected: FAIL (exports inexistentes).

- [ ] **Step 3: Implementar `az-revalidate.ts`**

```ts
export type AzRevalidateResult = { ok: boolean; skipped?: boolean; message: string };

/** Loja própria que lê o catálogo direto do Hub com cache (tag "catalog"). */
export type RevalidateStore = {
  channel: "azpetshop" | "buzzpet";
  label: string;
  site: string;
  /** Variável que troca a URL (ex.: preview). */
  urlEnv: string;
  defaultUrl: string;
};

export const REVALIDATE_STORES: RevalidateStore[] = [
  {
    channel: "azpetshop",
    label: "AZ Petshop",
    site: "azpetshop.com.br",
    urlEnv: "AZPETSHOP_REVALIDATE_URL",
    defaultUrl: "https://www.azpetshop.com.br/api/revalidate-catalog",
  },
  {
    channel: "buzzpet",
    label: "Buzzpet",
    site: "buzzpet.com.br",
    urlEnv: "BUZZPET_REVALIDATE_URL",
    defaultUrl: "https://www.buzzpet.com.br/api/revalidate-catalog",
  },
];

export function findRevalidateStore(channel: string): RevalidateStore | null {
  return REVALIDATE_STORES.find((s) => s.channel === channel) ?? null;
}

/**
 * Expira o cache do catálogo de uma loja para ela mostrar já os valores novos.
 * Todas as lojas usam o mesmo segredo (CATALOG_REVALIDATE_SECRET).
 */
export async function revalidateStoreCatalog(
  store: RevalidateStore,
  fetchImpl: typeof fetch = fetch,
): Promise<AzRevalidateResult> {
  const secret = process.env.CATALOG_REVALIDATE_SECRET;
  if (!secret) {
    return {
      ok: false,
      skipped: true,
      message: `${store.label}: CATALOG_REVALIDATE_SECRET não configurado; a loja atualiza quando o cache expirar.`,
    };
  }
  const url = process.env[store.urlEnv] || store.defaultUrl;
  try {
    const res = await fetchImpl(url, { method: "POST", headers: { authorization: `Bearer ${secret}` } });
    return res.ok
      ? { ok: true, message: `${store.label}: catálogo revalidado.` }
      : { ok: false, message: `${store.label}: revalidação recusada (HTTP ${res.status}).` };
  } catch (error) {
    return { ok: false, message: `${store.label}: revalidação falhou (${(error as Error).message}).` };
  }
}

/** Todas as lojas; uma falha não impede as outras. */
export async function revalidateAllStores(fetchImpl: typeof fetch = fetch): Promise<AzRevalidateResult> {
  const results = await Promise.all(REVALIDATE_STORES.map((s) => revalidateStoreCatalog(s, fetchImpl)));
  return {
    ok: results.every((r) => r.ok || r.skipped),
    skipped: results.every((r) => r.skipped) || undefined,
    message: results.map((r) => r.message).join(" "),
  };
}

/** Compatibilidade: só a AZ Petshop. */
export function revalidateAzCatalog(fetchImpl: typeof fetch = fetch): Promise<AzRevalidateResult> {
  return revalidateStoreCatalog(REVALIDATE_STORES[0], fetchImpl);
}
```

Ajuste no teste antigo "sem secret": continua `{ ok: false, skipped: true }` para `revalidateAzCatalog` — passa. Os testes antigos com a mensagem "AZ Petshop: …" seguem iguais.

Nota sobre "todas as lojas sem secret": `ok` é `true` (todas puladas contam como ok) e `skipped: true`. O agendador só loga quando `!ok && !skipped`, então segredo ausente não gera aviso a cada edição.

- [ ] **Step 4: Agendador revalida todas as lojas**

Em `az-revalidate-after-write.ts`, trocar o import e a instância padrão:

```ts
import { revalidateAllStores, type AzRevalidateResult } from "./az-revalidate";
```

```ts
export const { scheduleAzRevalidation, withAzRevalidation } = createAzRevalidationScheduler({
  revalidate: () => revalidateAllStores(),
  schedule: (task) => after(task),
});
```

Atualizar o comentário do topo de `createAzRevalidationScheduler`: "As lojas próprias (AZ Petshop, Buzzpet) guardam o catálogo em cache por dias…". O teste existente do agendador não muda (ele injeta `revalidate`).

- [ ] **Step 5: Rota genérica e remoção da rota da AZ**

Criar `src/app/api/lojas/revalidar/route.ts`:

```ts
import { NextResponse } from "next/server";
import { AuthError, requireRole } from "@/modules/shared/lib/auth";
import { findRevalidateStore, revalidateStoreCatalog } from "@/modules/lojas/services/az-revalidate";

/** Botão "Atualizar loja agora": expira na hora o cache do catálogo de uma loja própria. */
export async function POST(request: Request) {
  try {
    await requireRole(request, ["admin", "editor"]);
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ ok: false, message: error.message }, { status: error.status });
    }
    throw error;
  }
  const body = (await request.json().catch(() => null)) as { channel?: unknown } | null;
  const store = typeof body?.channel === "string" ? findRevalidateStore(body.channel) : null;
  if (!store) return NextResponse.json({ ok: false, message: "Loja desconhecida." }, { status: 400 });
  const result = await revalidateStoreCatalog(store);
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
```

Apagar: `git rm -r src/app/api/azpetshop` (depois do commit da Task 6, ela está versionada).

- [ ] **Step 6: Botão por loja**

`az-revalidate-button.tsx`:

```tsx
"use client";

import { useState } from "react";

export function AzRevalidateButton({ channel }: { channel: string }) {
  const [state, setState] = useState<{ busy: boolean; ok?: boolean; message?: string }>({ busy: false });

  async function run() {
    setState({ busy: true });
    try {
      const res = await fetch("/api/lojas/revalidar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ channel }),
      });
      const body = (await res.json()) as { ok: boolean; message: string };
      setState({ busy: false, ok: body.ok, message: body.message });
    } catch (error) {
      setState({ busy: false, ok: false, message: (error as Error).message });
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={run}
        disabled={state.busy}
        className="rounded-md border px-3 py-1.5 text-sm hover:border-gray-400 disabled:opacity-50"
      >
        {state.busy ? "Atualizando…" : "Atualizar loja agora"}
      </button>
      {state.message && (
        <p className={`mt-2 text-xs ${state.ok ? "text-green-700" : "text-amber-700"}`}>{state.message}</p>
      )}
    </div>
  );
}
```

- [ ] **Step 7: Página Lojas com uma seção por loja própria**

Em `src/app/dashboard/lojas/page.tsx`, importar `REVALIDATE_STORES` de `@/modules/lojas/services/az-revalidate` e trocar a `<section>` fixa da AZ por:

```tsx
      {REVALIDATE_STORES.map((store) => (
        <section key={store.channel} className="mt-6 rounded-lg border bg-white p-4">
          <span className="font-medium">{store.label}</span>
          <span className="block text-xs text-gray-500">{store.site}</span>
          <p className="mt-2 text-sm text-gray-600">
            A loja lê o catálogo direto do Hub e se atualiza sozinha depois de cada edição. Use o botão se algo
            não aparecer.
          </p>
          <div className="mt-3">
            <AzRevalidateButton channel={store.channel} />
          </div>
        </section>
      ))}
```

- [ ] **Step 8: Testes, tipos, lint**

Run: `npx vitest run src/modules/lojas` → PASS.
Run: `npx tsc --noEmit` → sem erros.
Run: `npm run lint` → sem erros novos nos arquivos tocados.

- [ ] **Step 9: Commit**

```bash
git add src/modules/lojas/services/az-revalidate.ts src/modules/lojas/services/az-revalidate.test.ts \
  src/modules/lojas/services/az-revalidate-after-write.ts src/app/api/lojas/revalidar/route.ts \
  src/modules/lojas/components/az-revalidate-button.tsx src/app/dashboard/lojas/page.tsx
git commit -m "feat(lojas): revalidação do catálogo por loja (AZ Petshop e Buzzpet)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

(O `git rm` do Step 5 já deixou a remoção da rota antiga no índice.)

---

### Task 9: Tirar o laço do canal da AZ Pet (dado, com ok)

**Files:** nenhum.

- [ ] **Step 1: Levantar o vínculo**

```sql
select l.product_id, p.reference, p.name, l.channel, l.is_active
from public.product_channel_links l
join public.products p on p.id = l.product_id
where l.channel = 'azpetshop'
  and (p.name ilike '%laço%' or p.name ilike '%laco%' or p.name ilike '%gravata%' or p.name ilike '%bandana%');
```

Expected: 1 linha (o laço/gravata vinculado em 2026-12-16). Conferir também se há preço em `product_channel_prices` para esse produto no canal `azpetshop`.

- [ ] **Step 2: Pedir ok e remover**

Mostrar a linha ao Fábio e perguntar: "Posso tirar esse produto do canal azpetshop (apagar o vínculo e o preço dele nesse canal)? Ele passa a ser cadastrado como kit no canal buzzpet pelo Hub." Com ok:

```sql
delete from public.product_channel_prices where channel = 'azpetshop' and product_id = '<id da linha>';
delete from public.product_channel_links where channel = 'azpetshop' and product_id = '<id da linha>';
```

Se o Fábio preferir fazer pelo Hub, pular o SQL e registrar.

- [ ] **Step 3: Revalidar a AZ Pet**

Pelo botão "Atualizar loja agora" da AZ Petshop no Hub (depois do deploy do Hub) ou aguardar o cache; anotar no diário da frente.

---

### Task 10: Checklist `docs/NOVA-LOJA.md`

**Files:**
- Create: `C:\Projetos\mypet-landing\docs\NOVA-LOJA.md`

- [ ] **Step 1: Escrever o checklist**

Conteúdo completo:

```markdown
# Nova loja no monorepo

Passo a passo para criar uma loja própria (app Next.js em `apps/<loja>`) que lê o
catálogo do Hub. Escrito ao criar a Buzzpet (2026-12-23). Cada passo diz onde mexer.

## 1. Canal no banco
- Migration nova em `supabase/migrations/` só com
  `alter type public.channel_kind add value if not exists '<canal>';`
  (sozinha no arquivo: o valor novo não pode ser usado na mesma transação).
- Pedidos (`orders.channel`) e assinaturas (`retail_subscriptions.channel`) já são do
  tipo do enum: não há lista de lojas para atualizar.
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
  - `src/modules/lojas/services/az-revalidate.ts`: `REVALIDATE_STORES`.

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
```

- [ ] **Step 2: Commit**

```bash
cd /c/Projetos/mypet-landing
git add docs/NOVA-LOJA.md
git commit -m "docs: checklist de nova loja no monorepo

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Verificação final, push e roteiro para pôr no ar

**Files:** nenhum novo.

- [ ] **Step 1: Verificação completa no mypet-landing**

```bash
cd /c/Projetos/mypet-landing
pnpm --filter @mypet/core exec vitest run
pnpm --filter admin exec vitest run
pnpm --filter buzzpet exec vitest run
pnpm --filter azpetshop exec vitest run
pnpm --filter buzzpet exec tsc --noEmit
pnpm --filter admin exec tsc --noEmit
pnpm --filter buzzpet build
```

Expected: tudo passando. A `azpetshop` roda para garantir que a mudança no core não a quebrou.

- [ ] **Step 2: Conferir no navegador (local)**

`pnpm dev:buzzpet` (porta 4108). Abrir `/`, uma categoria e `/busca`: páginas carregam sem erro (vitrine pode estar vazia). Conferir no console do servidor que não há erro de canal.

- [ ] **Step 3: Pedir ok e fazer push**

Perguntar ao Fábio: "Posso fazer o push da main do mypet-landing (inclui a BuzzPet, a compra programada e a fundação) e da main do Hub Catálogo?". Com ok:

```bash
cd /c/Projetos/mypet-landing && git push origin main
cd "/c/Projetos/Hub Catálogo" && git push origin main
```

Lembrar que o push do mypet-landing dispara deploy das lojas existentes na Vercel (azpetshop, mypet etc.). Conferir depois que o deploy da azpetshop ficou pronto.

- [ ] **Step 4: Entregar o roteiro ao Fábio (passos manuais)**

Mensagem com:
1. Vercel → Add New Project → repositório `mypet-landing` → Root Directory `apps/buzzpet` → framework Next.js (mesmas opções de build dos outros apps).
2. Variáveis (Production e Preview), copiando os valores do projeto azpetshop onde forem os mesmos: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_WHATSAPP_NUMBER`, `CATALOG_REVALIDATE_SECRET` (o mesmo do Hub), `NEXT_PUBLIC_GA_ID` (propriedade nova da Buzzpet no GA4). As de checkout (Asaas, Melhor Envio, SMTP) ficam para a parte 2.
3. Domains → `www.buzzpet.com.br` e `buzzpet.com.br` (redirect para o www). Na Cloudflare, os registros que a Vercel mostrar (CNAME do www para `cname.vercel-dns.com`, A do apex), com proxy desligado (nuvem cinza).
4. No Hub: vincular os kits ao canal Buzzpet com preço, título e slug; depois "Atualizar loja agora" da Buzzpet.
5. Conferir www.buzzpet.com.br: home, categoria, produto, pedido pelo WhatsApp.

- [ ] **Step 5: Registrar**

Atualizar a nota da frente no Obsidian (`Frentes/mypet-landing/AZ Pet laços e bandanas.md`): `status: aguardando`, `espera: acao`, `bloqueio` com os passos manuais da Vercel/DNS/kits, `proximo_passo: parte 2 (checkout online)` e entrada no diário com os commits.
