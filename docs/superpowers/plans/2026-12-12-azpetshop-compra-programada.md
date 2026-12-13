# AZ Pet Shop: Compra programada — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** assinatura de consumíveis ("Compra programada") na loja azpetshop. O 1º pedido tem 35% de desconto nos itens programados (teto de R$ 50, uma vez por CPF) e as entregas seguintes têm 5%. O pagamento é por cartão, cobrado sozinho pelo Asaas. O cliente gerencia tudo por um link que recebe no e-mail.

**Architecture:**
- O banco `hub_catalogo` é a fonte da verdade: tabelas `retail_subscriptions` e `retail_subscription_items`, e cada entrega vira um `orders` normal.
- O Asaas guarda o cartão por meio de um checkout hospedado `RECURRENT` e cobra a assinatura.
- A loja ajusta o valor e a data de cada cobrança: pelo webhook, depois de cada pagamento, e por uma rotina diária 3 dias antes de cada cobrança.
- As regras puras e os clientes de API ficam em `packages/core`, e são opt-in por `clientConfig.retail.programada`.
- Telas, e-mails e elegibilidade (árvore de categorias própria) ficam em `apps/azpetshop`.

**Tech Stack:** Next.js 16 (App Router, server actions, route handlers), React, Supabase (Postgres + supabase-js), Asaas API v3, Melhor Envio, nodemailer, Vitest, pnpm monorepo, Vercel Cron.

**Spec:** `C:\Projetos\mypet-landing\docs\superpowers\specs\2026-12-12-azpetshop-compra-programada-design.md`

## Global Constraints

**Oferta**
- Desconto do 1º pedido: **35% nos itens programados, teto de R$ 50**, uma vez por CPF (para sempre, mesmo depois de cancelar).
- Desconto das entregas seguintes: **5%** nos itens programados, sobre o preço atual da loja.
- Frete sempre cobrado (Melhor Envio, cotado a cada entrega).
- Itens avulsos no carrinho misto: preço cheio, só na 1ª entrega, **na mesma cobrança**.

**Ciclo e pagamento**
- Intervalos: **2, 4, 6 ou 8 semanas**, padrão 4. É um intervalo só por compra programada: mudar o intervalo de uma linha muda o de todas.
- Pagamento: **só cartão de crédito, à vista** (`billingTypes: ["CREDIT_CARD"]`, `chargeTypes: ["RECURRENT"]`).
- Sem fidelidade: pular, adiar, trocar intervalo, mudar quantidade, trocar cartão e cancelar, tudo sozinho.

**Elegibilidade e copy**
- Elegíveis: produtos cujo nó na árvore da loja (`apps/azpetshop/lib/arvore.ts`) está em `tapete-higienico`, `fraldas-e-calcinhas`, `educador-e-limpeza` ou `areia-para-gato`. A árvore ainda não tem ração, petiscos nem antipulgas; quando entrarem, é só acrescentar o slug.
- Compra programada **pré-selecionada** na página do produto elegível, com o preço da compra única visível.
- Nome na loja: "Compra programada". Proibido usar "Atacado", "Cotação" ou "CNPJ" na copy.

**Restrições técnicas**
- O comportamento novo do core é opt-in (`clientConfig.retail.programada`). Os outros sites não podem mudar.
- Nada do navegador é confiável: preço, elegibilidade, desconto e frete são sempre recalculados no servidor.
- LGPD: não registrar e-mail, CPF nem endereço do cliente nos logs.
- Datas de negócio no fuso `America/Sao_Paulo`, no formato `YYYY-MM-DD`.
- Next.js 16: antes de criar route handler, server action ou página, ler o guia correspondente em `apps/azpetshop/node_modules/next/dist/docs/` (exigência do `AGENTS.md`).
- Trabalhar direto na `main`, sem worktree (preferência do Fábio). Commits pequenos, só com os arquivos da tarefa (a árvore tem mudanças de outras frentes que não entram).
- Rodar testes: `pnpm --filter @mypet/core test` e `pnpm --filter azpetshop test`. Os 7 testes de `checkout-form.test.tsx` já falham antes deste trabalho (mock do ViaCEP); não são regressão.

---

## Mapa de arquivos

**Criar**

| Arquivo | Responsabilidade |
|---|---|
| `scripts/asaas-spike-programada.ts` | Spike no sandbox (Task 1) |
| `supabase/migrations/20261212120000_retail_programada.sql` | Tabelas, colunas em `orders` e índices |
| `packages/core/src/retail-programada.ts` (+ `.test.ts`) | Regras puras: desconto, teto, intervalos, datas, montagem da entrega |
| `packages/core/src/retail-programada-server.ts` (+ `.test.ts`) | Início do checkout programado e repreço tolerante a esgotados |
| `packages/core/src/retail-programada-webhook.ts` (+ `.test.ts`) | Eventos do Asaas de assinatura e pagamento → pedido da entrega |
| `packages/core/src/retail-programada-cron.ts` (+ `.test.ts`) | Rotina diária: reprecificar, recotar frete, atualizar o Asaas, avisar |
| `packages/core/src/retail-programada-manage.ts` (+ `.test.ts`) | Leitura por token e ações do cliente |
| `packages/core/src/components/programada-selector.tsx` (+ `.test.tsx`) | Seletor "Compra única / Compra programada" |
| `apps/azpetshop/lib/programada.ts` (+ `.test.ts`) | Nós elegíveis e verificação de elegibilidade por id (servidor) |
| `apps/azpetshop/lib/programada-emails.ts` (+ `.test.ts`) | E-mails da compra programada |
| `apps/azpetshop/app/api/cron/compras-programadas/route.ts` | Endpoint do Vercel Cron |
| `apps/azpetshop/app/programada/page.tsx`, `reenviar-form.tsx`, `actions.ts` | "Reenviar meu link" |
| `apps/azpetshop/app/programada/[token]/page.tsx`, `gerenciar.tsx`, `actions.ts` | Página de gestão |

**Modificar**
- `packages/core/src/asaas.ts` (+ teste): checkout recorrente, atualizar e cancelar assinatura, parser de eventos.
- `packages/core/src/retail.ts`: `RetailConfig.programada?`.
- `packages/core/src/cart.ts` (+ teste) e `packages/core/src/components/cart-provider.tsx`: `programada`, `programavel` e `setProgramada`.
- `packages/core/src/retail-checkout-server.ts`: exportar `priceAndQuote`.
- `packages/core/src/retail-orders-server.ts`: ler `discount`.
- `packages/core/src/components/retail-buy-action.tsx` e `product-variant-panel.tsx`: prop opcional `programavel`.
- `packages/core/package.json`: exports novos.
- `apps/azpetshop/lib/empresa.ts`: `RETAIL.programada`.
- `apps/azpetshop/lib/pedido-emails.ts`: linha de desconto e link de gestão.
- `apps/azpetshop/lib/checkout-env.ts`: `cronEnv()`.
- `apps/azpetshop/lib/politicas.ts`: política "compra-programada".
- `apps/azpetshop/app/produtos/[id]/page.tsx`: passa `programavel`.
- `apps/azpetshop/app/cotacao/cotacao-content.tsx`: seletor por linha.
- `apps/azpetshop/app/checkout/actions.ts` e `checkout-form.tsx`: caminho programado.
- `apps/azpetshop/app/api/webhooks/asaas/route.ts`: despacha para o handler da programada.
- `apps/azpetshop/vercel.json`: `crons`.

---

### Task 1: Spike no sandbox do Asaas (gate do plano A × plano B)

O resultado decide como as Tasks 7, 8 e 9 movem datas. **Não seguir para a Task 7 sem registrar o resultado na spec.**

**Pré-requisito do Fábio:** chave de API do **sandbox** do Asaas (com as permissões de CHECKOUT e de assinaturas) exportada como `ASAAS_SANDBOX_KEY`. Não colar a chave em arquivo nem em commit.

**Files:**
- Create: `scripts/asaas-spike-programada.ts`
- Modify: `docs/superpowers/specs/2026-12-12-azpetshop-compra-programada-design.md` (seção "Resultado do spike")

**Interfaces:**
- Consumes: nada.
- Produces: o registro, na spec, de qual plano vale (A ou B), dos campos de vínculo presentes nos eventos e de como pular uma cobrança já gerada.

- [ ] **Step 1: Escrever o script do spike**

```ts
// scripts/asaas-spike-programada.ts
// Uso:
//   pnpm tsx scripts/asaas-spike-programada.ts criar
//   pnpm tsx scripts/asaas-spike-programada.ts inspecionar <checkoutId>
//   pnpm tsx scripts/asaas-spike-programada.ts mexer <subscriptionId>
// Exige ASAAS_SANDBOX_KEY no ambiente. Só fala com o sandbox.
const BASE = "https://api-sandbox.asaas.com";
const KEY = process.env.ASAAS_SANDBOX_KEY;
if (!KEY) throw new Error("Defina ASAAS_SANDBOX_KEY");

async function api(method: string, path: string, body?: unknown) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json", Accept: "application/json", access_token: KEY! },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  console.log(`\n${method} ${path} → ${res.status}`);
  console.log(JSON.stringify(data, null, 2));
  return data as Record<string, unknown>;
}

const PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

function hojeMais(dias: number): string {
  const d = new Date(Date.now() + dias * 86_400_000);
  return d.toISOString().slice(0, 10);
}

async function criar() {
  // 1ª cobrança de R$ 65,00; assinatura mensal com 1ª renovação em 28 dias.
  await api("POST", "/v3/checkouts", {
    billingTypes: ["CREDIT_CARD"],
    chargeTypes: ["RECURRENT"],
    minutesToExpire: 60,
    externalReference: "prog:spike-1",
    callback: {
      successUrl: "https://www.azpetshop.com.br/programada",
      cancelUrl: "https://www.azpetshop.com.br/checkout",
      expiredUrl: "https://www.azpetshop.com.br/checkout",
    },
    items: [{ name: "Compra programada", quantity: 1, value: 65, imageBase64: PNG }],
    subscription: { cycle: "MONTHLY", nextDueDate: hojeMais(28) },
    customerData: {
      name: "Teste Spike",
      cpfCnpj: "52998224725",
      email: "spike@exemplo.com",
      phone: "11988887777",
    },
  });
  console.log("\nAbra o link acima e pague com o cartão de teste do sandbox (5162306219378829, 05/2030, CVV 318).");
}

async function inspecionar(checkoutId: string) {
  const subs = await api("GET", `/v3/subscriptions?limit=10`);
  const lista = (subs.data as { id: string; checkoutSession?: string; externalReference?: string }[]) ?? [];
  const sub = lista.find((s) => s.checkoutSession === checkoutId) ?? lista[0];
  if (!sub) return;
  console.log(`\nAssinatura do checkout: ${sub.id} (checkoutSession=${sub.checkoutSession}, externalReference=${sub.externalReference})`);
  await api("GET", `/v3/subscriptions/${sub.id}/payments`);
}

async function mexer(subscriptionId: string) {
  // A) muda o valor das próximas cobranças, inclusive as pendentes já geradas
  await api("PUT", `/v3/subscriptions/${subscriptionId}`, { value: 61.75, updatePendingPayments: true });
  // B) move a próxima cobrança para hoje + 6 semanas (intervalo que o Asaas não tem)
  await api("PUT", `/v3/subscriptions/${subscriptionId}`, { nextDueDate: hojeMais(42), updatePendingPayments: true });
  // C) confere o que ficou valendo
  await api("GET", `/v3/subscriptions/${subscriptionId}`);
  await api("GET", `/v3/subscriptions/${subscriptionId}/payments`);
}

const [cmd, arg] = process.argv.slice(2);
if (cmd === "criar") await criar();
else if (cmd === "inspecionar" && arg) await inspecionar(arg);
else if (cmd === "mexer" && arg) await mexer(arg);
else console.log("Comandos: criar | inspecionar <checkoutId> | mexer <subscriptionId>");
```

- [ ] **Step 2: Criar o checkout e pagar**

Run: `ASAAS_SANDBOX_KEY=... pnpm tsx scripts/asaas-spike-programada.ts criar`
Expected: `POST /v3/checkouts → 200` com `id` e `link`. Abra o `link` e pague com o cartão de teste do sandbox.

Também cadastre, no painel do sandbox, um webhook para um receptor temporário (ex.: webhook.site) com os eventos `CHECKOUT_PAID`, `SUBSCRIPTION_CREATED`, `PAYMENT_CREATED`, `PAYMENT_CONFIRMED` e `PAYMENT_UPDATED`, e guarde os payloads que chegarem.

- [ ] **Step 3: Inspecionar a assinatura criada**

Run: `ASAAS_SANDBOX_KEY=... pnpm tsx scripts/asaas-spike-programada.ts inspecionar <checkoutId>`
Expected: assinatura com `checkoutSession` igual ao checkout. Anote:
- se `externalReference` foi herdado;
- quantas cobranças existem e se a próxima já está gerada (status `PENDING`).

- [ ] **Step 4: Testar valor e data**

Run: `ASAAS_SANDBOX_KEY=... pnpm tsx scripts/asaas-spike-programada.ts mexer <subscriptionId>`
Expected (plano A confirmado):
- o PUT de `value` responde 200;
- o PUT de `nextDueDate` responde 200;
- no GET final a assinatura tem `value: 61.75` e `nextDueDate` em hoje + 42 dias;
- a cobrança pendente, se existir, aparece com o valor e o vencimento novos.

- [ ] **Step 5: Registrar o resultado na spec**

Acrescente ao fim da spec:

```markdown
## Resultado do spike (AAAA-MM-DD)

- Checkout RECURRENT cria a assinatura? sim/não. `checkoutSession` na assinatura? sim/não. `externalReference` herdado? sim/não.
- Eventos recebidos no pagamento, na ordem: ...
- `payment.subscription` e `payment.checkoutSession` vêm no PAYMENT_CONFIRMED? sim/não. `subscription.checkoutSession` vem no SUBSCRIPTION_CREATED? sim/não.
- PUT `value`: aceito? Altera a cobrança pendente com `updatePendingPayments`? ...
- PUT `nextDueDate`: aceito? Move a cobrança pendente? ...
- Quando o Asaas gera a próxima cobrança: ...
- **Decisão: plano A (2/4/6/8 semanas) | plano B (15/30/60 dias).**
```

Se for **plano B**, troque nas Tasks seguintes:
- `intervalsWeeks: [2, 4, 6, 8]` por `intervalsWeeks: [2, 4, 8]`;
- `cycleFor` (Task 2) para `2 → "BIWEEKLY"`, `4 → "MONTHLY"`, `8 → "BIMONTHLY"`;
- a copy "a cada X semanas" por "a cada 15/30/60 dias" (função `intervalLabel` da Task 2).

O webhook deixa de mover `nextDueDate` (manda só `value`).

- [ ] **Step 6: Commit**

```bash
git add scripts/asaas-spike-programada.ts docs/superpowers/specs/2026-12-12-azpetshop-compra-programada-design.md
git commit -m "chore(azpetshop): spike do checkout recorrente do Asaas e resultado na spec"
```

---

### Task 2: Regras puras da compra programada (core)

**Files:**
- Create: `packages/core/src/retail-programada.ts`
- Create: `packages/core/src/retail-programada.test.ts`
- Modify: `packages/core/src/retail.ts` (tipo `RetailConfig`)
- Modify: `packages/core/package.json` (export `./retail-programada`)

**Interfaces:**
- Consumes: nada.
- Produces (usado por todas as tasks seguintes):

```ts
export type ProgramadaConfig = {
  firstOrderPct: number; // 0.35
  firstOrderCap: number; // 50
  recurringPct: number; // 0.05
  intervalsWeeks: number[]; // [2, 4, 6, 8]
  defaultWeeks: number; // 4
};
export type DeliveryLine = { id: string; name: string; qty: number; unitPrice: number; programada: boolean };
export type Delivery = { lines: DeliveryLine[]; subtotal: number; discount: number; shipping: number; total: number };
export function isValidInterval(cfg: ProgramadaConfig, weeks: unknown): weeks is number;
export function intervalLabel(weeks: number): string;
export function cycleFor(weeks: number): "MONTHLY" | "BIWEEKLY" | "BIMONTHLY";
export function programadaDiscount(cfg: ProgramadaConfig, programadosSubtotal: number, firstOrder: boolean): number;
export function buildDelivery(lines: DeliveryLine[], cfg: ProgramadaConfig, firstOrder: boolean, shipping: number): Delivery;
export function todayInSaoPaulo(now?: Date): string; // "YYYY-MM-DD"
export function addDays(date: string, days: number): string;
export function addWeeks(date: string, weeks: number): string;
export function previewPrices(cfg: ProgramadaConfig, unitPrice: number): { first: number; recurring: number };
```

- [ ] **Step 1: Escrever os testes**

```ts
// packages/core/src/retail-programada.test.ts
import { describe, expect, it } from "vitest";
import {
  addDays,
  addWeeks,
  buildDelivery,
  cycleFor,
  intervalLabel,
  isValidInterval,
  previewPrices,
  programadaDiscount,
  todayInSaoPaulo,
  type ProgramadaConfig,
} from "./retail-programada";

const cfg: ProgramadaConfig = { firstOrderPct: 0.35, firstOrderCap: 50, recurringPct: 0.05, intervalsWeeks: [2, 4, 6, 8], defaultWeeks: 4 };

describe("programadaDiscount", () => {
  it("1º pedido: 35% abaixo do teto", () => {
    expect(programadaDiscount(cfg, 100, true)).toBe(35);
  });
  it("1º pedido: limita ao teto de R$ 50", () => {
    expect(programadaDiscount(cfg, 160, true)).toBe(50);
  });
  it("entregas seguintes: 5% sem teto", () => {
    expect(programadaDiscount(cfg, 1000, false)).toBe(50);
    expect(programadaDiscount(cfg, 160, false)).toBe(8);
  });
  it("arredonda em centavos", () => {
    expect(programadaDiscount(cfg, 33.33, true)).toBe(11.67);
  });
  it("subtotal zero ou negativo não gera desconto", () => {
    expect(programadaDiscount(cfg, 0, true)).toBe(0);
    expect(programadaDiscount(cfg, -5, false)).toBe(0);
  });
});

describe("buildDelivery", () => {
  const lines = [
    { id: "a", name: "Areia", qty: 2, unitPrice: 50, programada: true },
    { id: "b", name: "Brinquedo", qty: 1, unitPrice: 40, programada: false },
  ];
  it("desconto só sobre os programados; avulso a preço cheio; soma o frete", () => {
    expect(buildDelivery(lines, cfg, true, 20)).toEqual({ lines, subtotal: 140, discount: 35, shipping: 20, total: 125 });
  });
  it("recorrente usa 5%", () => {
    expect(buildDelivery([lines[0]], cfg, false, 15.5)).toEqual({ lines: [lines[0]], subtotal: 100, discount: 5, shipping: 15.5, total: 110.5 });
  });
});

describe("intervalos", () => {
  it("aceita só os intervalos configurados", () => {
    expect(isValidInterval(cfg, 4)).toBe(true);
    expect(isValidInterval(cfg, 3)).toBe(false);
    expect(isValidInterval(cfg, "4")).toBe(false);
  });
  it("rótulo em semanas", () => {
    expect(intervalLabel(2)).toBe("a cada 2 semanas");
    expect(intervalLabel(4)).toBe("a cada 4 semanas");
  });
  it("ciclo do Asaas (plano A cria MONTHLY e a loja move as datas)", () => {
    expect(cycleFor(2)).toBe("MONTHLY");
    expect(cycleFor(8)).toBe("MONTHLY");
  });
});

describe("datas", () => {
  it("hoje no fuso de São Paulo", () => {
    // 02:00 UTC de 13/12 ainda é 12/12 em São Paulo (UTC-3)
    expect(todayInSaoPaulo(new Date("2026-12-13T02:00:00Z"))).toBe("2026-12-12");
  });
  it("soma dias e semanas atravessando mês e ano", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addWeeks("2026-12-12", 4)).toBe("2027-01-09");
    expect(addWeeks("2026-02-01", 6)).toBe("2026-03-15");
  });
});

describe("previewPrices", () => {
  it("preço unitário no 1º pedido (com teto) e nas seguintes", () => {
    expect(previewPrices(cfg, 100)).toEqual({ first: 65, recurring: 95 });
    expect(previewPrices(cfg, 200)).toEqual({ first: 150, recurring: 190 });
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm --filter @mypet/core test -- retail-programada`
Expected: FAIL com "Failed to resolve import ./retail-programada".

- [ ] **Step 3: Implementar**

```ts
// packages/core/src/retail-programada.ts
// Regras puras da "Compra programada" (assinatura de varejo). Sem I/O.

export type ProgramadaConfig = {
  /** Desconto do 1º pedido sobre os itens programados (0.35 = 35%). */
  firstOrderPct: number;
  /** Teto do desconto do 1º pedido, em reais. */
  firstOrderCap: number;
  /** Desconto das entregas seguintes (0.05 = 5%), sem teto. */
  recurringPct: number;
  /** Intervalos oferecidos, em semanas. */
  intervalsWeeks: number[];
  defaultWeeks: number;
};

export type DeliveryLine = { id: string; name: string; qty: number; unitPrice: number; programada: boolean };
export type Delivery = { lines: DeliveryLine[]; subtotal: number; discount: number; shipping: number; total: number };

const round2 = (n: number) => Math.round(n * 100) / 100;

export function isValidInterval(cfg: ProgramadaConfig, weeks: unknown): weeks is number {
  return typeof weeks === "number" && cfg.intervalsWeeks.includes(weeks);
}

export function intervalLabel(weeks: number): string {
  return `a cada ${weeks} semanas`;
}

/** Plano A: toda assinatura nasce mensal no Asaas e a loja move a próxima data (ver spike na spec). */
export function cycleFor(weeks: number): "MONTHLY" | "BIWEEKLY" | "BIMONTHLY" {
  void weeks;
  return "MONTHLY";
}

export function programadaDiscount(cfg: ProgramadaConfig, programadosSubtotal: number, firstOrder: boolean): number {
  if (!(programadosSubtotal > 0)) return 0;
  if (firstOrder) return round2(Math.min(programadosSubtotal * cfg.firstOrderPct, cfg.firstOrderCap));
  return round2(programadosSubtotal * cfg.recurringPct);
}

export function buildDelivery(lines: DeliveryLine[], cfg: ProgramadaConfig, firstOrder: boolean, shipping: number): Delivery {
  const subtotal = round2(lines.reduce((t, l) => t + l.unitPrice * l.qty, 0));
  const programados = round2(lines.filter((l) => l.programada).reduce((t, l) => t + l.unitPrice * l.qty, 0));
  const discount = programadaDiscount(cfg, programados, firstOrder);
  return { lines, subtotal, discount, shipping: round2(shipping), total: round2(subtotal - discount + shipping) };
}

export function todayInSaoPaulo(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

export function addWeeks(date: string, weeks: number): string {
  return addDays(date, weeks * 7);
}

/** Preço de uma unidade para exibir na página do produto (1º pedido com teto, e seguintes). */
export function previewPrices(cfg: ProgramadaConfig, unitPrice: number): { first: number; recurring: number } {
  return {
    first: round2(unitPrice - programadaDiscount(cfg, unitPrice, true)),
    recurring: round2(unitPrice - programadaDiscount(cfg, unitPrice, false)),
  };
}
```

Em `packages/core/src/retail.ts`, acrescente o import e o campo:

```ts
import type { ProgramadaConfig } from "./retail-programada";

export type RetailConfig = {
  /** Parcelamento sem juros exibido em card/PDP: até `max` parcelas, nenhuma abaixo de `minInstallment` (R$). */
  installments: { max: number; minInstallment: number };
  /** Número (só dígitos, com DDI) para "Consultar preço" / produto esgotado. */
  consultWhatsApp: string;
  /** Compra programada (assinatura). Ausente = recurso desligado. */
  programada?: ProgramadaConfig;
};
```

Em `packages/core/package.json`, dentro de `"exports"`, ao lado de `"./retail"`:

```json
"./retail-programada": "./src/retail-programada.ts",
```

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm --filter @mypet/core test -- retail-programada`
Expected: PASS (todos os testes do arquivo).

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/retail-programada.ts packages/core/src/retail-programada.test.ts packages/core/src/retail.ts packages/core/package.json
git commit -m "feat(core): regras puras da compra programada (desconto, teto, intervalos, datas)"
```

---

### Task 3: Migration do banco

**Files:**
- Create: `supabase/migrations/20261212120000_retail_programada.sql`

**Interfaces:**
- Produces (usado pelas Tasks 7 a 10):
  - tabelas `retail_subscriptions`, `retail_subscription_items` e `retail_first_order_discounts`;
  - colunas novas em `orders`: `subscription_id`, `subscription_cycle`, `discount` e `asaas_payment_id` (única).

- [ ] **Step 1: Escrever a migration**

```sql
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
  -- Entrega que a próxima cobrança paga (linhas, desconto e frete). Gravada no checkout (ciclo 1) e pela rotina diária.
  pending_delivery jsonb,
  asaas_checkout_id text unique,
  asaas_subscription_id text unique,
  -- Checkout aberto para trocar o cartão (ou retomar uma assinatura pausada).
  replacement_checkout_id text unique,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index retail_subscriptions_cobranca_idx on public.retail_subscriptions (status, next_charge_date);
create index retail_subscriptions_email_idx on public.retail_subscriptions (lower(customer_email));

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
create index orders_subscription_idx on public.orders (subscription_id) where subscription_id is not null;

alter table public.retail_subscriptions enable row level security;
alter table public.retail_subscription_items enable row level security;
alter table public.retail_first_order_discounts enable row level security;

create policy retail_subscriptions_admin_all on public.retail_subscriptions
  for all using (exists (select 1 from public.admin_users where admin_users.id = auth.uid()));
create policy retail_subscription_items_admin_all on public.retail_subscription_items
  for all using (exists (select 1 from public.admin_users where admin_users.id = auth.uid()));
create policy retail_first_order_discounts_admin_all on public.retail_first_order_discounts
  for all using (exists (select 1 from public.admin_users where admin_users.id = auth.uid()));
```

- [ ] **Step 2: Conferir a sintaxe num branch ou banco local**

Se houver Supabase local, rode `supabase db reset`.
Expected: aplica sem erro.

Sem banco local: rode a migration num **branch** do Supabase pelo MCP (`create_branch` + `apply_migration`) e confira com `list_tables`. **Não aplicar no `hub_catalogo` de produção sem o ok do Fábio**: é passo manual dele, e fica registrado em `bloqueio` na frente.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/20261212120000_retail_programada.sql
git commit -m "feat(db): tabelas da compra programada e colunas de assinatura em orders"
```

---

### Task 4: Cliente Asaas: checkout recorrente, assinatura e parser de eventos

**Files:**
- Modify: `packages/core/src/asaas.ts`
- Modify: `packages/core/src/asaas.test.ts`

**Interfaces:**
- Consumes: nada.
- Produces:

```ts
export type CreateRecurringCheckoutInput = {
  reference: string; // vai em externalReference, ex.: "prog:<uuid>"
  firstValue: number; // valor da 1ª cobrança
  cycle: "MONTHLY" | "BIWEEKLY" | "BIMONTHLY";
  nextDueDate: string; // YYYY-MM-DD da 2ª cobrança
  customer: { nome: string; cpf: string; email: string; whatsapp: string };
  successUrl: string;
  cancelUrl: string;
  expiredUrl: string;
  minutesToExpire: number;
};
export function createAsaasRecurringCheckout(cfg: AsaasConfig, input: CreateRecurringCheckoutInput, fetchFn?: typeof fetch): Promise<{ ok: true; checkoutId: string; link: string } | { ok: false; error: string }>;
export type SubscriptionPatch = { value?: number; nextDueDate?: string; status?: "ACTIVE" | "INACTIVE"; updatePendingPayments?: boolean };
export function updateAsaasSubscription(cfg: AsaasConfig, id: string, patch: SubscriptionPatch, fetchFn?: typeof fetch): Promise<{ ok: true } | { ok: false; error: string }>;
export function cancelAsaasSubscription(cfg: AsaasConfig, id: string, fetchFn?: typeof fetch): Promise<{ ok: true } | { ok: false; error: string }>;
export type AsaasEvent =
  | { kind: "checkout"; id: string; event: string; checkoutId: string }
  | { kind: "subscription"; id: string; event: string; subscriptionId: string; checkoutSession: string | null }
  | { kind: "payment"; id: string; event: string; paymentId: string; subscriptionId: string | null; checkoutSession: string | null; value: number };
export function parseAsaasEvent(body: unknown): AsaasEvent | null;
```

`createAsaasCheckout` e `parseAsaasCheckoutEvent` continuam como estão (o checkout avulso não muda).

- [ ] **Step 1: Acrescentar os testes ao fim de `asaas.test.ts`**

Atualize o import do topo:

```ts
import {
  cancelAsaasSubscription,
  createAsaasCheckout,
  createAsaasRecurringCheckout,
  isValidWebhookToken,
  parseAsaasCheckoutEvent,
  parseAsaasEvent,
  updateAsaasSubscription,
} from "./asaas";
```

Acrescente ao fim:

```ts
type FetchMock = { mock: { calls: [string, RequestInit][] } };
const ok = (body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })) as unknown as typeof fetch;

describe("createAsaasRecurringCheckout", () => {
  const rec = {
    reference: "prog:abc",
    firstValue: 125,
    cycle: "MONTHLY" as const,
    nextDueDate: "2027-01-09",
    customer: { nome: "Maria Souza", cpf: "52998224725", email: "maria@exemplo.com", whatsapp: "5511988887777" },
    successUrl: "https://www.azpetshop.com.br/programada/tok",
    cancelUrl: "https://www.azpetshop.com.br/checkout",
    expiredUrl: "https://www.azpetshop.com.br/checkout",
    minutesToExpire: 60,
  };

  it("só cartão, RECURRENT, com assinatura e sem parcelamento", async () => {
    const fetchFn = ok({ id: "chk_9", link: "https://asaas.com/c/chk_9" });
    const r = await createAsaasRecurringCheckout(cfg, rec, fetchFn);
    expect(r).toEqual({ ok: true, checkoutId: "chk_9", link: "https://asaas.com/c/chk_9" });
    const body = JSON.parse((fetchFn as unknown as FetchMock).mock.calls[0][1].body as string);
    expect(body.billingTypes).toEqual(["CREDIT_CARD"]);
    expect(body.chargeTypes).toEqual(["RECURRENT"]);
    expect(body.subscription).toEqual({ cycle: "MONTHLY", nextDueDate: "2027-01-09" });
    expect(body.installment).toBeUndefined();
    expect(body.externalReference).toBe("prog:abc");
    expect(body.items[0]).toMatchObject({ name: "Compra programada", quantity: 1, value: 125 });
  });

  it("devolve erro amigável quando o Asaas recusa", async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ errors: [{ code: "x" }] }), { status: 400 })) as unknown as typeof fetch;
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await createAsaasRecurringCheckout(cfg, rec, fetchFn)).toEqual({ ok: false, error: "Não foi possível iniciar o pagamento. Tente novamente." });
  });
});

describe("updateAsaasSubscription / cancelAsaasSubscription", () => {
  it("PUT com só os campos informados", async () => {
    const fetchFn = ok({ id: "sub_1" });
    expect(await updateAsaasSubscription(cfg, "sub_1", { value: 61.75, updatePendingPayments: true }, fetchFn)).toEqual({ ok: true });
    const [url, init] = (fetchFn as unknown as FetchMock).mock.calls[0];
    expect(url).toBe("https://api-sandbox.asaas.com/v3/subscriptions/sub_1");
    expect(init.method).toBe("PUT");
    expect(JSON.parse(init.body as string)).toEqual({ value: 61.75, updatePendingPayments: true });
  });

  it("DELETE para cancelar", async () => {
    const fetchFn = ok({ deleted: true, id: "sub_1" });
    expect(await cancelAsaasSubscription(cfg, "sub_1", fetchFn)).toEqual({ ok: true });
    const [url, init] = (fetchFn as unknown as FetchMock).mock.calls[0];
    expect(url).toBe("https://api-sandbox.asaas.com/v3/subscriptions/sub_1");
    expect(init.method).toBe("DELETE");
  });

  it("erro HTTP vira ok:false", async () => {
    const fetchFn = vi.fn(async () => new Response("{}", { status: 404 })) as unknown as typeof fetch;
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await updateAsaasSubscription(cfg, "sub_x", { nextDueDate: "2027-01-01" }, fetchFn)).ok).toBe(false);
  });
});

describe("parseAsaasEvent", () => {
  it("checkout", () => {
    expect(parseAsaasEvent({ id: "evt_1", event: "CHECKOUT_PAID", checkout: { id: "chk_1" } })).toEqual({
      kind: "checkout", id: "evt_1", event: "CHECKOUT_PAID", checkoutId: "chk_1",
    });
  });
  it("assinatura", () => {
    expect(parseAsaasEvent({ id: "evt_2", event: "SUBSCRIPTION_CREATED", subscription: { id: "sub_1", checkoutSession: "chk_1" } })).toEqual({
      kind: "subscription", id: "evt_2", event: "SUBSCRIPTION_CREATED", subscriptionId: "sub_1", checkoutSession: "chk_1",
    });
  });
  it("pagamento de assinatura", () => {
    expect(
      parseAsaasEvent({ id: "evt_3", event: "PAYMENT_CONFIRMED", payment: { id: "pay_1", subscription: "sub_1", checkoutSession: "chk_1", value: 125 } }),
    ).toEqual({ kind: "payment", id: "evt_3", event: "PAYMENT_CONFIRMED", paymentId: "pay_1", subscriptionId: "sub_1", checkoutSession: "chk_1", value: 125 });
  });
  it("pagamento sem assinatura e sem checkout", () => {
    expect(parseAsaasEvent({ id: "evt_4", event: "PAYMENT_CONFIRMED", payment: { id: "pay_2", value: "10.5" } })).toEqual({
      kind: "payment", id: "evt_4", event: "PAYMENT_CONFIRMED", paymentId: "pay_2", subscriptionId: null, checkoutSession: null, value: 10.5,
    });
  });
  it("lixo devolve null", () => {
    expect(parseAsaasEvent(null)).toBeNull();
    expect(parseAsaasEvent({ id: "x" })).toBeNull();
    expect(parseAsaasEvent({ id: "x", event: "PAYMENT_CONFIRMED", payment: {} })).toBeNull();
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm --filter @mypet/core test -- asaas`
Expected: FAIL ("createAsaasRecurringCheckout is not a function" ou erro de import).

- [ ] **Step 3: Implementar em `asaas.ts`**

Primeiro, refatore o POST de `createAsaasCheckout` para uma função interna reaproveitável:
- substitua o bloco `try { const res = await fetchFn(...) ... }` de `createAsaasCheckout` por `return postCheckout(cfg, body, fetchFn);`;
- acrescente, abaixo das constantes:

```ts
async function postCheckout(
  cfg: AsaasConfig,
  body: unknown,
  fetchFn: typeof fetch,
): Promise<{ ok: true; checkoutId: string; link: string } | { ok: false; error: string }> {
  try {
    const res = await fetchFn(`${cfg.baseUrl}/v3/checkouts`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", access_token: cfg.apiKey },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; link?: string };
    if (!res.ok || !data.id || !data.link) {
      console.error("[asaas] checkout não criado:", res.status, JSON.stringify(data).slice(0, 500));
      return { ok: false, error: ERRO_PAGAMENTO };
    }
    return { ok: true, checkoutId: data.id, link: data.link };
  } catch (err) {
    console.error("[asaas] falha:", (err as Error).message);
    return { ok: false, error: ERRO_PAGAMENTO };
  }
}
```

Depois acrescente ao fim do arquivo:

```ts
export type CreateRecurringCheckoutInput = {
  reference: string;
  firstValue: number;
  cycle: "MONTHLY" | "BIWEEKLY" | "BIMONTHLY";
  nextDueDate: string;
  customer: { nome: string; cpf: string; email: string; whatsapp: string };
  successUrl: string;
  cancelUrl: string;
  expiredUrl: string;
  minutesToExpire: number;
};

/** Checkout hospedado que cria uma assinatura no cartão: cobra `firstValue` agora e passa a cobrar no ciclo. */
export async function createAsaasRecurringCheckout(
  cfg: AsaasConfig,
  input: CreateRecurringCheckoutInput,
  fetchFn: typeof fetch = fetch,
): Promise<{ ok: true; checkoutId: string; link: string } | { ok: false; error: string }> {
  return postCheckout(
    cfg,
    {
      billingTypes: ["CREDIT_CARD"],
      chargeTypes: ["RECURRENT"],
      subscription: { cycle: input.cycle, nextDueDate: input.nextDueDate },
      minutesToExpire: input.minutesToExpire,
      externalReference: input.reference,
      callback: { successUrl: input.successUrl, cancelUrl: input.cancelUrl, expiredUrl: input.expiredUrl },
      items: [{ name: "Compra programada", quantity: 1, value: input.firstValue, imageBase64: ITEM_IMAGE }],
      customerData: {
        name: input.customer.nome,
        cpfCnpj: input.customer.cpf,
        email: input.customer.email,
        phone: input.customer.whatsapp.replace(/^55/, ""),
      },
    },
    fetchFn,
  );
}

export type SubscriptionPatch = {
  value?: number;
  nextDueDate?: string;
  status?: "ACTIVE" | "INACTIVE";
  updatePendingPayments?: boolean;
};

async function subscriptionRequest(
  cfg: AsaasConfig,
  method: "PUT" | "DELETE",
  id: string,
  body: unknown,
  fetchFn: typeof fetch,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetchFn(`${cfg.baseUrl}/v3/subscriptions/${encodeURIComponent(id)}`, {
      method,
      headers: { "Content-Type": "application/json", Accept: "application/json", access_token: cfg.apiKey },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      const data = await res.text().catch(() => "");
      console.error(`[asaas] ${method} assinatura ${id} falhou:`, res.status, data.slice(0, 500));
      return { ok: false, error: "Não foi possível atualizar a assinatura no Asaas." };
    }
    return { ok: true };
  } catch (err) {
    console.error(`[asaas] ${method} assinatura ${id} falhou:`, (err as Error).message);
    return { ok: false, error: "Não foi possível atualizar a assinatura no Asaas." };
  }
}

export function updateAsaasSubscription(
  cfg: AsaasConfig,
  id: string,
  patch: SubscriptionPatch,
  fetchFn: typeof fetch = fetch,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const body = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
  return subscriptionRequest(cfg, "PUT", id, body, fetchFn);
}

export function cancelAsaasSubscription(
  cfg: AsaasConfig,
  id: string,
  fetchFn: typeof fetch = fetch,
): Promise<{ ok: true } | { ok: false; error: string }> {
  return subscriptionRequest(cfg, "DELETE", id, undefined, fetchFn);
}

export type AsaasEvent =
  | { kind: "checkout"; id: string; event: string; checkoutId: string }
  | { kind: "subscription"; id: string; event: string; subscriptionId: string; checkoutSession: string | null }
  | { kind: "payment"; id: string; event: string; paymentId: string; subscriptionId: string | null; checkoutSession: string | null; value: number };

const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

export function parseAsaasEvent(body: unknown): AsaasEvent | null {
  if (!body || typeof body !== "object") return null;
  const b = body as { id?: unknown; event?: unknown; checkout?: { id?: unknown }; subscription?: Record<string, unknown>; payment?: Record<string, unknown> };
  const id = str(b.id);
  const event = str(b.event);
  if (!id || !event) return null;
  const checkoutId = str(b.checkout?.id);
  if (checkoutId) return { kind: "checkout", id, event, checkoutId };
  const subscriptionId = str(b.subscription?.id);
  if (subscriptionId) return { kind: "subscription", id, event, subscriptionId, checkoutSession: str(b.subscription?.checkoutSession) };
  const paymentId = str(b.payment?.id);
  if (paymentId) {
    const value = Number(b.payment?.value);
    return {
      kind: "payment",
      id,
      event,
      paymentId,
      subscriptionId: str(b.payment?.subscription),
      checkoutSession: str(b.payment?.checkoutSession),
      value: Number.isFinite(value) ? value : 0,
    };
  }
  return null;
}
```

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm --filter @mypet/core test -- asaas`
Expected: PASS, inclusive os testes antigos de `createAsaasCheckout` (a refatoração não muda comportamento).

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/asaas.ts packages/core/src/asaas.test.ts
git commit -m "feat(core): checkout recorrente, assinatura e parser de eventos do Asaas"
```

---
### Task 5: Carrinho: linha programável e intervalo único

**Files:**
- Modify: `packages/core/src/cart.ts`
- Modify: `packages/core/src/cart.test.ts`
- Modify: `packages/core/src/components/cart-provider.tsx`

**Interfaces:**
- Consumes: nada.
- Produces:
  - `CartItem.programavel?: boolean` (definido pelo servidor na página do produto);
  - `CartItem.programada?: { weeks: number }`;
  - `setProgramada(cart: Cart, id: string, weeks: number | null): Cart` e `programadaWeeks(cart: Cart): number | null`;
  - o hook `useCart()` passa a expor `setProgramada(id: string, weeks: number | null): void`.

- [ ] **Step 1: Acrescentar os testes ao fim de `cart.test.ts`**

Inclua `setProgramada` e `programadaWeeks` no import de `./cart` e acrescente:

```ts
describe("setProgramada", () => {
  const base = (over: Partial<CartItem> = {}): CartItem => ({ id: "a", name: "Areia", sku: "1", brand: null, img: "", qty: 1, programavel: true, ...over });

  it("liga a compra programada numa linha programável", () => {
    const cart = { items: [base()] };
    expect(setProgramada(cart, "a", 4).items[0].programada).toEqual({ weeks: 4 });
  });

  it("desliga com null", () => {
    const cart = { items: [base({ programada: { weeks: 4 } })] };
    expect(setProgramada(cart, "a", null).items[0].programada).toBeUndefined();
  });

  it("ignora linha não programável e linha de campanha", () => {
    const cart = { items: [base({ programavel: false }), base({ id: "b", campaignId: "c1" })] };
    const out = setProgramada(setProgramada(cart, "a", 4), "b", 4);
    expect(out.items.every((i) => i.programada === undefined)).toBe(true);
  });

  it("um intervalo só: mudar uma linha muda todas as programadas", () => {
    const cart = { items: [base({ programada: { weeks: 2 } }), base({ id: "b", programada: { weeks: 2 } }), base({ id: "c" })] };
    const out = setProgramada(cart, "b", 6);
    expect(out.items.map((i) => i.programada?.weeks)).toEqual([6, 6, undefined]);
  });

  it("programadaWeeks devolve o intervalo ou null", () => {
    expect(programadaWeeks({ items: [base()] })).toBeNull();
    expect(programadaWeeks({ items: [base({ programada: { weeks: 8 } })] })).toBe(8);
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm --filter @mypet/core test -- cart.test`
Expected: FAIL ("setProgramada is not a function" ou erro de import).

- [ ] **Step 3: Implementar em `cart.ts`**

No tipo `CartItem`, acrescente:

```ts
  /** A linha pode virar compra programada (decidido no servidor, na página do produto). */
  programavel?: boolean;
  /** Compra programada: intervalo em semanas. Ausente = compra única. */
  programada?: { weeks: number };
```

Em `addItem`, dentro do `map` do item existente, logo depois de `qty: item.qty + qty,`, acrescente:

```ts
              ...(product.programavel !== undefined ? { programavel: product.programavel } : {}),
```

Ao fim do arquivo, acrescente:

```ts
// Compra programada: só linhas sem campanha e marcadas como programáveis. Há um
// intervalo só por compra programada, então ligar ou trocar o intervalo de uma
// linha alinha todas as outras linhas programadas.
export function setProgramada(cart: Cart, id: string, weeks: number | null): Cart {
  const alvo = cart.items.find((i) => i.id === id && i.campaignId === undefined && i.programavel === true);
  if (!alvo) return cart;
  return {
    items: cart.items.map((item) => {
      if (item === alvo) {
        if (weeks === null) {
          const { programada: _p, ...rest } = item;
          return rest;
        }
        return { ...item, programada: { weeks } };
      }
      if (weeks !== null && item.programada) return { ...item, programada: { weeks } };
      return item;
    }),
  };
}

export function programadaWeeks(cart: Cart): number | null {
  return cart.items.find((i) => i.programada)?.programada?.weeks ?? null;
}
```

Em `cart-provider.tsx`:
- importe `setProgramada as setProgramadaPure` de `../cart`;
- em `CartContextValue`, acrescente `setProgramada: (id: string, weeks: number | null) => void;`;
- no provider, crie a função abaixo e inclua `setProgramada: setProgramadaFn` no `value`:

```ts
  const setProgramadaFn = useCallback((id: string, weeks: number | null) => {
    store.write(setProgramadaPure(store.read(), id, weeks));
  }, [store]);
```

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm --filter @mypet/core test -- cart`
Expected: PASS (os testes antigos de carrinho e de `cart-bar` continuam verdes).

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/cart.ts packages/core/src/cart.test.ts packages/core/src/components/cart-provider.tsx
git commit -m "feat(core): linha programável e intervalo único da compra programada no carrinho"
```

---

### Task 6: Elegibilidade e seletor na página do produto

**Files:**
- Create: `apps/azpetshop/lib/programada.ts`
- Create: `apps/azpetshop/lib/programada.test.ts`
- Create: `packages/core/src/components/programada-selector.tsx`
- Create: `packages/core/src/components/programada-selector.test.tsx`
- Modify: `packages/core/src/components/retail-buy-action.tsx`
- Modify: `packages/core/src/components/product-variant-panel.tsx`
- Modify: `packages/core/package.json` (export `./components/programada-selector`, se os componentes forem exportados um a um; confira o padrão do arquivo)
- Modify: `apps/azpetshop/lib/empresa.ts`
- Modify: `apps/azpetshop/app/produtos/[id]/page.tsx`

**Interfaces:**
- Consumes:
  - `ProgramadaConfig` e `previewPrices` e `intervalLabel` (Task 2);
  - `useCart().setProgramada` (Task 5).
- Produces:
  - `NOS_PROGRAMADA: string[]` e `ehProgramavel(p: ProdutoArvore): boolean` (app);
  - `idsProgramaveis(supabase: SupabaseClient, ids: string[]): Promise<Set<string>>` (app, servidor; usado na Task 8);
  - `<ProgramadaSelector product unitPrice cfg />` (core);
  - `ProductVariantPanel` e `RetailBuyAction` aceitam a prop opcional `programavel?: boolean`.

- [ ] **Step 1: Testes da elegibilidade (app)**

```ts
// apps/azpetshop/lib/programada.test.ts
import { describe, expect, it } from "vitest";
import { fakeSupabase } from "@mypet/core/test-utils/fake-supabase";
import { ehProgramavel, idsProgramaveis } from "./programada";

describe("ehProgramavel", () => {
  it("areia de gato é programável", () => {
    expect(ehProgramavel({ name: "AREIA SILICA 1,8KG", category: { slug: "gatos-areia-higienica" } })).toBe(true);
  });
  it("tapete higiênico é programável", () => {
    expect(ehProgramavel({ name: "TAPETE HIGIENICO 30 UN", category: { slug: "caes-higiene-tapete-higienico" } })).toBe(true);
  });
  it("brinquedo e cama não são", () => {
    expect(ehProgramavel({ name: "BOLINHA", category: { slug: "gatos-brinquedos" } })).toBe(false);
    expect(ehProgramavel({ name: "CAMA PET", category: null })).toBe(false);
  });
});

describe("idsProgramaveis", () => {
  it("filtra pelos nós elegíveis e herda a categoria do produto-pai", async () => {
    const { client } = fakeSupabase({
      products: [
        {
          data: [
            { id: "a", name: "TAPETE HIGIENICO 30 UN", parent_product_id: null, categories: { slug: "caes-higiene-tapete-higienico" } },
            { id: "b", name: "BOLINHA", parent_product_id: null, categories: { slug: "gatos-brinquedos" } },
            { id: "c", name: "TAPETE HIGIENICO 50 UN", parent_product_id: "p", categories: null },
          ],
        },
        { data: [{ id: "p", name: "TAPETE HIGIENICO", categories: { slug: "caes-higiene-tapete-higienico" } }] },
      ],
    });
    expect(await idsProgramaveis(client, ["a", "b", "c"])).toEqual(new Set(["a", "c"]));
  });

  it("lista vazia não consulta o banco", async () => {
    const { client, calls } = fakeSupabase({});
    expect(await idsProgramaveis(client, [])).toEqual(new Set());
    expect(calls).toHaveLength(0);
  });
});
```

Antes de rodar: confira em `apps/azpetshop/lib/arvore.ts` qual é o slug do hub da areia (a constante `AREIAS`). Se `gatos-areia-higienica` não estiver nela, troque o slug do 1º teste por um que esteja. O teste precisa usar um slug real.

Confira também se `@mypet/core/test-utils/fake-supabase` está nos exports de `packages/core/package.json`. Se não estiver, importe pelo caminho relativo `../../../packages/core/src/test-utils/fake-supabase`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm --filter azpetshop test -- lib/programada`
Expected: FAIL (módulo `./programada` não existe).

- [ ] **Step 3: Implementar `apps/azpetshop/lib/programada.ts`**

```ts
import type { SupabaseClient } from "@supabase/supabase-js";
import { caminho, noDoProduto, type ProdutoArvore } from "./arvore";

// Nós da árvore da loja cujos produtos podem entrar em compra programada (consumíveis de recompra).
// Quando a loja ganhar ração, petiscos ou antipulgas, acrescente o slug do nó aqui.
export const NOS_PROGRAMADA = ["tapete-higienico", "fraldas-e-calcinhas", "educador-e-limpeza", "areia-para-gato"];

export function ehProgramavel(p: ProdutoArvore): boolean {
  const no = noDoProduto(p);
  return Boolean(no && caminho(no).some((n) => NOS_PROGRAMADA.includes(n.slug)));
}

type Linha = { id: string; name: string; parent_product_id?: string | null; categories: { slug: string } | null };

/** Servidor: dos ids informados, quais podem ser programados (variação sem categoria herda a do pai). */
export async function idsProgramaveis(supabase: SupabaseClient, ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const { data, error } = await supabase.from("products").select("id, name, parent_product_id, categories(slug)").in("id", ids);
  if (error || !data) {
    console.error("[programada] elegibilidade não consultada:", error?.message);
    return new Set();
  }
  const linhas = data as unknown as Linha[];
  const paiIds = [...new Set(linhas.filter((l) => !l.categories && l.parent_product_id).map((l) => l.parent_product_id as string))];
  const pais = new Map<string, Linha>();
  if (paiIds.length > 0) {
    const { data: rows } = await supabase.from("products").select("id, name, categories(slug)").in("id", paiIds);
    for (const p of (rows as unknown as Linha[] | null) ?? []) pais.set(p.id, p);
  }
  const out = new Set<string>();
  for (const l of linhas) {
    const pai = l.parent_product_id ? pais.get(l.parent_product_id) : undefined;
    const category = l.categories ?? pai?.categories ?? null;
    if (ehProgramavel({ name: l.name, category }) || (pai && ehProgramavel({ name: pai.name, category }))) out.add(l.id);
  }
  return out;
}
```

Run: `pnpm --filter azpetshop test -- lib/programada`
Expected: PASS.

- [ ] **Step 4: Teste do seletor (core)**

```tsx
// packages/core/src/components/programada-selector.test.tsx
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ClientConfigProvider } from "../theme";
import { testClientConfig } from "../test-utils/client-config";
import { CartProvider } from "./cart-provider";
import { ProgramadaSelector } from "./programada-selector";

const cfg = { firstOrderPct: 0.35, firstOrderCap: 50, recurringPct: 0.05, intervalsWeeks: [2, 4, 6, 8], defaultWeeks: 4 };
const product = { id: "a", name: "Areia", sku: "1", brand: null, img: "/a.png", unitPrice: 100 };

function renderSelector() {
  return render(
    <ClientConfigProvider config={testClientConfig}>
      <CartProvider storageKey="teste_carrinho">
        <ProgramadaSelector product={product} unitPrice={100} cfg={cfg} />
      </CartProvider>
    </ClientConfigProvider>,
  );
}

const carrinho = () => JSON.parse(localStorage.getItem("teste_carrinho") ?? '{"items":[]}');

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("ProgramadaSelector", () => {
  it("vem com a compra programada marcada, mostra os dois preços e o intervalo padrão", () => {
    renderSelector();
    expect(screen.getByLabelText(/Compra programada/)).toBeChecked();
    expect(screen.getByText(/R\$\s*65,00/)).toBeInTheDocument();
    expect(screen.getByText(/R\$\s*95,00/)).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /Intervalo/ })).toHaveValue("4");
    expect(screen.getByText(/Sem fidelidade/)).toBeInTheDocument();
  });

  it("adiciona como programada no intervalo escolhido", () => {
    renderSelector();
    fireEvent.change(screen.getByRole("combobox", { name: /Intervalo/ }), { target: { value: "6" } });
    fireEvent.click(screen.getByRole("button", { name: /Adicionar ao carrinho/ }));
    expect(carrinho().items[0]).toMatchObject({ id: "a", qty: 1, programavel: true, programada: { weeks: 6 } });
  });

  it("compra única adiciona sem programada", () => {
    renderSelector();
    fireEvent.click(screen.getByLabelText(/Compra única/));
    fireEvent.click(screen.getByRole("button", { name: /Adicionar ao carrinho/ }));
    expect(carrinho().items[0].programada).toBeUndefined();
    expect(carrinho().items[0].programavel).toBe(true);
  });
});
```

- [ ] **Step 5: Rodar e ver falhar**

Run: `pnpm --filter @mypet/core test -- programada-selector`
Expected: FAIL (módulo não existe).

- [ ] **Step 6: Implementar o seletor**

```tsx
// packages/core/src/components/programada-selector.tsx
"use client";

import { useId, useState } from "react";
import { useClientConfig } from "../theme";
import { formatBRL } from "../catalog-utils";
import { intervalLabel, previewPrices, type ProgramadaConfig } from "../retail-programada";
import { useCart } from "./cart-provider";
import type { CartItem } from "../cart";

/** "Compra única / Compra programada" com intervalo e quantidade. A programada vem marcada. */
export function ProgramadaSelector({
  product,
  unitPrice,
  cfg,
}: {
  product: Omit<CartItem, "qty">;
  unitPrice: number;
  cfg: ProgramadaConfig;
}) {
  const { palette } = useClientConfig();
  const { addItem, setProgramada } = useCart();
  const [modo, setModo] = useState<"programada" | "unica">("programada");
  const [weeks, setWeeks] = useState(cfg.defaultWeeks);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const name = useId();
  const precos = previewPrices(cfg, unitPrice);

  const opcao = (ativo: boolean) => ({
    display: "flex",
    gap: 10,
    alignItems: "flex-start",
    padding: 12,
    borderRadius: 12,
    border: `1.5px solid ${ativo ? palette.pink : palette.gray200}`,
    background: ativo ? palette.pinkLight : palette.white,
    cursor: "pointer",
  });

  const adicionar = () => {
    addItem({ ...product, unitPrice, programavel: true }, qty);
    setProgramada(product.id, modo === "programada" ? weeks : null);
    setQty(1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  return (
    <div style={{ display: "grid", gap: 10, marginTop: 16 }}>
      <label style={opcao(modo === "programada")}>
        <input type="radio" name={name} checked={modo === "programada"} onChange={() => setModo("programada")} />
        <span style={{ flex: 1 }}>
          <b style={{ color: palette.navy }}>Compra programada</b>
          <span style={{ display: "block", fontSize: 14, color: palette.gray800, marginTop: 2 }}>
            <b>{formatBRL(precos.first)}</b> no 1º pedido · <b>{formatBRL(precos.recurring)}</b> nas seguintes
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 6, fontSize: 13, color: palette.gray600 }}>
            <span>Intervalo</span>
            <select
              aria-label="Intervalo"
              value={String(weeks)}
              onChange={(e) => {
                setWeeks(Number(e.target.value));
                setModo("programada");
              }}
              style={{ padding: "4px 8px", borderRadius: 8, border: `1px solid ${palette.gray200}` }}
            >
              {cfg.intervalsWeeks.map((w) => (
                <option key={w} value={String(w)}>{intervalLabel(w)}</option>
              ))}
            </select>
          </span>
          <span style={{ display: "block", fontSize: 12, color: palette.green, fontWeight: 800, marginTop: 6 }}>
            Cancele, pule ou adie quando quiser · Sem fidelidade
          </span>
        </span>
      </label>

      <label style={opcao(modo === "unica")}>
        <input type="radio" name={name} checked={modo === "unica"} onChange={() => setModo("unica")} />
        <span style={{ flex: 1 }}>
          <b style={{ color: palette.navy }}>Compra única</b>
          <span style={{ display: "block", fontSize: 14, color: palette.gray800, marginTop: 2 }}>{formatBRL(unitPrice)}</span>
        </span>
      </label>

      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", border: `1.5px solid ${palette.gray200}`, borderRadius: 10 }}>
          <button type="button" aria-label="Diminuir quantidade" onClick={() => setQty((q) => Math.max(1, q - 1))} style={{ width: 36, height: 44, border: "none", background: "transparent", cursor: "pointer" }}>−</button>
          <span style={{ minWidth: 28, textAlign: "center", fontWeight: 800 }}>{qty}</span>
          <button type="button" aria-label="Aumentar quantidade" onClick={() => setQty((q) => q + 1)} style={{ width: 36, height: 44, border: "none", background: "transparent", cursor: "pointer" }}>+</button>
        </div>
        <button
          type="button"
          onClick={adicionar}
          style={{ flex: 1, height: 44, border: "none", borderRadius: 10, background: palette.pink, color: "#fff", fontWeight: 800, fontSize: 15, cursor: "pointer" }}
        >
          {added ? "Adicionado ✓" : "Adicionar ao carrinho"}
        </button>
      </div>
    </div>
  );
}
```

Em `retail-buy-action.tsx`:
- acrescente a prop `programavel?: boolean`;
- importe `ProgramadaSelector` de `./programada-selector` e `checkoutOptions` de `../features`;
- leia `features` em `const { palette, features } = useClientConfig();`;
- troque o bloco `{hasPrice && !soldOut ? (<div ...><AddToCartControl .../></div>) : (...)}` por:

```tsx
      {hasPrice && !soldOut ? (
        pdp && programavel && retail.programada && checkoutOptions(features).online ? (
          <ProgramadaSelector product={product} unitPrice={salePrice} cfg={retail.programada} />
        ) : (
          <div style={{ marginTop: pdp ? 16 : 8 }}>
            <AddToCartControl product={product} compact={!pdp} label="Comprar" />
          </div>
        )
      ) : (
```

(O ramo do link "Consultar no WhatsApp" continua igual.)

Em `product-variant-panel.tsx`:
- `ProductVariantPanel({ product, programavel }: { product: PdpProduct; programavel?: boolean })`;
- repasse `programavel` por `ProductVariantPanelInner` e `PurchaseGrid` (inclusive no `fallback` do `Suspense`);
- em `<RetailBuyAction ... />`, acrescente `programavel={programavel}`.

Em `apps/azpetshop/lib/empresa.ts`:

```ts
export const RETAIL: RetailConfig = {
  installments: { max: 6, minInstallment: 30 },
  consultWhatsApp: EMPRESA.whatsapp,
  programada: { firstOrderPct: 0.35, firstOrderCap: 50, recurringPct: 0.05, intervalsWeeks: [2, 4, 6, 8], defaultWeeks: 4 },
};
```

Em `apps/azpetshop/app/produtos/[id]/page.tsx`:
- importe `ehProgramavel` de `@/lib/programada`;
- troque `<ProductVariantPanel product={product} />` por `<ProductVariantPanel product={product} programavel={ehProgramavel(product)} />`.

`product` já tem `name` e `category`, então serve como `ProdutoArvore`.

- [ ] **Step 7: Rodar os testes e o typecheck**

Run: `pnpm --filter @mypet/core test -- programada-selector retail-buy product-variant`
Expected: PASS.

Run: `pnpm --filter azpetshop exec tsc --noEmit`
Expected: sem erros.

- [ ] **Step 8: Commit**

```bash
git add apps/azpetshop/lib/programada.ts apps/azpetshop/lib/programada.test.ts apps/azpetshop/lib/empresa.ts "apps/azpetshop/app/produtos/[id]/page.tsx" packages/core/src/components/programada-selector.tsx packages/core/src/components/programada-selector.test.tsx packages/core/src/components/retail-buy-action.tsx packages/core/src/components/product-variant-panel.tsx packages/core/package.json
git commit -m "feat(azpetshop): seletor de compra programada na página dos consumíveis"
```

---

### Task 7: Carrinho com compra programada por linha

**Files:**
- Modify: `apps/azpetshop/app/cotacao/cotacao-content.tsx`
- Modify: `apps/azpetshop/app/cotacao/page.tsx`
- Modify: `apps/azpetshop/app/cotacao/cotacao-content.test.tsx`

**Interfaces:**
- Consumes:
  - `useCart().setProgramada` e `CartItem.programavel/programada` (Task 5);
  - `intervalLabel` e `ProgramadaConfig` (Task 2).
- Produces: `CotacaoContent` recebe a prop `programada: ProgramadaConfig | null`.

- [ ] **Step 1: Testes**

Acrescente a `cotacao-content.test.tsx`, seguindo o padrão de render já usado no arquivo (provider de carrinho com o carrinho pré-carregado no `localStorage`):

```tsx
describe("compra programada no carrinho", () => {
  const cfg = { firstOrderPct: 0.35, firstOrderCap: 50, recurringPct: 0.05, intervalsWeeks: [2, 4, 6, 8], defaultWeeks: 4 };
  const item = { id: "11111111-1111-4111-8111-111111111111", name: "Areia", sku: "1", brand: null, img: "/a.png", qty: 1, unitPrice: 100, programavel: true };

  it("linha programável mostra o seletor e troca para programada", () => {
    renderCotacao({ items: [item] }, { online: true, whatsapp: true }, cfg);
    const select = screen.getByRole("combobox", { name: /Entrega de Areia/ });
    expect(select).toHaveValue("unica");
    fireEvent.change(select, { target: { value: "4" } });
    expect(screen.getByText(/35% de desconto no 1º pedido/)).toBeInTheDocument();
    expect(screen.getByText(/Pagamento no cartão de crédito/)).toBeInTheDocument();
  });

  it("com item programado, esconde o pedido pelo WhatsApp e explica", () => {
    renderCotacao({ items: [{ ...item, programada: { weeks: 4 } }] }, { online: true, whatsapp: true }, cfg);
    expect(screen.queryByRole("button", { name: /Enviar pedido pelo WhatsApp/ })).toBeNull();
    expect(screen.getByText(/Para finalizar pelo WhatsApp, troque os itens para compra única/)).toBeInTheDocument();
  });

  it("sem checkout online, não mostra seletor", () => {
    renderCotacao({ items: [item] }, { online: false, whatsapp: true }, cfg);
    expect(screen.queryByRole("combobox", { name: /Entrega de Areia/ })).toBeNull();
  });
});
```

Se o arquivo ainda não tiver o helper `renderCotacao(cart, checkout, programada)`, crie-o no topo do arquivo. Ele:
1. grava `localStorage.setItem("<a storageKey usada pelo app>", JSON.stringify(cart))`; confira a `storageKey` do `CartProvider` em `apps/azpetshop/app/layout.tsx`;
2. renderiza `<CartProvider storageKey=...><CotacaoContent palette={clientConfig.palette} checkout={checkout} programada={programada} /></CartProvider>`.

Mantenha os `vi.mock("./actions", ...)` já existentes.

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm --filter azpetshop test -- cotacao-content`
Expected: os 3 testes novos FALHAM.

- [ ] **Step 3: Implementar**

Em `cotacao/page.tsx`, importe `RETAIL` de `@/lib/empresa` e passe:

```tsx
<CotacaoContent
  palette={clientConfig.palette}
  checkout={checkoutOptions(clientConfig.features)}
  programada={checkoutOptions(clientConfig.features).online ? RETAIL.programada ?? null : null}
/>
```

Em `cotacao-content.tsx`:
- assinatura: `export function CotacaoContent({ palette: PALETTE, checkout, programada }: { palette: Palette; checkout: { online: boolean; whatsapp: boolean }; programada: ProgramadaConfig | null })`;
- imports: `import { intervalLabel, type ProgramadaConfig } from "@mypet/core/retail-programada";` e `programadaWeeks` de `@mypet/core/cart`;
- em `useCart()`, pegue também `setProgramada`;
- depois de `if (cart.items.length === 0) ...`, calcule:

```tsx
  const weeks = programada ? programadaWeeks(cart) : null;
  const temProgramada = weeks !== null;
```

Dentro do `map` de linhas, logo abaixo do `<p>` do SKU, acrescente:

```tsx
              {programada && item.programavel && !item.campaignId && (
                <select
                  aria-label={`Entrega de ${item.name}`}
                  value={item.programada ? String(item.programada.weeks) : "unica"}
                  onChange={(e) => setProgramada(item.id, e.target.value === "unica" ? null : Number(e.target.value))}
                  style={{ marginTop: 6, padding: "4px 8px", borderRadius: 8, border: `1px solid ${PALETTE.gray200}`, fontSize: 12 }}
                >
                  <option value="unica">Compra única</option>
                  {programada.intervalsWeeks.map((w) => (
                    <option key={w} value={String(w)}>{`Programada: ${intervalLabel(w)}`}</option>
                  ))}
                </select>
              )}
```

Logo depois do `</div>` que fecha a lista de itens (antes do bloco `checkout.online`), acrescente:

```tsx
      {temProgramada && programada && (
        <div style={{ background: PALETTE.pinkLight, border: `1px solid ${PALETTE.pink}`, borderRadius: 16, padding: 16, marginBottom: 24, fontSize: 14, color: PALETTE.navy }}>
          <b>Compra programada {intervalLabel(weeks)}</b>
          <p style={{ marginTop: 4 }}>
            {Math.round(programada.firstOrderPct * 100)}% de desconto no 1º pedido (até R$ {programada.firstOrderCap}) e{" "}
            {Math.round(programada.recurringPct * 100)}% nas entregas seguintes, nos itens programados. Itens de compra única vão só nesta entrega.
          </p>
          <p style={{ marginTop: 4 }}>Pagamento no cartão de crédito. Cancele, pule ou adie quando quiser.</p>
        </div>
      )}
```

No bloco `checkout.online`, troque o parágrafo de apoio por:

```tsx
          <p style={{ fontSize: 13, color: PALETTE.gray600, textAlign: "center" }}>
            {temProgramada ? "Cartão de crédito, com frete calculado pelo CEP." : "Pix ou cartão, com frete calculado pelo CEP."}
          </p>
```

Troque a condição `{checkout.whatsapp && (` por:

```tsx
      {checkout.whatsapp && temProgramada && (
        <p style={{ fontSize: 13, color: PALETTE.gray600, textAlign: "center" }}>
          A compra programada é só no pagamento online. Para finalizar pelo WhatsApp, troque os itens para compra única.
        </p>
      )}
      {checkout.whatsapp && !temProgramada && (
```

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm --filter azpetshop test -- cotacao-content`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/azpetshop/app/cotacao/cotacao-content.tsx apps/azpetshop/app/cotacao/page.tsx apps/azpetshop/app/cotacao/cotacao-content.test.tsx
git commit -m "feat(azpetshop): compra programada por linha no carrinho"
```

---

### Task 8: Checkout da compra programada (servidor e tela)

**Files:**
- Create: `packages/core/src/retail-programada-server.ts`
- Create: `packages/core/src/retail-programada-server.test.ts`
- Modify: `packages/core/src/retail-checkout-server.ts` (exportar `priceAndQuote`)
- Modify: `packages/core/package.json` (export `./retail-programada-server`)
- Modify: `apps/azpetshop/app/checkout/actions.ts`
- Modify: `apps/azpetshop/app/checkout/checkout-form.tsx`

**Interfaces:**
- Consumes:
  - `buildDelivery`, `addWeeks`, `cycleFor`, `isValidInterval`, `todayInSaoPaulo` e `ProgramadaConfig` (Task 2);
  - `createAsaasRecurringCheckout` (Task 4);
  - `idsProgramaveis` (Task 6);
  - `priceAndQuote`, `CheckoutDeps` e `PricedLine` (de `retail-checkout-server`);
  - `parseCheckoutInput` e `CheckoutInput` (de `retail-checkout`).
- Produces:

```ts
export type ProgramadaDeps = CheckoutDeps & {
  programada: ProgramadaConfig;
  isProgramavel: (ids: string[]) => Promise<Set<string>>;
  today?: string;
};
export type ProgramadaInput = CheckoutInput & { programadaIds: string[]; intervalWeeks: number };
export function parseProgramadaInput(body: unknown, cfg: ProgramadaConfig): ParseResult<ProgramadaInput>;
export function firstOrderAvailable(supabase: SupabaseClient, cpf: string): Promise<boolean | null>; // null = erro
export function quoteProgramada(deps: ProgramadaDeps, input: { items: CheckoutLine[]; cep: string; programadaIds: string[]; cpf?: string }): Promise<{ ok: true; subtotal: number; discount: number; firstOrder: boolean; options: ShippingOption[] } | { ok: false; error: string }>;
export function startProgramadaCheckout(deps: ProgramadaDeps, input: ProgramadaInput): Promise<{ ok: true; subscriptionId: string; paymentUrl: string } | { ok: false; error: string }>;
export function priceAvailable(supabase: SupabaseClient, channel: string, lines: CheckoutLine[], usePromoPrice?: boolean): Promise<{ ok: true; lines: PricedLine[]; missing: string[] } | { ok: false; error: string }>;
```

- [ ] **Step 1: Testes**

```ts
// packages/core/src/retail-programada-server.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase } from "./test-utils/fake-supabase";
import { parseProgramadaInput, priceAvailable, quoteProgramada, startProgramadaCheckout, type ProgramadaDeps } from "./retail-programada-server";

const ID_A = "11111111-1111-4111-8111-111111111111";
const ID_B = "22222222-2222-4222-8222-222222222222";
const cfg = { firstOrderPct: 0.35, firstOrderCap: 50, recurringPct: 0.05, intervalsWeeks: [2, 4, 6, 8], defaultWeeks: 4 };
const row = (id: string, name: string, price: number, stock: number | null = 10) => ({
  id, name, stock_qty: stock, product_channel_prices: [{ channel: "azpetshop", sale_price: price, sale_updated_at: "2026-12-01" }],
});

function fetchMock() {
  return vi.fn(async (url: string) => {
    if (url.includes("melhorenvio") || url.includes("me.test")) {
      return new Response(JSON.stringify([{ id: 1, name: "PAC", custom_price: "20.00", custom_delivery_time: 7, company: { name: "Correios" } }]), { status: 200 });
    }
    return new Response(JSON.stringify({ id: "chk_1", link: "https://asaas.com/c/chk_1" }), { status: 200 });
  }) as unknown as typeof fetch;
}

function deps(supabase: ProgramadaDeps["supabase"], fetchFn: typeof fetch, programaveis = [ID_A]): ProgramadaDeps {
  return {
    supabase,
    channel: "azpetshop",
    melhorEnvio: { baseUrl: "https://me.test", token: "t", userAgent: "ua", fromCep: "01001000" },
    asaas: { baseUrl: "https://asaas.test", apiKey: "k", webhookToken: "w" },
    installments: { max: 6, minInstallment: 30 },
    siteUrl: "https://www.azpetshop.com.br",
    fetchFn,
    newToken: () => "tok123",
    programada: cfg,
    isProgramavel: async (ids) => new Set(ids.filter((id) => programaveis.includes(id))),
    today: "2026-12-12",
  };
}

const base = {
  items: [{ id: ID_A, qty: 2 }, { id: ID_B, qty: 1 }],
  customer: { nome: "Maria Souza", cpf: "52998224725", email: "maria@exemplo.com", whatsapp: "5511988887777" },
  address: { cep: "20040002", logradouro: "Rua A", numero: "10", complemento: "", bairro: "Centro", cidade: "Rio de Janeiro", uf: "RJ" },
  shippingServiceId: 1,
};

beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => vi.restoreAllMocks());

describe("parseProgramadaInput", () => {
  it("aceita ids programados contidos nos itens e intervalo válido", () => {
    const r = parseProgramadaInput({ ...base, programadaIds: [ID_A], intervalWeeks: 4 }, cfg);
    expect(r.ok && r.value.programadaIds).toEqual([ID_A]);
  });
  it("recusa intervalo inválido, lista vazia ou id fora do carrinho", () => {
    expect(parseProgramadaInput({ ...base, programadaIds: [ID_A], intervalWeeks: 3 }, cfg).ok).toBe(false);
    expect(parseProgramadaInput({ ...base, programadaIds: [], intervalWeeks: 4 }, cfg).ok).toBe(false);
    expect(parseProgramadaInput({ ...base, programadaIds: ["33333333-3333-4333-8333-333333333333"], intervalWeeks: 4 }, cfg).ok).toBe(false);
  });
});

describe("quoteProgramada", () => {
  it("1º pedido: 35% só nos programados, com teto", async () => {
    const { client } = fakeSupabase({
      products: [{ data: [row(ID_A, "Areia", 50), row(ID_B, "Bolinha", 40)] }],
      retail_first_order_discounts: [{ data: null }],
    });
    const r = await quoteProgramada(deps(client, fetchMock()), { items: base.items, cep: "20040002", programadaIds: [ID_A], cpf: "52998224725" });
    expect(r).toMatchObject({ ok: true, subtotal: 140, discount: 35, firstOrder: true });
  });
  it("CPF que já usou: 5%", async () => {
    const { client } = fakeSupabase({
      products: [{ data: [row(ID_A, "Areia", 50), row(ID_B, "Bolinha", 40)] }],
      retail_first_order_discounts: [{ data: { cpf: "52998224725" } }],
    });
    const r = await quoteProgramada(deps(client, fetchMock()), { items: base.items, cep: "20040002", programadaIds: [ID_A], cpf: "52998224725" });
    expect(r).toMatchObject({ ok: true, discount: 5, firstOrder: false });
  });
  it("recusa item programado que não é elegível", async () => {
    const { client } = fakeSupabase({});
    const r = await quoteProgramada(deps(client, fetchMock(), []), { items: base.items, cep: "20040002", programadaIds: [ID_A] });
    expect(r.ok).toBe(false);
  });
});

describe("startProgramadaCheckout", () => {
  it("grava a assinatura com a 1ª entrega, os itens programados e abre o checkout recorrente", async () => {
    const { client, calls } = fakeSupabase({
      products: [{ data: [row(ID_A, "Areia", 50), row(ID_B, "Bolinha", 40)] }],
      retail_first_order_discounts: [{ data: null }],
      retail_subscriptions: [{ data: { id: "sub-uuid" } }, { data: null }],
      retail_subscription_items: [{ data: null }],
    });
    const fetchFn = fetchMock();
    const r = await startProgramadaCheckout(deps(client, fetchFn), { ...base, programadaIds: [ID_A], intervalWeeks: 4 });
    expect(r).toEqual({ ok: true, subscriptionId: "sub-uuid", paymentUrl: "https://asaas.com/c/chk_1" });

    const insert = calls.find((c) => c.table === "retail_subscriptions" && c.method === "insert")!.args[0] as Record<string, unknown>;
    expect(insert).toMatchObject({ channel: "azpetshop", status: "aguardando_pagamento", interval_weeks: 4, next_charge_date: "2027-01-09", access_token: "tok123", service_id: 1 });
    expect(insert.pending_delivery).toMatchObject({ subtotal: 140, discount: 35, shipping: 20, total: 125 });

    const items = calls.find((c) => c.table === "retail_subscription_items" && c.method === "insert")!.args[0];
    expect(items).toEqual([{ subscription_id: "sub-uuid", product_id: ID_A, qty: 2 }]);

    const asaasCall = (fetchFn as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.find(([u]) => u.includes("/v3/checkouts"))!;
    const body = JSON.parse(asaasCall[1].body as string);
    expect(body).toMatchObject({ chargeTypes: ["RECURRENT"], externalReference: "prog:sub-uuid", subscription: { cycle: "MONTHLY", nextDueDate: "2027-01-09" } });
    expect(body.items[0].value).toBe(125);
  });

  it("apaga a assinatura se o Asaas falhar", async () => {
    const { client, calls } = fakeSupabase({
      products: [{ data: [row(ID_A, "Areia", 50), row(ID_B, "Bolinha", 40)] }],
      retail_first_order_discounts: [{ data: null }],
      retail_subscriptions: [{ data: { id: "sub-uuid" } }, { data: null }],
      retail_subscription_items: [{ data: null }],
    });
    const fetchFn = vi.fn(async (url: string) =>
      url.includes("me.test")
        ? new Response(JSON.stringify([{ id: 1, name: "PAC", custom_price: "20.00", custom_delivery_time: 7, company: { name: "Correios" } }]), { status: 200 })
        : new Response("{}", { status: 500 }),
    ) as unknown as typeof fetch;
    const r = await startProgramadaCheckout(deps(client, fetchFn), { ...base, programadaIds: [ID_A], intervalWeeks: 4 });
    expect(r.ok).toBe(false);
    expect(calls.some((c) => c.table === "retail_subscriptions" && c.method === "delete")).toBe(true);
  });
});

describe("priceAvailable", () => {
  it("separa o que tem preço e estoque do que ficou indisponível", async () => {
    const { client } = fakeSupabase({ products: [{ data: [row(ID_A, "Areia", 50, 10), row(ID_B, "Bolinha", 40, 0)] }] });
    const r = await priceAvailable(client, "azpetshop", [{ id: ID_A, qty: 1 }, { id: ID_B, qty: 1 }]);
    expect(r).toEqual({ ok: true, lines: [{ id: ID_A, name: "Areia", qty: 1, unitPrice: 50 }], missing: ["Bolinha"] });
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm --filter @mypet/core test -- retail-programada-server`
Expected: FAIL (módulo não existe).

- [ ] **Step 3: Implementar**

Em `retail-checkout-server.ts`, troque `async function priceAndQuote(` por `export async function priceAndQuote(`.

```ts
// packages/core/src/retail-programada-server.ts
import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAsaasRecurringCheckout } from "./asaas";
import { channelLinkEmbeds, salePriceFromChannelPrices, type RawChannelPrice } from "./catalog-utils";
import { effectivePrice } from "./channel-price";
import type { ShippingOption } from "./melhor-envio";
import { hasSellablePrice, inStockFromQty } from "./retail";
import { parseCheckoutInput, type CheckoutInput, type CheckoutLine, type ParseResult } from "./retail-checkout";
import { priceAndQuote, type CheckoutDeps, type PricedLine } from "./retail-checkout-server";
import { addWeeks, buildDelivery, cycleFor, isValidInterval, todayInSaoPaulo, type ProgramadaConfig } from "./retail-programada";

export type ProgramadaDeps = CheckoutDeps & {
  programada: ProgramadaConfig;
  isProgramavel: (ids: string[]) => Promise<Set<string>>;
  /** YYYY-MM-DD; padrão = hoje em São Paulo. */
  today?: string;
};
export type ProgramadaInput = CheckoutInput & { programadaIds: string[]; intervalWeeks: number };

const ERRO = "Não foi possível registrar sua compra programada. Tente novamente em instantes.";
const NAO_ELEGIVEL = "Algum item não pode ser programado. Troque para compra única.";
const MINUTOS_PARA_PAGAR = 60;

export function parseProgramadaInput(body: unknown, cfg: ProgramadaConfig): ParseResult<ProgramadaInput> {
  const base = parseCheckoutInput(body);
  if (!base.ok) return base;
  const b = body as { programadaIds?: unknown; intervalWeeks?: unknown };
  if (!isValidInterval(cfg, b.intervalWeeks)) return { ok: false, error: "Escolha o intervalo da compra programada." };
  const ids = Array.isArray(b.programadaIds) ? b.programadaIds.filter((x): x is string => typeof x === "string") : [];
  const noCarrinho = new Set(base.value.items.map((i) => i.id));
  if (ids.length === 0 || ids.some((id) => !noCarrinho.has(id))) return { ok: false, error: "Revise os itens programados do carrinho." };
  return { ok: true, value: { ...base.value, programadaIds: [...new Set(ids)], intervalWeeks: b.intervalWeeks } };
}

/** true = o CPF ainda pode ganhar o desconto do 1º pedido; null = erro de consulta. */
export async function firstOrderAvailable(supabase: SupabaseClient, cpf: string): Promise<boolean | null> {
  const { data, error } = await supabase.from("retail_first_order_discounts").select("cpf").eq("cpf", cpf).maybeSingle();
  if (error) {
    console.error("[programada] trava do 1º pedido não consultada:", error.message);
    return null;
  }
  return !data;
}

async function checarElegiveis(deps: ProgramadaDeps, ids: string[]): Promise<boolean> {
  const ok = await deps.isProgramavel(ids);
  return ids.every((id) => ok.has(id));
}

export async function quoteProgramada(
  deps: ProgramadaDeps,
  input: { items: CheckoutLine[]; cep: string; programadaIds: string[]; cpf?: string },
): Promise<{ ok: true; subtotal: number; discount: number; firstOrder: boolean; options: ShippingOption[] } | { ok: false; error: string }> {
  if (!(await checarElegiveis(deps, input.programadaIds))) return { ok: false, error: NAO_ELEGIVEL };
  const cart = await priceAndQuote(deps, { items: input.items, cep: input.cep });
  if (!cart.ok) return cart;
  // Sem CPF ainda, mostra o desconto de 1º pedido; o valor final é conferido no pagamento.
  const firstOrder = input.cpf ? (await firstOrderAvailable(deps.supabase, input.cpf)) !== false : true;
  const programados = new Set(input.programadaIds);
  const d = buildDelivery(cart.lines.map((l) => ({ ...l, programada: programados.has(l.id) })), deps.programada, firstOrder, 0);
  return { ok: true, subtotal: d.subtotal, discount: d.discount, firstOrder, options: cart.options };
}

export async function startProgramadaCheckout(
  deps: ProgramadaDeps,
  input: ProgramadaInput,
): Promise<{ ok: true; subscriptionId: string; paymentUrl: string } | { ok: false; error: string }> {
  if (!(await checarElegiveis(deps, input.programadaIds))) return { ok: false, error: NAO_ELEGIVEL };
  const cart = await priceAndQuote(deps, { items: input.items, cep: input.address.cep });
  if (!cart.ok) return cart;
  const shipping = cart.options.find((o) => o.serviceId === input.shippingServiceId);
  if (!shipping) return { ok: false, error: "A opção de frete escolhida não está mais disponível. Escolha de novo." };

  const first = await firstOrderAvailable(deps.supabase, input.customer.cpf);
  if (first === null) return { ok: false, error: ERRO };
  const programados = new Set(input.programadaIds);
  const delivery = buildDelivery(cart.lines.map((l) => ({ ...l, programada: programados.has(l.id) })), deps.programada, first, shipping.price);

  const today = deps.today ?? todayInSaoPaulo();
  const nextChargeDate = addWeeks(today, input.intervalWeeks);
  const token = (deps.newToken ?? (() => randomBytes(24).toString("hex")))();
  const { supabase } = deps;

  const { data: sub, error: subError } = await supabase
    .from("retail_subscriptions")
    .insert({
      channel: deps.channel,
      access_token: token,
      status: "aguardando_pagamento",
      customer_name: input.customer.nome,
      customer_cpf: input.customer.cpf,
      customer_email: input.customer.email,
      customer_whatsapp: input.customer.whatsapp,
      ...input.address,
      service_id: shipping.serviceId,
      service_name: `${shipping.company} ${shipping.name}`.trim(),
      interval_weeks: input.intervalWeeks,
      next_charge_date: nextChargeDate,
      pending_delivery: delivery,
    })
    .select("id")
    .single();
  if (subError || !sub) {
    console.error("[programada] assinatura não gravada:", subError?.message);
    return { ok: false, error: ERRO };
  }
  const subscriptionId = (sub as { id: string }).id;
  const rollback = async () => {
    const { error } = await supabase.from("retail_subscriptions").delete().eq("id", subscriptionId);
    if (error) console.error("[programada] rollback falhou:", error.message);
  };

  const { error: itemsError } = await supabase.from("retail_subscription_items").insert(
    cart.lines.filter((l) => programados.has(l.id)).map((l) => ({ subscription_id: subscriptionId, product_id: l.id, qty: l.qty })),
  );
  if (itemsError) {
    console.error("[programada] itens não gravados:", itemsError.message);
    await rollback();
    return { ok: false, error: ERRO };
  }

  const checkout = await createAsaasRecurringCheckout(
    deps.asaas,
    {
      reference: `prog:${subscriptionId}`,
      firstValue: delivery.total,
      cycle: cycleFor(input.intervalWeeks),
      nextDueDate: nextChargeDate,
      customer: input.customer,
      successUrl: `${deps.siteUrl}/programada/${token}?novo=1`,
      cancelUrl: `${deps.siteUrl}/checkout`,
      expiredUrl: `${deps.siteUrl}/checkout`,
      minutesToExpire: MINUTOS_PARA_PAGAR,
    },
    deps.fetchFn,
  );
  if (!checkout.ok) {
    await rollback();
    return checkout;
  }

  const { error: linkError } = await supabase
    .from("retail_subscriptions")
    .update({ asaas_checkout_id: checkout.checkoutId, updated_at: new Date().toISOString() })
    .eq("id", subscriptionId);
  if (linkError) {
    // Sem o vínculo o webhook não acha a assinatura: não manda o cliente pagar.
    console.error("[programada] checkout não vinculado:", linkError.message);
    await rollback();
    return { ok: false, error: ERRO };
  }
  return { ok: true, subscriptionId, paymentUrl: checkout.link };
}

type RawRow = { id: string; name: string; stock_qty: number | null; product_channel_prices: (RawChannelPrice & { promo_price?: number | string | null })[] | null };

/** Como `priceCart`, mas não falha por item indisponível: devolve os que dá para vender e os nomes dos que saíram. */
export async function priceAvailable(
  supabase: SupabaseClient,
  channel: string,
  lines: CheckoutLine[],
  usePromoPrice = false,
): Promise<{ ok: true; lines: PricedLine[]; missing: string[] } | { ok: false; error: string }> {
  if (lines.length === 0) return { ok: true, lines: [], missing: [] };
  const links = channelLinkEmbeds(channel);
  const priceColumns = usePromoPrice ? "channel, sale_price, sale_updated_at, promo_price" : "channel, sale_price, sale_updated_at";
  let query = supabase
    .from("products")
    .select(`id, name, stock_qty, product_channel_prices(${priceColumns}), ${links.embed}`)
    .in("id", lines.map((l) => l.id))
    .eq("status", "active")
    .eq("product_channel_prices.channel", channel);
  for (const [column, value] of links.filters) query = query.eq(column, value);
  const { data, error } = await query;
  if (error || !data) {
    console.error("[programada] preços não consultados:", error?.message);
    return { ok: false, error: ERRO };
  }
  const byId = new Map((data as unknown as RawRow[]).map((r) => [r.id, r]));
  const out: PricedLine[] = [];
  const missing: string[] = [];
  for (const line of lines) {
    const r = byId.get(line.id);
    const price = !r ? null : usePromoPrice ? (effectivePrice(r.product_channel_prices?.[0] ?? null)?.price ?? null) : salePriceFromChannelPrices(r.product_channel_prices);
    const temEstoque = r ? inStockFromQty(r.stock_qty) !== false && (r.stock_qty === null || r.stock_qty >= line.qty) : false;
    if (!r || !hasSellablePrice(price) || !temEstoque) {
      missing.push(r?.name ?? line.id);
      continue;
    }
    out.push({ id: line.id, name: r.name, qty: line.qty, unitPrice: price });
  }
  return { ok: true, lines: out, missing };
}
```

Em `packages/core/package.json`, dentro de `exports`, acrescente:

```json
"./retail-programada-server": "./src/retail-programada-server.ts",
```

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm --filter @mypet/core test -- retail-programada-server retail-checkout-server`
Expected: PASS.

Se o teste de `priceAvailable` reclamar do filtro de estoque com `stock_qty: null`: pela regra `inStockFromQty(null) === false` (sem estoque), o comportamento é o mesmo de `priceCart`. O teste usa 10 e 0, então deve passar.

- [ ] **Step 5: Ações do checkout (app)**

Em `apps/azpetshop/app/checkout/actions.ts`, acrescente os imports:

```ts
import { parseProgramadaInput, quoteProgramada, startProgramadaCheckout, type ProgramadaDeps } from "@mypet/core/retail-programada-server";
import { isValidCpf, onlyDigits } from "@mypet/core/br-validation";
import { idsProgramaveis } from "@/lib/programada";
```

Acrescente as funções:

```ts
function programadaDeps(): ProgramadaDeps | null {
  const d = deps();
  if (!d || !RETAIL.programada) return null;
  return { ...d, programada: RETAIL.programada, isProgramavel: (ids) => idsProgramaveis(d.supabase, ids) };
}

export async function cotarProgramada(input: {
  items: unknown;
  cep: unknown;
  programadaIds: unknown;
  cpf?: unknown;
}): Promise<{ ok: true; subtotal: number; discount: number; firstOrder: boolean; options: ShippingOption[] } | { ok: false; error: string }> {
  if (!checkoutOptions(clientConfig.features).online) return { ok: false, error: INDISPONIVEL };
  const items = parseCheckoutLines(input.items);
  if (!items.ok) return items;
  const cep = parseCep(input.cep);
  if (!cep.ok) return cep;
  const ids = Array.isArray(input.programadaIds) ? input.programadaIds.filter((x): x is string => typeof x === "string") : [];
  if (ids.length === 0) return { ok: false, error: "Nenhum item programado." };
  const cpf = typeof input.cpf === "string" ? onlyDigits(input.cpf) : "";
  const d = programadaDeps();
  if (!d) return { ok: false, error: INDISPONIVEL };
  return quoteProgramada(d, { items: items.value, cep: cep.value, programadaIds: ids, cpf: isValidCpf(cpf) ? cpf : undefined });
}

export async function iniciarProgramada(input: unknown): Promise<{ ok: true; paymentUrl: string } | { ok: false; error: string }> {
  if (!checkoutOptions(clientConfig.features).online || !RETAIL.programada) return { ok: false, error: INDISPONIVEL };
  const parsed = parseProgramadaInput(input, RETAIL.programada);
  if (!parsed.ok) return parsed;
  const d = programadaDeps();
  if (!d) return { ok: false, error: INDISPONIVEL };
  const r = await startProgramadaCheckout(d, parsed.value);
  return r.ok ? { ok: true, paymentUrl: r.paymentUrl } : r;
}
```

- [ ] **Step 6: Tela do checkout**

Em `checkout-form.tsx`:
- importe `cotarProgramada` e `iniciarProgramada` de `./actions`, `programadaWeeks` de `@mypet/core/cart`, `intervalLabel` de `@mypet/core/retail-programada` e `RETAIL` de `@/lib/empresa`;
- logo depois de `const items = ...`:

```tsx
  const weeks = RETAIL.programada ? programadaWeeks(cart) : null;
  const programadaIds = cart.items.filter((i) => i.programada).map((i) => i.id);
  const programada = weeks !== null && programadaIds.length > 0;
  const [discount, setDiscount] = useState(0);
```

- o total passa a ser `Math.round((subtotal - discount + shipping.price) * 100) / 100`;
- em `calcularFrete`, troque `const r = await cotarFrete({ items, cep });` por:

```tsx
      const r = programada
        ? await cotarProgramada({ items, cep, programadaIds, cpf: customer.cpf })
        : await cotarFrete({ items, cep });
```

  e, depois de `setSubtotal(r.subtotal);`, acrescente `setDiscount("discount" in r ? r.discount : 0);`;
- em `pagar`, troque a chamada por:

```tsx
      const r = programada
        ? await iniciarProgramada({ items, customer, address, shippingServiceId: serviceId, programadaIds, intervalWeeks: weeks })
        : await iniciarPagamento({ items, customer, address, shippingServiceId: serviceId });
```

- no resumo de valores, entre "Produtos" e "Frete":

```tsx
          {discount > 0 && (
            <div style={{ display: "flex", justifyContent: "space-between", color: P.green, fontWeight: 700 }}>
              <span>Desconto compra programada</span><span>− {formatBRL(discount)}</span>
            </div>
          )}
```

- acima do `<form>` (dentro do retorno, antes do 1º `fieldset`):

```tsx
      {programada && (
        <div style={{ background: P.pinkLight, border: `1px solid ${P.pink}`, borderRadius: 12, padding: 14, fontSize: 14, color: P.navy }}>
          <b>Compra programada {intervalLabel(weeks!)}</b>
          <p style={{ marginTop: 4 }}>
            Hoje você paga esta entrega. As próximas são cobradas sozinhas no mesmo cartão, com 5% de desconto, e avisamos por e-mail 3 dias antes. O desconto de 1º pedido vale uma vez por CPF.
          </p>
        </div>
      )}
```

- texto final abaixo do botão:

```tsx
      <p style={{ fontSize: 12, color: P.gray600 }}>
        {programada
          ? "Você será levado à página segura do Asaas para pagar com cartão de crédito."
          : "Você será levado à página segura do Asaas para pagar com Pix ou cartão."}
      </p>
```

- [ ] **Step 7: Testes e typecheck do app**

Run: `pnpm --filter azpetshop test -- checkout`
Expected:
- `actions.test.ts` PASS;
- `checkout-form.test.tsx` continua com as mesmas 7 falhas antigas (ViaCEP), sem falhas novas.

Run: `pnpm --filter azpetshop exec tsc --noEmit`
Expected: sem erros.

- [ ] **Step 8: Commit**

```bash
git add packages/core/src/retail-programada-server.ts packages/core/src/retail-programada-server.test.ts packages/core/src/retail-checkout-server.ts packages/core/package.json apps/azpetshop/app/checkout/actions.ts apps/azpetshop/app/checkout/checkout-form.tsx
git commit -m "feat(azpetshop): checkout da compra programada com checkout recorrente do Asaas"
```

---
### Task 9: Webhook: cobrança paga vira pedido da entrega; falhas pausam

**Files:**
- Create: `packages/core/src/retail-programada-db.ts` (linha da assinatura, consulta e estimativa da próxima cobrança)
- Create: `packages/core/src/retail-programada-webhook.ts`
- Create: `packages/core/src/retail-programada-webhook.test.ts`
- Modify: `packages/core/package.json` (exports `./retail-programada-db` e `./retail-programada-webhook`)
- Create: `apps/azpetshop/lib/programada-emails.ts`
- Create: `apps/azpetshop/lib/programada-emails.test.ts`
- Modify: `apps/azpetshop/app/api/webhooks/asaas/route.ts`

**Interfaces:**
- Consumes:
  - `parseAsaasEvent`, `isValidWebhookToken`, `updateAsaasSubscription` e `cancelAsaasSubscription` (Task 4);
  - `addWeeks`, `buildDelivery`, `todayInSaoPaulo`, `Delivery` e `ProgramadaConfig` (Task 2);
  - `priceAvailable` (Task 8);
  - `WebhookResult` (de `retail-webhook-server`);
  - `Mailer` e `smtpMailer` (de `apps/azpetshop/lib/pedido-emails.ts`).
- Produces:

```ts
// retail-programada-db.ts
export type SubRow = {
  id: string; status: string; access_token: string;
  customer_name: string; customer_cpf: string; customer_email: string; customer_whatsapp: string;
  cep: string; logradouro: string; numero: string; complemento: string | null; bairro: string; cidade: string; uf: string;
  service_id: number; service_name: string; interval_weeks: number; next_charge_date: string;
  entregas: number; falhas_seguidas: number; pending_delivery: Delivery | null;
  asaas_checkout_id: string | null; asaas_subscription_id: string | null; replacement_checkout_id: string | null;
};
export const SUB_SELECT: string;
export function findSubscription(supabase: SupabaseClient, column: "access_token" | "asaas_checkout_id" | "asaas_subscription_id" | "replacement_checkout_id", value: string): Promise<{ ok: true; sub: SubRow | null } | { ok: false }>;
export function subscriptionItems(supabase: SupabaseClient, subscriptionId: string): Promise<{ product_id: string; qty: number }[] | null>;
export function recurringDelivery(supabase: SupabaseClient, channel: string, cfg: ProgramadaConfig, subscriptionId: string, shipping: number): Promise<{ delivery: Delivery; missing: string[] } | null>;

// retail-programada-webhook.ts
export type ProgramadaWebhookDeps = {
  supabase: SupabaseClient; asaas: AsaasConfig; channel: string; programada: ProgramadaConfig;
  today?: string; fetchFn?: typeof fetch; newToken?: () => string;
  onDeliveryPaid: (info: { orderId: string; sub: SubRow; cycle: number }) => Promise<void>;
  onPaymentFailed: (info: { sub: SubRow; paused: boolean }) => Promise<void>;
};
export function handleProgramadaWebhook(deps: ProgramadaWebhookDeps, req: { token: string | null; body: unknown }): Promise<WebhookResult | null>; // null = não é da compra programada

// apps/azpetshop/lib/programada-emails.ts
export type ProgramadaParaEmail = { customerName: string; customerEmail: string; intervalWeeks: number; nextChargeDate: string; gerenciarUrl: string };
export function programadaParaEmail(sub: SubRow, siteUrl: string): ProgramadaParaEmail;
export function emailProgramadaConfirmada(p: ProgramadaParaEmail): { subject: string; text: string };
export function emailAvisoCobranca(p: ProgramadaParaEmail, d: Delivery, missing: string[]): { subject: string; text: string };
export function emailEntregaAdiada(p: ProgramadaParaEmail, missing: string[]): { subject: string; text: string };
export function emailCobrancaRecusada(p: ProgramadaParaEmail, paused: boolean): { subject: string; text: string };
export function emailProgramadaCancelada(p: ProgramadaParaEmail): { subject: string; text: string };
export function emailLinks(nome: string, links: { url: string; nextChargeDate: string }[]): { subject: string; text: string };
export function enviarProgramada(mailer: Mailer, to: string, msg: { subject: string; text: string }, rotulo: string): Promise<void>;
```

- [ ] **Step 1: Testes do webhook**

```ts
// packages/core/src/retail-programada-webhook.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase } from "./test-utils/fake-supabase";
import { handleProgramadaWebhook, type ProgramadaWebhookDeps } from "./retail-programada-webhook";

const ID_A = "11111111-1111-4111-8111-111111111111";
const cfg = { firstOrderPct: 0.35, firstOrderCap: 50, recurringPct: 0.05, intervalsWeeks: [2, 4, 6, 8], defaultWeeks: 4 };
const delivery = { lines: [{ id: ID_A, name: "Areia", qty: 2, unitPrice: 50, programada: true }], subtotal: 100, discount: 35, shipping: 20, total: 85 };
const sub = (over: Record<string, unknown> = {}) => ({
  id: "sub-1", status: "ativa", access_token: "tok", customer_name: "Maria", customer_cpf: "52998224725", customer_email: "m@x.com",
  customer_whatsapp: "5511988887777", cep: "20040002", logradouro: "Rua A", numero: "10", complemento: null, bairro: "Centro",
  cidade: "Rio", uf: "RJ", service_id: 1, service_name: "Correios PAC", interval_weeks: 4, next_charge_date: "2026-12-12",
  entregas: 0, falhas_seguidas: 0, pending_delivery: delivery, asaas_checkout_id: "chk_1", asaas_subscription_id: null,
  replacement_checkout_id: null, ...over,
});
const row = (id: string, name: string, price: number) => ({ id, name, stock_qty: 10, product_channel_prices: [{ channel: "azpetshop", sale_price: price, sale_updated_at: "2026-12-01" }] });

function deps(supabase: ProgramadaWebhookDeps["supabase"], fetchFn: typeof fetch) {
  const onDeliveryPaid = vi.fn(async () => {});
  const onPaymentFailed = vi.fn(async () => {});
  const d: ProgramadaWebhookDeps = {
    supabase, asaas: { baseUrl: "https://asaas.test", apiKey: "k", webhookToken: "w" }, channel: "azpetshop", programada: cfg,
    today: "2026-12-12", fetchFn, newToken: () => "otok", onDeliveryPaid, onPaymentFailed,
  };
  return { d, onDeliveryPaid, onPaymentFailed };
}
const okFetch = () => vi.fn(async () => new Response("{}", { status: 200 })) as unknown as typeof fetch;
const paid = (over: Record<string, unknown> = {}) => ({ id: "evt_1", event: "PAYMENT_CONFIRMED", payment: { id: "pay_1", subscription: "sub_as_1", checkoutSession: "chk_1", value: 85, ...over } });

beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => vi.restoreAllMocks());

describe("handleProgramadaWebhook", () => {
  it("devolve null para evento que não é da compra programada", async () => {
    const { client } = fakeSupabase({ retail_subscriptions: [{ data: null }, { data: null }] });
    const { d } = deps(client, okFetch());
    expect(await handleProgramadaWebhook(d, { token: "w", body: { id: "e", event: "CHECKOUT_PAID", checkout: { id: "chk_avulso" } } })).toBeNull();
  });

  it("token inválido devolve null (o handler avulso responde 401)", async () => {
    const { client } = fakeSupabase({});
    const { d } = deps(client, okFetch());
    expect(await handleProgramadaWebhook(d, { token: "errado", body: paid() })).toBeNull();
  });

  it("CHECKOUT_PAID ativa a assinatura que aguardava pagamento", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ status: "aguardando_pagamento" }) }, { data: null }],
      payment_webhook_events: [{ data: null }],
    });
    const { d } = deps(client, okFetch());
    const r = await handleProgramadaWebhook(d, { token: "w", body: { id: "e1", event: "CHECKOUT_PAID", checkout: { id: "chk_1" } } });
    expect(r).toEqual({ status: 200, body: "ok" });
    const upd = calls.find((c) => c.table === "retail_subscriptions" && c.method === "update")!.args[0];
    expect(upd).toMatchObject({ status: "ativa" });
  });

  it("1ª cobrança paga: vincula a assinatura, cria o pedido, trava o CPF, move a data e avisa", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: null }, { data: sub() }, { data: null }, { data: null }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-1", number: 77 } }],
      order_items: [{ data: null }],
      order_shipping: [{ data: null }],
      "rpc:mark_order_paid": [{ data: true }],
      retail_first_order_discounts: [{ data: null }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [row(ID_A, "Areia", 50)] }],
    });
    const fetchFn = okFetch();
    const { d, onDeliveryPaid } = deps(client, fetchFn);
    const r = await handleProgramadaWebhook(d, { token: "w", body: paid() });
    expect(r).toEqual({ status: 200, body: "ok" });

    const order = calls.find((c) => c.table === "orders" && c.method === "insert")!.args[0];
    expect(order).toMatchObject({ subscription_id: "sub-1", subscription_cycle: 1, asaas_payment_id: "pay_1", subtotal: 100, discount: 35, shipping_price: 20, total: 85 });
    expect(calls.some((c) => c.table === "rpc:mark_order_paid")).toBe(true);
    expect(calls.find((c) => c.table === "retail_first_order_discounts" && c.method === "insert")!.args[0]).toEqual({ cpf: "52998224725", subscription_id: "sub-1" });

    const updates = calls.filter((c) => c.table === "retail_subscriptions" && c.method === "update").map((c) => c.args[0]);
    expect(updates[0]).toMatchObject({ asaas_subscription_id: "sub_as_1" });
    expect(updates[1]).toMatchObject({ entregas: 1, falhas_seguidas: 0, status: "ativa", next_charge_date: "2027-01-09", pending_delivery: null });

    const put = (fetchFn as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0];
    expect(put[0]).toBe("https://asaas.test/v3/subscriptions/sub_as_1");
    // próxima: 2 × 50 = 100, 5% = 5, frete 20 ⇒ 115
    expect(JSON.parse(put[1].body as string)).toEqual({ value: 115, nextDueDate: "2027-01-09", updatePendingPayments: true });
    expect(onDeliveryPaid).toHaveBeenCalledWith(expect.objectContaining({ orderId: "ord-1", cycle: 1 }));
  });

  it("evento repetido não cria outro pedido", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1" }) }],
      payment_webhook_events: [{ error: { message: "dup", code: "23505" } }],
    });
    const { d } = deps(client, okFetch());
    expect(await handleProgramadaWebhook(d, { token: "w", body: paid() })).toEqual({ status: 200, body: "duplicado" });
    expect(calls.some((c) => c.table === "orders")).toBe(false);
  });

  it("2ª falha seguida pausa a assinatura e inativa no Asaas", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1", falhas_seguidas: 1, entregas: 1 }) }, { data: null }],
      payment_webhook_events: [{ data: null }],
    });
    const fetchFn = okFetch();
    const { d, onPaymentFailed } = deps(client, fetchFn);
    const r = await handleProgramadaWebhook(d, { token: "w", body: { id: "e9", event: "PAYMENT_OVERDUE", payment: { id: "pay_2", subscription: "sub_as_1", value: 115 } } });
    expect(r).toEqual({ status: 200, body: "ok" });
    expect(calls.find((c) => c.table === "retail_subscriptions" && c.method === "update")!.args[0]).toMatchObject({ falhas_seguidas: 2, status: "pausada" });
    const put = (fetchFn as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0];
    expect(JSON.parse(put[1].body as string)).toEqual({ status: "INACTIVE" });
    expect(onPaymentFailed).toHaveBeenCalledWith(expect.objectContaining({ paused: true }));
  });

  it("pagamento do checkout de troca de cartão: cancela a assinatura antiga e adota a nova", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: null }, { data: null }, { data: sub({ asaas_subscription_id: "sub_velha", replacement_checkout_id: "chk_2", entregas: 3 }) }, { data: null }, { data: null }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-9", number: 90 } }],
      order_items: [{ data: null }],
      order_shipping: [{ data: null }],
      "rpc:mark_order_paid": [{ data: true }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [row(ID_A, "Areia", 50)] }],
    });
    const fetchFn = okFetch();
    const { d } = deps(client, fetchFn);
    const r = await handleProgramadaWebhook(d, { token: "w", body: paid({ id: "pay_9", subscription: "sub_nova", checkoutSession: "chk_2" }) });
    expect(r).toEqual({ status: 200, body: "ok" });
    const urls = (fetchFn as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.map(([u, i]) => `${i.method} ${u}`);
    expect(urls).toContain("DELETE https://asaas.test/v3/subscriptions/sub_velha");
    const swap = calls.filter((c) => c.table === "retail_subscriptions" && c.method === "update")[0].args[0];
    expect(swap).toMatchObject({ asaas_subscription_id: "sub_nova", asaas_checkout_id: "chk_2", replacement_checkout_id: null });
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm --filter @mypet/core test -- retail-programada-webhook`
Expected: FAIL (módulo não existe).

- [ ] **Step 3: Implementar `retail-programada-db.ts`**

```ts
// packages/core/src/retail-programada-db.ts
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildDelivery, type Delivery, type ProgramadaConfig } from "./retail-programada";
import { priceAvailable } from "./retail-programada-server";

export type SubRow = {
  id: string; status: string; access_token: string;
  customer_name: string; customer_cpf: string; customer_email: string; customer_whatsapp: string;
  cep: string; logradouro: string; numero: string; complemento: string | null; bairro: string; cidade: string; uf: string;
  service_id: number; service_name: string; interval_weeks: number; next_charge_date: string;
  entregas: number; falhas_seguidas: number; pending_delivery: Delivery | null;
  asaas_checkout_id: string | null; asaas_subscription_id: string | null; replacement_checkout_id: string | null;
};

export const SUB_SELECT =
  "id, status, access_token, customer_name, customer_cpf, customer_email, customer_whatsapp, cep, logradouro, numero, complemento, " +
  "bairro, cidade, uf, service_id, service_name, interval_weeks, next_charge_date, entregas, falhas_seguidas, pending_delivery, " +
  "asaas_checkout_id, asaas_subscription_id, replacement_checkout_id";

export async function findSubscription(
  supabase: SupabaseClient,
  column: "access_token" | "asaas_checkout_id" | "asaas_subscription_id" | "replacement_checkout_id",
  value: string,
): Promise<{ ok: true; sub: SubRow | null } | { ok: false }> {
  const { data, error } = await supabase.from("retail_subscriptions").select(SUB_SELECT).eq(column, value).maybeSingle();
  if (error) {
    console.error(`[programada] assinatura não consultada por ${column}:`, error.message);
    return { ok: false };
  }
  return { ok: true, sub: (data as unknown as SubRow | null) ?? null };
}

export async function subscriptionItems(supabase: SupabaseClient, subscriptionId: string): Promise<{ product_id: string; qty: number }[] | null> {
  const { data, error } = await supabase.from("retail_subscription_items").select("product_id, qty").eq("subscription_id", subscriptionId);
  if (error) {
    console.error("[programada] itens não consultados:", error.message);
    return null;
  }
  return (data as { product_id: string; qty: number }[] | null) ?? [];
}

/** Entrega recorrente ao preço atual (5%), sem os itens indisponíveis, com o frete informado. */
export async function recurringDelivery(
  supabase: SupabaseClient,
  channel: string,
  cfg: ProgramadaConfig,
  subscriptionId: string,
  shipping: number,
): Promise<{ delivery: Delivery; missing: string[] } | null> {
  const items = await subscriptionItems(supabase, subscriptionId);
  if (!items) return null;
  const priced = await priceAvailable(supabase, channel, items.map((i) => ({ id: i.product_id, qty: i.qty })));
  if (!priced.ok) return null;
  return {
    delivery: buildDelivery(priced.lines.map((l) => ({ ...l, programada: true })), cfg, false, shipping),
    missing: priced.missing,
  };
}
```

- [ ] **Step 4: Implementar `retail-programada-webhook.ts`**

```ts
// packages/core/src/retail-programada-webhook.ts
import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cancelAsaasSubscription, isValidWebhookToken, parseAsaasEvent, updateAsaasSubscription, type AsaasConfig, type AsaasEvent } from "./asaas";
import { addWeeks, todayInSaoPaulo, type Delivery, type ProgramadaConfig } from "./retail-programada";
import { findSubscription, recurringDelivery, type SubRow } from "./retail-programada-db";
import type { WebhookResult } from "./retail-webhook-server";

export type ProgramadaWebhookDeps = {
  supabase: SupabaseClient;
  asaas: AsaasConfig;
  channel: string;
  programada: ProgramadaConfig;
  today?: string;
  fetchFn?: typeof fetch;
  newToken?: () => string;
  onDeliveryPaid: (info: { orderId: string; sub: SubRow; cycle: number }) => Promise<void>;
  onPaymentFailed: (info: { sub: SubRow; paused: boolean }) => Promise<void>;
};

const FALHAS_PARA_PAUSAR = 2;
const EVENTOS_DE_FALHA = new Set(["PAYMENT_OVERDUE", "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED", "PAYMENT_REPROVED_BY_RISK_ANALYSIS"]);

type Achada = { sub: SubRow; replacement: boolean };

async function localizar(deps: ProgramadaWebhookDeps, ev: AsaasEvent): Promise<{ ok: true; found: Achada | null } | { ok: false }> {
  const tentativas: [Parameters<typeof findSubscription>[1], string | null, boolean][] =
    ev.kind === "checkout"
      ? [["asaas_checkout_id", ev.checkoutId, false], ["replacement_checkout_id", ev.checkoutId, true]]
      : ev.kind === "subscription"
        ? [["asaas_checkout_id", ev.checkoutSession, false]]
        : [["asaas_subscription_id", ev.subscriptionId, false], ["asaas_checkout_id", ev.checkoutSession, false], ["replacement_checkout_id", ev.checkoutSession, true]];
  for (const [column, value, replacement] of tentativas) {
    if (!value) continue;
    const r = await findSubscription(deps.supabase, column, value);
    if (!r.ok) return { ok: false };
    if (r.sub) return { ok: true, found: { sub: r.sub, replacement } };
  }
  return { ok: true, found: null };
}

export async function handleProgramadaWebhook(
  deps: ProgramadaWebhookDeps,
  req: { token: string | null; body: unknown },
): Promise<WebhookResult | null> {
  if (!isValidWebhookToken(deps.asaas, req.token)) return null;
  const ev = parseAsaasEvent(req.body);
  if (!ev) return null;
  if (ev.kind === "payment" && !ev.subscriptionId && !ev.checkoutSession) return null;

  const loc = await localizar(deps, ev);
  if (!loc.ok) return { status: 500, body: "erro" };
  if (!loc.found) return null;
  const { sub, replacement } = loc.found;
  const { supabase } = deps;

  const { error: dupError } = await supabase.from("payment_webhook_events").insert({ id: ev.id, event: ev.event, payload: req.body });
  if (dupError) {
    if (dupError.code === "23505") return { status: 200, body: "duplicado" };
    console.error("[programada-webhook] evento não gravado:", dupError.message);
    return { status: 500, body: "erro" };
  }
  const fail = async (msg: string, detail?: string): Promise<WebhookResult> => {
    console.error(`[programada-webhook] ${msg}`, detail ?? "");
    const { error } = await supabase.from("payment_webhook_events").delete().eq("id", ev.id);
    if (error) console.error(`[programada-webhook] evento ${ev.id} NÃO liberado para reenvio:`, error.message);
    return { status: 500, body: "erro" };
  };
  const now = new Date().toISOString();

  try {
    if (ev.kind === "checkout") {
      if (ev.event === "CHECKOUT_PAID" && !replacement && sub.status === "aguardando_pagamento") {
        const { error } = await supabase.from("retail_subscriptions").update({ status: "ativa", updated_at: now }).eq("id", sub.id);
        if (error) return fail("assinatura não ativada:", error.message);
      }
      if ((ev.event === "CHECKOUT_EXPIRED" || ev.event === "CHECKOUT_CANCELED") && !replacement && sub.status === "aguardando_pagamento") {
        const { error } = await supabase.from("retail_subscriptions").update({ status: "expirada", updated_at: now }).eq("id", sub.id);
        if (error) return fail("assinatura não expirada:", error.message);
      }
      if ((ev.event === "CHECKOUT_EXPIRED" || ev.event === "CHECKOUT_CANCELED") && replacement) {
        const { error } = await supabase.from("retail_subscriptions").update({ replacement_checkout_id: null, updated_at: now }).eq("id", sub.id);
        if (error) return fail("troca de cartão não limpa:", error.message);
      }
      return { status: 200, body: "ok" };
    }

    if (ev.kind === "subscription") {
      if (ev.event === "SUBSCRIPTION_CREATED" && !sub.asaas_subscription_id) {
        const { error } = await supabase.from("retail_subscriptions").update({ asaas_subscription_id: ev.subscriptionId, updated_at: now }).eq("id", sub.id);
        if (error) return fail("assinatura do Asaas não vinculada:", error.message);
      }
      return { status: 200, body: "ok" };
    }

    if (EVENTOS_DE_FALHA.has(ev.event)) {
      const falhas = sub.falhas_seguidas + 1;
      const paused = falhas >= FALHAS_PARA_PAUSAR;
      const { error } = await supabase
        .from("retail_subscriptions")
        .update({ falhas_seguidas: falhas, ...(paused ? { status: "pausada" } : {}), updated_at: now })
        .eq("id", sub.id);
      if (error) return fail("falha não registrada:", error.message);
      if (paused && sub.asaas_subscription_id) {
        await updateAsaasSubscription(deps.asaas, sub.asaas_subscription_id, { status: "INACTIVE" }, deps.fetchFn);
      }
      try {
        await deps.onPaymentFailed({ sub: { ...sub, falhas_seguidas: falhas, status: paused ? "pausada" : sub.status }, paused });
      } catch (err) {
        console.error("[programada-webhook] aviso de falha não enviado:", (err as Error).message);
      }
      return { status: 200, body: "ok" };
    }

    if (ev.event !== "PAYMENT_CONFIRMED") return { status: 200, body: "ignorado" };

    // Troca de cartão: a assinatura nova (do checkout de troca) substitui a antiga.
    let current = sub;
    if (replacement) {
      if (sub.asaas_subscription_id) await cancelAsaasSubscription(deps.asaas, sub.asaas_subscription_id, deps.fetchFn);
      const swap = { asaas_subscription_id: ev.subscriptionId, asaas_checkout_id: sub.replacement_checkout_id, replacement_checkout_id: null, status: "ativa", updated_at: now };
      const { error } = await supabase.from("retail_subscriptions").update(swap).eq("id", sub.id);
      if (error) return fail("troca de cartão não gravada:", error.message);
      current = { ...sub, ...swap } as SubRow;
    } else if (!sub.asaas_subscription_id && ev.subscriptionId) {
      const { error } = await supabase.from("retail_subscriptions").update({ asaas_subscription_id: ev.subscriptionId, updated_at: now }).eq("id", sub.id);
      if (error) return fail("assinatura do Asaas não vinculada:", error.message);
      current = { ...sub, asaas_subscription_id: ev.subscriptionId };
    }

    let delivery: Delivery | null = current.pending_delivery;
    if (!delivery) {
      // A rotina diária não gravou a entrega (falhou ou o cliente adiantou): reprecifica agora, sem frete novo.
      console.error("[programada-webhook] cobrança sem entrega gravada; reprecificando", current.id);
      delivery = (await recurringDelivery(supabase, deps.channel, deps.programada, current.id, 0))?.delivery ?? null;
      if (!delivery) return fail("entrega não reprecificada:", current.id);
    }

    const cycle = current.entregas + 1;
    const token = (deps.newToken ?? (() => randomBytes(24).toString("hex")))();
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert({
        channel: deps.channel,
        status: "aguardando_pagamento",
        customer_name: current.customer_name,
        customer_cpf: current.customer_cpf,
        customer_email: current.customer_email,
        customer_whatsapp: current.customer_whatsapp,
        subtotal: delivery.subtotal,
        discount: delivery.discount,
        shipping_price: delivery.shipping,
        total: ev.value > 0 ? ev.value : delivery.total,
        access_token: token,
        subscription_id: current.id,
        subscription_cycle: cycle,
        asaas_payment_id: ev.paymentId,
      })
      .select("id, number")
      .single();
    if (orderError) {
      if (orderError.code === "23505") return { status: 200, body: "duplicado" };
      return fail("pedido da entrega não gravado:", orderError.message);
    }
    const orderId = (order as { id: string }).id;

    const { error: itemsError } = await supabase.from("order_items").insert(
      delivery.lines.map((l) => ({ order_id: orderId, product_id: l.id, product_name_snapshot: l.name, qty: l.qty, unit_price: l.unitPrice })),
    );
    if (itemsError) return fail("itens da entrega não gravados:", itemsError.message);
    const { error: shipError } = await supabase.from("order_shipping").insert({
      order_id: orderId,
      cep: current.cep, logradouro: current.logradouro, numero: current.numero, complemento: current.complemento ?? "",
      bairro: current.bairro, cidade: current.cidade, uf: current.uf,
      service_id: current.service_id, service_name: current.service_name, price: delivery.shipping,
    });
    if (shipError) return fail("entrega não gravada:", shipError.message);
    const { error: paidError } = await supabase.rpc("mark_order_paid", { p_order_id: orderId });
    if (paidError) return fail("pedido da entrega não marcado como pago:", paidError.message);

    const today = deps.today ?? todayInSaoPaulo();
    const next = addWeeks(today, current.interval_weeks);
    const { error: subError } = await supabase
      .from("retail_subscriptions")
      .update({ entregas: cycle, falhas_seguidas: 0, status: "ativa", next_charge_date: next, pending_delivery: null, updated_at: now })
      .eq("id", current.id);
    if (subError) console.error("[programada-webhook] assinatura não avançada:", subError.message);

    if (cycle === 1 && delivery.discount > 0) {
      const { error } = await supabase.from("retail_first_order_discounts").insert({ cpf: current.customer_cpf, subscription_id: current.id });
      if (error && error.code !== "23505") console.error("[programada-webhook] trava do 1º pedido não gravada:", error.message);
    }

    // Estimativa da próxima cobrança (a rotina diária ajusta de novo 3 dias antes).
    if (current.asaas_subscription_id) {
      const estimativa = await recurringDelivery(supabase, deps.channel, deps.programada, current.id, delivery.shipping);
      await updateAsaasSubscription(
        deps.asaas,
        current.asaas_subscription_id,
        { ...(estimativa && estimativa.delivery.lines.length > 0 ? { value: estimativa.delivery.total } : {}), nextDueDate: next, updatePendingPayments: true },
        deps.fetchFn,
      );
    }

    try {
      await deps.onDeliveryPaid({ orderId, sub: { ...current, entregas: cycle, next_charge_date: next }, cycle });
    } catch (err) {
      console.error("[programada-webhook] aviso de entrega paga falhou:", (err as Error).message);
    }
    return { status: 200, body: "ok" };
  } catch (err) {
    return fail("exceção ao processar:", (err as Error).message);
  }
}
```

Em `packages/core/package.json` → `exports`:

```json
"./retail-programada-db": "./src/retail-programada-db.ts",
"./retail-programada-webhook": "./src/retail-programada-webhook.ts",
```

- [ ] **Step 5: Rodar e ver passar**

Run: `pnpm --filter @mypet/core test -- retail-programada-webhook retail-webhook-server`
Expected: PASS.

Se a ordem de consumo das filas do fake não bater, confira a ordem das chamadas a `retail_subscriptions` no código e ajuste **a fila do teste**, não a regra. Exemplo: no teste "1ª cobrança", a 1ª consulta (por `asaas_subscription_id`) devolve `null`, a 2ª (por `asaas_checkout_id`) devolve a assinatura, e depois vêm os dois `update`.

- [ ] **Step 6: Testes dos e-mails (app)**

```ts
// apps/azpetshop/lib/programada-emails.test.ts
import { describe, expect, it, vi } from "vitest";
import {
  emailAvisoCobranca,
  emailCobrancaRecusada,
  emailEntregaAdiada,
  emailLinks,
  emailProgramadaCancelada,
  emailProgramadaConfirmada,
  enviarProgramada,
  type ProgramadaParaEmail,
} from "./programada-emails";

const p: ProgramadaParaEmail = {
  customerName: "Maria",
  customerEmail: "m@x.com",
  intervalWeeks: 4,
  nextChargeDate: "2027-01-09",
  gerenciarUrl: "https://www.azpetshop.com.br/programada/tok",
};

describe("e-mails da compra programada", () => {
  it("confirmação leva intervalo, próxima data e link", () => {
    const m = emailProgramadaConfirmada(p);
    expect(m.text).toContain("a cada 4 semanas");
    expect(m.text).toContain("09/01/2027");
    expect(m.text).toContain(p.gerenciarUrl);
  });
  it("aviso mostra valor, desconto e itens que saíram", () => {
    const d = { lines: [{ id: "a", name: "Areia", qty: 2, unitPrice: 50, programada: true }], subtotal: 100, discount: 5, shipping: 20, total: 115 };
    const m = emailAvisoCobranca(p, d, ["Tapete"]);
    expect(m.subject).toContain("09/01/2027");
    expect(m.text).toMatch(/115,00/);
    expect(m.text).toContain("Tapete");
    expect(m.text).toContain(p.gerenciarUrl);
  });
  it("adiada, recusada, pausada, cancelada e links", () => {
    expect(emailEntregaAdiada(p, ["Areia"]).text).toContain("Areia");
    expect(emailCobrancaRecusada(p, false).text).toContain("trocar o cartão");
    expect(emailCobrancaRecusada(p, true).subject).toContain("pausada");
    expect(emailProgramadaCancelada(p).text).toContain("cancelada");
    expect(emailLinks("Maria", [{ url: p.gerenciarUrl, nextChargeDate: "2027-01-09" }]).text).toContain(p.gerenciarUrl);
  });
  it("enviarProgramada não lança quando o SMTP falha e não loga o e-mail", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    await enviarProgramada(async () => { throw new Error("smtp"); }, "m@x.com", { subject: "s", text: "t" }, "aviso");
    expect(spy.mock.calls.flat().join(" ")).not.toContain("m@x.com");
    spy.mockRestore();
  });
});
```

- [ ] **Step 7: Implementar `apps/azpetshop/lib/programada-emails.ts`**

```ts
import { formatBRL } from "@mypet/core/catalog-utils";
import { formatWhatsapp } from "@mypet/core/br-validation";
import { intervalLabel, type Delivery } from "@mypet/core/retail-programada";
import type { SubRow } from "@mypet/core/retail-programada-db";
import { EMPRESA } from "@/lib/empresa";
import type { Mailer } from "@/lib/pedido-emails";

export type ProgramadaParaEmail = { customerName: string; customerEmail: string; intervalWeeks: number; nextChargeDate: string; gerenciarUrl: string };
type Msg = { subject: string; text: string };

const data = (iso: string) => iso.split("-").reverse().join("/");
const rodape = `Dúvidas? Responda este e-mail ou fale pelo WhatsApp ${formatWhatsapp(EMPRESA.whatsapp)}.`;

export function programadaParaEmail(sub: SubRow, siteUrl: string): ProgramadaParaEmail {
  return {
    customerName: sub.customer_name,
    customerEmail: sub.customer_email,
    intervalWeeks: sub.interval_weeks,
    nextChargeDate: sub.next_charge_date,
    gerenciarUrl: `${siteUrl}/programada/${sub.access_token}`,
  };
}

export function emailProgramadaConfirmada(p: ProgramadaParaEmail): Msg {
  return {
    subject: `Sua compra programada está ativa — ${EMPRESA.nomeFantasia}`,
    text: [
      `Olá, ${p.customerName}!`,
      "",
      `Sua compra programada ${intervalLabel(p.intervalWeeks)} está ativa. A próxima entrega será cobrada em ${data(p.nextChargeDate)}, com 5% de desconto, no mesmo cartão.`,
      "Avisamos por e-mail 3 dias antes de cada cobrança, com o valor.",
      "",
      `Pule, adie, mude itens ou cancele quando quiser: ${p.gerenciarUrl}`,
      "Guarde este e-mail: o link acima é o acesso à sua compra programada.",
      "",
      rodape,
    ].join("\n"),
  };
}

export function emailAvisoCobranca(p: ProgramadaParaEmail, d: Delivery, missing: string[]): Msg {
  return {
    subject: `Sua próxima entrega será cobrada em ${data(p.nextChargeDate)}`,
    text: [
      `Olá, ${p.customerName}!`,
      "",
      `Em ${data(p.nextChargeDate)} cobraremos sua compra programada no cartão:`,
      "",
      ...d.lines.map((l) => `- ${l.qty}x ${l.name} — ${formatBRL(l.unitPrice * l.qty)}`),
      `Desconto compra programada: − ${formatBRL(d.discount)}`,
      `Frete: ${formatBRL(d.shipping)}`,
      `Total: ${formatBRL(d.total)}`,
      ...(missing.length > 0 ? ["", `Fora desta entrega por falta de estoque: ${missing.join(", ")}.`] : []),
      "",
      `Quer pular, adiar ou mudar algo? ${p.gerenciarUrl}`,
      "",
      rodape,
    ].join("\n"),
  };
}

export function emailEntregaAdiada(p: ProgramadaParaEmail, missing: string[]): Msg {
  return {
    subject: "Sua entrega programada foi adiada",
    text: [
      `Olá, ${p.customerName}!`,
      "",
      `Os itens da sua compra programada estão sem estoque agora (${missing.join(", ")}), então adiamos a entrega para ${data(p.nextChargeDate)}. Nada foi cobrado.`,
      "",
      `Gerencie sua compra programada: ${p.gerenciarUrl}`,
      "",
      rodape,
    ].join("\n"),
  };
}

export function emailCobrancaRecusada(p: ProgramadaParaEmail, paused: boolean): Msg {
  return {
    subject: paused ? "Sua compra programada foi pausada" : "Não conseguimos cobrar sua compra programada",
    text: [
      `Olá, ${p.customerName}!`,
      "",
      paused
        ? "O cartão recusou a cobrança mais de uma vez, então pausamos sua compra programada. Nada mais será cobrado até você retomar."
        : "O cartão recusou a cobrança da sua compra programada. Vamos tentar de novo nos próximos dias.",
      `Para trocar o cartão${paused ? " e retomar" : ""}, acesse: ${p.gerenciarUrl}`,
      "",
      rodape,
    ].join("\n"),
  };
}

export function emailProgramadaCancelada(p: ProgramadaParaEmail): Msg {
  return {
    subject: "Sua compra programada foi cancelada",
    text: [
      `Olá, ${p.customerName}!`,
      "",
      "Sua compra programada foi cancelada e nada mais será cobrado. Pedidos já pagos continuam a caminho.",
      "",
      rodape,
    ].join("\n"),
  };
}

export function emailLinks(nome: string, links: { url: string; nextChargeDate: string }[]): Msg {
  return {
    subject: `Acesso à sua compra programada — ${EMPRESA.nomeFantasia}`,
    text: [
      `Olá, ${nome}!`,
      "",
      "Aqui está o acesso à sua compra programada:",
      ...links.map((l) => `- Próxima entrega em ${data(l.nextChargeDate)}: ${l.url}`),
      "",
      "Se você não pediu este e-mail, pode ignorá-lo.",
      "",
      rodape,
    ].join("\n"),
  };
}

/** Falha de envio é registrada e nunca derruba quem chamou. LGPD: o log leva só o rótulo. */
export async function enviarProgramada(mailer: Mailer, to: string, msg: Msg, rotulo: string): Promise<void> {
  try {
    await mailer({ to, subject: msg.subject, text: msg.text });
  } catch (err) {
    console.error(`[programada-emails] falha ao enviar (${rotulo}):`, (err as Error).message);
  }
}
```

- [ ] **Step 8: Ligar no webhook do app**

Leia antes `apps/azpetshop/node_modules/next/dist/docs/` → guia de route handlers e de `after`.

Em `apps/azpetshop/app/api/webhooks/asaas/route.ts`:
- importe `handleProgramadaWebhook` de `@mypet/core/retail-programada-webhook`, `RETAIL` de `@/lib/empresa` e `emailCobrancaRecusada`, `emailProgramadaConfirmada`, `enviarProgramada` e `programadaParaEmail` de `@/lib/programada-emails`;
- logo depois de `const body = await request.json().catch(() => null);`, insira:

```ts
  if (RETAIL.programada) {
    const prog = await handleProgramadaWebhook(
      {
        supabase,
        asaas: env.asaas,
        channel: clientConfig.catalogChannel,
        programada: RETAIL.programada,
        onDeliveryPaid: async ({ orderId, sub, cycle }) => {
          after(async () => {
            try {
              const order = await getRetailOrderById(supabase, orderId);
              const mailer = smtpMailer();
              if (order?.accessToken) {
                await avisarPedidoPago(
                  { ...pedidoParaEmail(order, env.siteUrl, order.accessToken), gerenciarUrl: `${env.siteUrl}/programada/${sub.access_token}` },
                  mailer,
                  env.equipeEmail,
                );
              }
              if (cycle === 1) await enviarProgramada(mailer, sub.customer_email, emailProgramadaConfirmada(programadaParaEmail(sub, env.siteUrl)), "confirmacao");
            } catch (err) {
              console.error("[asaas-webhook] avisos da compra programada falharam:", (err as Error).message);
            }
          });
        },
        onPaymentFailed: async ({ sub, paused }) => {
          after(async () => {
            try {
              await enviarProgramada(smtpMailer(), sub.customer_email, emailCobrancaRecusada(programadaParaEmail(sub, env.siteUrl), paused), "falha");
            } catch (err) {
              console.error("[asaas-webhook] aviso de falha da compra programada:", (err as Error).message);
            }
          });
        },
      },
      { token: request.headers.get("asaas-access-token"), body },
    );
    if (prog) return new Response(prog.body, { status: prog.status });
  }
```

O campo `gerenciarUrl` em `PedidoParaEmail` é criado na Task 12. Até lá, para o typecheck passar, já acrescente em `apps/azpetshop/lib/pedido-emails.ts`:
- ao tipo `PedidoParaEmail`: `discount?: number;` e `gerenciarUrl?: string;`;
- em `emailPedidoPagoCliente`, logo depois de `Acompanhe seu pedido: ...`:

```ts
      ...(p.gerenciarUrl ? [`Gerencie sua compra programada: ${p.gerenciarUrl}`] : []),
```

- [ ] **Step 9: Rodar os testes e o typecheck**

Run: `pnpm --filter azpetshop test -- programada-emails pedido-emails`
Expected: PASS.

Run: `pnpm --filter azpetshop exec tsc --noEmit`
Expected: sem erros.

- [ ] **Step 10: Commit**

```bash
git add packages/core/src/retail-programada-db.ts packages/core/src/retail-programada-webhook.ts packages/core/src/retail-programada-webhook.test.ts packages/core/package.json apps/azpetshop/lib/programada-emails.ts apps/azpetshop/lib/programada-emails.test.ts apps/azpetshop/lib/pedido-emails.ts apps/azpetshop/app/api/webhooks/asaas/route.ts
git commit -m "feat(azpetshop): webhook da compra programada cria o pedido de cada entrega"
```

---

### Task 10: Rotina diária (3 dias antes da cobrança)

**Files:**
- Create: `packages/core/src/retail-programada-cron.ts`
- Create: `packages/core/src/retail-programada-cron.test.ts`
- Modify: `packages/core/package.json` (export `./retail-programada-cron`)
- Modify: `apps/azpetshop/lib/checkout-env.ts` (`cronEnv`)
- Create: `apps/azpetshop/app/api/cron/compras-programadas/route.ts`
- Modify: `apps/azpetshop/vercel.json`

**Interfaces:**
- Consumes:
  - `SubRow`, `SUB_SELECT` e `recurringDelivery` (Task 9);
  - `updateAsaasSubscription` (Task 4);
  - `addDays`, `addWeeks`, `buildDelivery` e `todayInSaoPaulo` (Task 2);
  - `quoteShipping` e `shippingPackageFor`;
  - os e-mails da Task 9.
- Produces:

```ts
export type CronNotice =
  | { kind: "aviso"; sub: SubRow; delivery: Delivery; missing: string[] }
  | { kind: "adiada"; sub: SubRow; missing: string[] };
export type CronDeps = {
  supabase: SupabaseClient; asaas: AsaasConfig; melhorEnvio: MelhorEnvioConfig; channel: string; programada: ProgramadaConfig;
  today?: string; fetchFn?: typeof fetch; onNotice: (n: CronNotice) => Promise<void>;
};
export function prepararCobrancas(deps: CronDeps): Promise<{ avisadas: number; adiadas: number; falhas: number }>;
export function cronEnv(): { asaas: AsaasConfig; melhorEnvio: MelhorEnvioConfig; siteUrl: string; cronSecret: string }; // app
```

- [ ] **Step 1: Testes**

```ts
// packages/core/src/retail-programada-cron.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase } from "./test-utils/fake-supabase";
import { prepararCobrancas, type CronDeps } from "./retail-programada-cron";

const ID_A = "11111111-1111-4111-8111-111111111111";
const cfg = { firstOrderPct: 0.35, firstOrderCap: 50, recurringPct: 0.05, intervalsWeeks: [2, 4, 6, 8], defaultWeeks: 4 };
const sub = { id: "sub-1", status: "ativa", access_token: "tok", customer_name: "Maria", customer_cpf: "1", customer_email: "m@x.com", customer_whatsapp: "55", cep: "20040002", logradouro: "R", numero: "1", complemento: null, bairro: "B", cidade: "C", uf: "RJ", service_id: 1, service_name: "Correios PAC", interval_weeks: 4, next_charge_date: "2026-12-15", entregas: 1, falhas_seguidas: 0, pending_delivery: null, asaas_checkout_id: "chk", asaas_subscription_id: "sub_as_1", replacement_checkout_id: null };
const row = (price: number, stock: number) => ({ id: ID_A, name: "Areia", stock_qty: stock, product_channel_prices: [{ channel: "azpetshop", sale_price: price, sale_updated_at: "2026-12-01" }] });

function fetchMock() {
  return vi.fn(async (url: string) =>
    url.includes("me.test")
      ? new Response(JSON.stringify([{ id: 1, name: "PAC", custom_price: "22.00", custom_delivery_time: 7, company: { name: "Correios" } }]), { status: 200 })
      : new Response("{}", { status: 200 }),
  ) as unknown as typeof fetch;
}
function deps(supabase: CronDeps["supabase"], fetchFn: typeof fetch) {
  const onNotice = vi.fn(async () => {});
  const d: CronDeps = {
    supabase, asaas: { baseUrl: "https://asaas.test", apiKey: "k", webhookToken: "w" },
    melhorEnvio: { baseUrl: "https://me.test", token: "t", userAgent: "ua", fromCep: "01001000" },
    channel: "azpetshop", programada: cfg, today: "2026-12-12", fetchFn, onNotice,
  };
  return { d, onNotice };
}

beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => vi.restoreAllMocks());

describe("prepararCobrancas", () => {
  it("busca as ativas com cobrança em 3 dias, reprecifica, recota, atualiza o Asaas, grava a entrega e avisa", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: [sub] }, { data: null }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [row(50, 10)] }],
    });
    const fetchFn = fetchMock();
    const { d, onNotice } = deps(client, fetchFn);
    expect(await prepararCobrancas(d)).toEqual({ avisadas: 1, adiadas: 0, falhas: 0 });

    expect(calls.some((c) => c.table === "retail_subscriptions" && c.method === "eq" && c.args[0] === "next_charge_date" && c.args[1] === "2026-12-15")).toBe(true);
    const put = (fetchFn as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.find(([u]) => u.includes("/v3/subscriptions/"))!;
    // 100 − 5% + 22 = 117
    expect(JSON.parse(put[1].body as string)).toEqual({ value: 117, nextDueDate: "2026-12-15", updatePendingPayments: true });
    const upd = calls.find((c) => c.table === "retail_subscriptions" && c.method === "update")!.args[0] as Record<string, unknown>;
    expect(upd.pending_delivery).toMatchObject({ subtotal: 100, discount: 5, shipping: 22, total: 117 });
    expect(onNotice).toHaveBeenCalledWith(expect.objectContaining({ kind: "aviso", missing: [] }));
  });

  it("sem nenhum item disponível: adia um ciclo e avisa", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: [sub] }, { data: null }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [row(50, 0)] }],
    });
    const fetchFn = fetchMock();
    const { d, onNotice } = deps(client, fetchFn);
    expect(await prepararCobrancas(d)).toEqual({ avisadas: 0, adiadas: 1, falhas: 0 });
    expect(calls.find((c) => c.table === "retail_subscriptions" && c.method === "update")!.args[0]).toMatchObject({ next_charge_date: "2027-01-12" });
    const put = (fetchFn as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.find(([u]) => u.includes("/v3/subscriptions/"))!;
    expect(JSON.parse(put[1].body as string)).toEqual({ nextDueDate: "2027-01-12", updatePendingPayments: true });
    expect(onNotice).toHaveBeenCalledWith(expect.objectContaining({ kind: "adiada", missing: ["Areia"] }));
  });

  it("falha no Asaas não grava a entrega e conta como falha", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: [sub] }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [row(50, 10)] }],
    });
    const fetchFn = vi.fn(async (url: string) =>
      url.includes("me.test")
        ? new Response(JSON.stringify([{ id: 1, name: "PAC", custom_price: "22.00", custom_delivery_time: 7, company: { name: "Correios" } }]), { status: 200 })
        : new Response("{}", { status: 500 }),
    ) as unknown as typeof fetch;
    const { d, onNotice } = deps(client, fetchFn);
    expect(await prepararCobrancas(d)).toEqual({ avisadas: 0, adiadas: 0, falhas: 1 });
    expect(calls.some((c) => c.table === "retail_subscriptions" && c.method === "update")).toBe(false);
    expect(onNotice).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm --filter @mypet/core test -- retail-programada-cron`
Expected: FAIL (módulo não existe).

- [ ] **Step 3: Implementar**

```ts
// packages/core/src/retail-programada-cron.ts
import type { SupabaseClient } from "@supabase/supabase-js";
import { updateAsaasSubscription, type AsaasConfig } from "./asaas";
import { quoteShipping, type MelhorEnvioConfig } from "./melhor-envio";
import { addDays, addWeeks, buildDelivery, todayInSaoPaulo, type Delivery, type ProgramadaConfig } from "./retail-programada";
import { recurringDelivery, SUB_SELECT, type SubRow } from "./retail-programada-db";
import { shippingPackageFor } from "./shipping-package";

export type CronNotice =
  | { kind: "aviso"; sub: SubRow; delivery: Delivery; missing: string[] }
  | { kind: "adiada"; sub: SubRow; missing: string[] };
export type CronDeps = {
  supabase: SupabaseClient;
  asaas: AsaasConfig;
  melhorEnvio: MelhorEnvioConfig;
  channel: string;
  programada: ProgramadaConfig;
  today?: string;
  fetchFn?: typeof fetch;
  onNotice: (n: CronNotice) => Promise<void>;
};

export const DIAS_DE_AVISO = 3;

export async function prepararCobrancas(deps: CronDeps): Promise<{ avisadas: number; adiadas: number; falhas: number }> {
  const today = deps.today ?? todayInSaoPaulo();
  const alvo = addDays(today, DIAS_DE_AVISO);
  const { data, error } = await deps.supabase.from("retail_subscriptions").select(SUB_SELECT).eq("status", "ativa").eq("next_charge_date", alvo);
  if (error) {
    console.error("[programada-cron] assinaturas não consultadas:", error.message);
    return { avisadas: 0, adiadas: 0, falhas: 1 };
  }
  const out = { avisadas: 0, adiadas: 0, falhas: 0 };
  for (const sub of (data as unknown as SubRow[] | null) ?? []) {
    try {
      const r = await prepararUma(deps, sub);
      out[r]++;
    } catch (err) {
      console.error(`[programada-cron] assinatura ${sub.id} falhou:`, (err as Error).message);
      out.falhas++;
    }
  }
  return out;
}

async function prepararUma(deps: CronDeps, sub: SubRow): Promise<"avisadas" | "adiadas" | "falhas"> {
  if (!sub.asaas_subscription_id) {
    console.error(`[programada-cron] assinatura ${sub.id} sem vínculo com o Asaas`);
    return "falhas";
  }
  const now = new Date().toISOString();
  const semFrete = await recurringDelivery(deps.supabase, deps.channel, deps.programada, sub.id, 0);
  if (!semFrete) return "falhas";

  if (semFrete.delivery.lines.length === 0) {
    const novaData = addWeeks(sub.next_charge_date, sub.interval_weeks);
    const asaas = await updateAsaasSubscription(deps.asaas, sub.asaas_subscription_id, { nextDueDate: novaData, updatePendingPayments: true }, deps.fetchFn);
    if (!asaas.ok) return "falhas";
    const { error } = await deps.supabase.from("retail_subscriptions").update({ next_charge_date: novaData, pending_delivery: null, updated_at: now }).eq("id", sub.id);
    if (error) {
      console.error("[programada-cron] adiamento não gravado:", error.message);
      return "falhas";
    }
    await deps.onNotice({ kind: "adiada", sub: { ...sub, next_charge_date: novaData }, missing: semFrete.missing });
    return "adiadas";
  }

  const quote = await quoteShipping(
    deps.melhorEnvio,
    { toCep: sub.cep, pkg: shippingPackageFor(semFrete.delivery.lines), insuranceValue: semFrete.delivery.subtotal },
    deps.fetchFn,
  );
  if (!quote.ok || quote.options.length === 0) {
    console.error(`[programada-cron] frete não cotado para ${sub.id}`);
    return "falhas";
  }
  // O mesmo serviço escolhido no checkout; se sumiu, o mais barato.
  const frete = quote.options.find((o) => o.serviceId === sub.service_id) ?? [...quote.options].sort((a, b) => a.price - b.price)[0];
  const delivery = buildDelivery(semFrete.delivery.lines, deps.programada, false, frete.price);

  const asaas = await updateAsaasSubscription(
    deps.asaas,
    sub.asaas_subscription_id,
    { value: delivery.total, nextDueDate: sub.next_charge_date, updatePendingPayments: true },
    deps.fetchFn,
  );
  if (!asaas.ok) return "falhas";
  const { error } = await deps.supabase.from("retail_subscriptions").update({ pending_delivery: delivery, updated_at: now }).eq("id", sub.id);
  if (error) {
    console.error("[programada-cron] entrega não gravada:", error.message);
    return "falhas";
  }
  await deps.onNotice({ kind: "aviso", sub, delivery, missing: semFrete.missing });
  return "avisadas";
}
```

Em `packages/core/package.json` → `exports`: `"./retail-programada-cron": "./src/retail-programada-cron.ts",`

Run: `pnpm --filter @mypet/core test -- retail-programada-cron`
Expected: PASS.

- [ ] **Step 4: Endpoint do cron (app)**

Antes, leia os guias de route handlers em `apps/azpetshop/node_modules/next/dist/docs/` e a doc do Vercel Cron: o Vercel manda `Authorization: Bearer <CRON_SECRET>`.

Em `apps/azpetshop/lib/checkout-env.ts`, acrescente:

```ts
/** Rotina diária da compra programada: Asaas + Melhor Envio + segredo do cron. */
export function cronEnv(): { asaas: AsaasConfig; melhorEnvio: MelhorEnvioConfig; siteUrl: string; cronSecret: string } {
  const { asaas, melhorEnvio, siteUrl } = checkoutEnv();
  return { asaas, melhorEnvio, siteUrl, cronSecret: required("CRON_SECRET") };
}
```

```ts
// apps/azpetshop/app/api/cron/compras-programadas/route.ts
import { timingSafeEqual } from "node:crypto";
import { getHubServiceClient } from "@mypet/core/supabase";
import { prepararCobrancas } from "@mypet/core/retail-programada-cron";
import { clientConfig } from "@/client.config";
import { cronEnv } from "@/lib/checkout-env";
import { RETAIL } from "@/lib/empresa";
import { smtpMailer } from "@/lib/pedido-emails";
import { emailAvisoCobranca, emailEntregaAdiada, enviarProgramada, programadaParaEmail } from "@/lib/programada-emails";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function autorizado(header: string | null, secret: string): boolean {
  const esperado = Buffer.from(`Bearer ${secret}`);
  const recebido = Buffer.from(header ?? "");
  return recebido.length === esperado.length && timingSafeEqual(recebido, esperado);
}

export async function GET(request: Request) {
  let env: ReturnType<typeof cronEnv>;
  try {
    env = cronEnv();
  } catch (err) {
    console.error("[programada-cron] configuração inválida:", (err as Error).message);
    return new Response("erro de configuração", { status: 500 });
  }
  if (!autorizado(request.headers.get("authorization"), env.cronSecret)) return new Response("não autorizado", { status: 401 });
  if (!RETAIL.programada) return Response.json({ avisadas: 0, adiadas: 0, falhas: 0 });

  const mailer = smtpMailer();
  const resumo = await prepararCobrancas({
    supabase: getHubServiceClient(),
    asaas: env.asaas,
    melhorEnvio: env.melhorEnvio,
    channel: clientConfig.catalogChannel,
    programada: RETAIL.programada,
    onNotice: async (n) => {
      const p = programadaParaEmail(n.sub, env.siteUrl);
      const msg = n.kind === "aviso" ? emailAvisoCobranca(p, n.delivery, n.missing) : emailEntregaAdiada(p, n.missing);
      await enviarProgramada(mailer, n.sub.customer_email, msg, n.kind);
    },
  });
  console.log("[programada-cron] resumo:", JSON.stringify(resumo));
  return Response.json(resumo);
}
```

Em `apps/azpetshop/vercel.json`, acrescente (8h de Brasília = 11h UTC):

```json
{
  "buildCommand": "pnpm build",
  "installCommand": "pnpm install",
  "outputDirectory": ".next",
  "crons": [{ "path": "/api/cron/compras-programadas", "schedule": "0 11 * * *" }]
}
```

- [ ] **Step 5: Typecheck e build**

Run: `pnpm --filter azpetshop exec tsc --noEmit`
Expected: sem erros.

Run: `pnpm --filter azpetshop build`
Expected: build OK, com a rota `/api/cron/compras-programadas` listada como dinâmica (ƒ).

- [ ] **Step 6: Commit**

```bash
git add packages/core/src/retail-programada-cron.ts packages/core/src/retail-programada-cron.test.ts packages/core/package.json apps/azpetshop/lib/checkout-env.ts apps/azpetshop/app/api/cron/compras-programadas/route.ts apps/azpetshop/vercel.json
git commit -m "feat(azpetshop): rotina diária reprecifica e avisa 3 dias antes da cobrança programada"
```

---

### Task 11: Página "Minha compra programada" e reenvio do link

**Files:**
- Create: `packages/core/src/retail-programada-manage.ts`
- Create: `packages/core/src/retail-programada-manage.test.ts`
- Modify: `packages/core/package.json` (export `./retail-programada-manage`)
- Create: `apps/azpetshop/app/programada/[token]/page.tsx`
- Create: `apps/azpetshop/app/programada/[token]/gerenciar.tsx`
- Create: `apps/azpetshop/app/programada/[token]/actions.ts`
- Create: `apps/azpetshop/app/programada/page.tsx`
- Create: `apps/azpetshop/app/programada/reenviar-form.tsx`
- Create: `apps/azpetshop/app/programada/actions.ts`

**Interfaces:**
- Consumes:
  - `findSubscription`, `subscriptionItems`, `recurringDelivery` e `SubRow` (Task 9);
  - `updateAsaasSubscription`, `cancelAsaasSubscription` e `createAsaasRecurringCheckout` (Task 4);
  - `addDays`, `addWeeks`, `cycleFor`, `isValidInterval`, `todayInSaoPaulo` e `buildDelivery` (Task 2);
  - `quoteShipping` e `shippingPackageFor`;
  - os e-mails da Task 9.
- Produces:

```ts
export type ProgramadaView = {
  status: string; intervalWeeks: number; nextChargeDate: string; customerName: string; entregas: number;
  items: { productId: string; name: string; qty: number }[]; canChange: boolean; canResume: boolean;
};
export type Acao =
  | { tipo: "pular" }
  | { tipo: "adiar"; semanas: 1 | 2 }
  | { tipo: "intervalo"; weeks: number }
  | { tipo: "quantidade"; productId: string; qty: number }
  | { tipo: "cancelar" };
export type ManageDeps = {
  supabase: SupabaseClient; asaas: AsaasConfig; melhorEnvio: MelhorEnvioConfig; channel: string; programada: ProgramadaConfig; siteUrl: string;
  today?: string; fetchFn?: typeof fetch;
};
export function getProgramadaView(supabase: SupabaseClient, token: string, today?: string): Promise<{ view: ProgramadaView; sub: SubRow } | null>;
export function aplicarAcao(deps: ManageDeps, token: string, acao: Acao): Promise<{ ok: true; sub: SubRow } | { ok: false; error: string }>;
export function trocarCartao(deps: ManageDeps, token: string): Promise<{ ok: true; paymentUrl: string } | { ok: false; error: string }>;
export function linksPorEmail(supabase: SupabaseClient, email: string): Promise<SubRow[]>;
```

Regras:
- **Janela de mudança:** as ações que mexem na próxima cobrança só valem até 2 dias antes dela (`next_charge_date > hoje + 1`). Isso dá margem ao Asaas. **Cancelar vale sempre.**
- **Pular:** soma um intervalo à próxima data.
- **Adiar:** soma 1 ou 2 semanas.
- **Intervalo:** vale a partir da próxima entrega (a data marcada não muda).
- **Quantidade:** `qty = 0` remove o item. Não dá para remover o último item; para parar, o cliente cancela.
- **Ordem:** quando a ação muda a data, o Asaas é atualizado primeiro. Se o Asaas falhar, nada muda no banco.

- [ ] **Step 1: Testes**

```ts
// packages/core/src/retail-programada-manage.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase } from "./test-utils/fake-supabase";
import { aplicarAcao, getProgramadaView, linksPorEmail, trocarCartao, type ManageDeps } from "./retail-programada-manage";

const ID_A = "11111111-1111-4111-8111-111111111111";
const ID_B = "22222222-2222-4222-8222-222222222222";
const cfg = { firstOrderPct: 0.35, firstOrderCap: 50, recurringPct: 0.05, intervalsWeeks: [2, 4, 6, 8], defaultWeeks: 4 };
const sub = (over: Record<string, unknown> = {}) => ({ id: "sub-1", status: "ativa", access_token: "tok", customer_name: "Maria", customer_cpf: "1", customer_email: "m@x.com", customer_whatsapp: "55", cep: "20040002", logradouro: "R", numero: "1", complemento: null, bairro: "B", cidade: "C", uf: "RJ", service_id: 1, service_name: "Correios PAC", interval_weeks: 4, next_charge_date: "2026-12-20", entregas: 1, falhas_seguidas: 0, pending_delivery: null, asaas_checkout_id: "chk", asaas_subscription_id: "sub_as_1", replacement_checkout_id: null, ...over });
const okFetch = () => vi.fn(async () => new Response(JSON.stringify({ id: "chk_n", link: "https://asaas.com/c/chk_n" }), { status: 200 })) as unknown as typeof fetch;

function deps(supabase: ManageDeps["supabase"], fetchFn: typeof fetch): ManageDeps {
  return {
    supabase, asaas: { baseUrl: "https://asaas.test", apiKey: "k", webhookToken: "w" },
    melhorEnvio: { baseUrl: "https://me.test", token: "t", userAgent: "ua", fromCep: "01001000" },
    channel: "azpetshop", programada: cfg, siteUrl: "https://www.azpetshop.com.br", today: "2026-12-12", fetchFn,
  };
}
const bodies = (f: typeof fetch) => (f as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.map(([u, i]) => ({ u, m: i.method, b: i.body ? JSON.parse(i.body as string) : null }));

beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => vi.restoreAllMocks());

describe("getProgramadaView", () => {
  it("monta a visão com nomes dos itens e as permissões", async () => {
    const { client } = fakeSupabase({
      retail_subscriptions: [{ data: sub() }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [{ id: ID_A, name: "Areia" }] }],
    });
    const r = await getProgramadaView(client, "tok", "2026-12-12");
    expect(r?.view).toEqual({ status: "ativa", intervalWeeks: 4, nextChargeDate: "2026-12-20", customerName: "Maria", entregas: 1, items: [{ productId: ID_A, name: "Areia", qty: 2 }], canChange: true, canResume: false });
  });
  it("token desconhecido devolve null", async () => {
    const { client } = fakeSupabase({ retail_subscriptions: [{ data: null }] });
    expect(await getProgramadaView(client, "x")).toBeNull();
  });
});

describe("aplicarAcao", () => {
  it("pular: soma um intervalo, atualiza o Asaas e depois o banco", async () => {
    const { client, calls } = fakeSupabase({ retail_subscriptions: [{ data: sub() }, { data: null }] });
    const f = okFetch();
    expect((await aplicarAcao(deps(client, f), "tok", { tipo: "pular" })).ok).toBe(true);
    expect(bodies(f)[0]).toEqual({ u: "https://asaas.test/v3/subscriptions/sub_as_1", m: "PUT", b: { nextDueDate: "2027-01-17", updatePendingPayments: true } });
    expect(calls.find((c) => c.table === "retail_subscriptions" && c.method === "update")!.args[0]).toMatchObject({ next_charge_date: "2027-01-17", pending_delivery: null });
  });

  it("adiar 1 semana", async () => {
    const { client, calls } = fakeSupabase({ retail_subscriptions: [{ data: sub() }, { data: null }] });
    await aplicarAcao(deps(client, okFetch()), "tok", { tipo: "adiar", semanas: 1 });
    expect(calls.find((c) => c.table === "retail_subscriptions" && c.method === "update")!.args[0]).toMatchObject({ next_charge_date: "2026-12-27" });
  });

  it("perto da cobrança, pular é recusado", async () => {
    const { client } = fakeSupabase({ retail_subscriptions: [{ data: sub({ next_charge_date: "2026-12-13" }) }] });
    const r = await aplicarAcao(deps(client, okFetch()), "tok", { tipo: "pular" });
    expect(r).toEqual({ ok: false, error: "A entrega de 13/12/2026 já está sendo preparada. Você pode mudar a partir da próxima." });
  });

  it("intervalo inválido é recusado; válido só grava", async () => {
    const { client, calls } = fakeSupabase({ retail_subscriptions: [{ data: sub() }, { data: sub() }, { data: null }] });
    expect((await aplicarAcao(deps(client, okFetch()), "tok", { tipo: "intervalo", weeks: 3 })).ok).toBe(false);
    expect((await aplicarAcao(deps(client, okFetch()), "tok", { tipo: "intervalo", weeks: 8 })).ok).toBe(true);
    expect(calls.find((c) => c.table === "retail_subscriptions" && c.method === "update")!.args[0]).toMatchObject({ interval_weeks: 8 });
  });

  it("quantidade 0 do último item é recusada", async () => {
    const { client } = fakeSupabase({ retail_subscriptions: [{ data: sub() }], retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }] });
    const r = await aplicarAcao(deps(client, okFetch()), "tok", { tipo: "quantidade", productId: ID_A, qty: 0 });
    expect(r).toEqual({ ok: false, error: "Para parar as entregas, cancele a compra programada." });
  });

  it("quantidade 0 remove um item quando há outros", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub() }, { data: null }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }, { product_id: ID_B, qty: 1 }] }, { data: null }],
    });
    expect((await aplicarAcao(deps(client, okFetch()), "tok", { tipo: "quantidade", productId: ID_A, qty: 0 })).ok).toBe(true);
    expect(calls.some((c) => c.table === "retail_subscription_items" && c.method === "delete")).toBe(true);
  });

  it("cancelar: DELETE no Asaas e status cancelada, mesmo perto da cobrança", async () => {
    const { client, calls } = fakeSupabase({ retail_subscriptions: [{ data: sub({ next_charge_date: "2026-12-13" }) }, { data: null }] });
    const f = okFetch();
    expect((await aplicarAcao(deps(client, f), "tok", { tipo: "cancelar" })).ok).toBe(true);
    expect(bodies(f)[0]).toMatchObject({ u: "https://asaas.test/v3/subscriptions/sub_as_1", m: "DELETE" });
    expect(calls.find((c) => c.table === "retail_subscriptions" && c.method === "update")!.args[0]).toMatchObject({ status: "cancelada" });
  });
});

describe("trocarCartao", () => {
  it("abre um checkout recorrente com a próxima entrega e grava como troca", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ status: "pausada" }) }, { data: null }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [{ id: ID_A, name: "Areia", stock_qty: 10, product_channel_prices: [{ channel: "azpetshop", sale_price: 50, sale_updated_at: "2026-12-01" }] }] }],
    });
    const f = vi.fn(async (url: string) =>
      url.includes("me.test")
        ? new Response(JSON.stringify([{ id: 1, name: "PAC", custom_price: "20.00", custom_delivery_time: 7, company: { name: "Correios" } }]), { status: 200 })
        : new Response(JSON.stringify({ id: "chk_n", link: "https://asaas.com/c/chk_n" }), { status: 200 }),
    ) as unknown as typeof fetch;
    expect(await trocarCartao(deps(client, f), "tok")).toEqual({ ok: true, paymentUrl: "https://asaas.com/c/chk_n" });
    const checkout = bodies(f).find((c) => c.u.includes("/v3/checkouts"))!.b;
    expect(checkout).toMatchObject({ chargeTypes: ["RECURRENT"], externalReference: "prog:sub-1:troca", subscription: { nextDueDate: "2027-01-09" } });
    expect(checkout.items[0].value).toBe(115);
    expect(calls.find((c) => c.table === "retail_subscriptions" && c.method === "update")!.args[0]).toMatchObject({ replacement_checkout_id: "chk_n" });
  });
});

describe("linksPorEmail", () => {
  it("busca ativas e pausadas pelo e-mail em minúsculas", async () => {
    const { client, calls } = fakeSupabase({ retail_subscriptions: [{ data: [sub()] }] });
    expect(await linksPorEmail(client, "M@X.com ")).toHaveLength(1);
    expect(calls.some((c) => c.method === "eq" && c.args[0] === "customer_email" && c.args[1] === "m@x.com")).toBe(true);
    expect(calls.some((c) => c.method === "in" && c.args[0] === "status")).toBe(true);
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm --filter @mypet/core test -- retail-programada-manage`
Expected: FAIL (módulo não existe).

- [ ] **Step 3: Implementar**

```ts
// packages/core/src/retail-programada-manage.ts
import type { SupabaseClient } from "@supabase/supabase-js";
import { cancelAsaasSubscription, createAsaasRecurringCheckout, updateAsaasSubscription, type AsaasConfig } from "./asaas";
import { quoteShipping, type MelhorEnvioConfig } from "./melhor-envio";
import { addDays, addWeeks, buildDelivery, cycleFor, isValidInterval, todayInSaoPaulo, type ProgramadaConfig } from "./retail-programada";
import { findSubscription, recurringDelivery, SUB_SELECT, subscriptionItems, type SubRow } from "./retail-programada-db";
import { shippingPackageFor } from "./shipping-package";

export type ProgramadaView = {
  status: string; intervalWeeks: number; nextChargeDate: string; customerName: string; entregas: number;
  items: { productId: string; name: string; qty: number }[]; canChange: boolean; canResume: boolean;
};
export type Acao =
  | { tipo: "pular" }
  | { tipo: "adiar"; semanas: 1 | 2 }
  | { tipo: "intervalo"; weeks: number }
  | { tipo: "quantidade"; productId: string; qty: number }
  | { tipo: "cancelar" };
export type ManageDeps = {
  supabase: SupabaseClient; asaas: AsaasConfig; melhorEnvio: MelhorEnvioConfig; channel: string; programada: ProgramadaConfig; siteUrl: string;
  today?: string; fetchFn?: typeof fetch;
};

const ERRO = "Não foi possível salvar agora. Tente novamente em instantes.";
const data = (iso: string) => iso.split("-").reverse().join("/");

function podeMudar(sub: SubRow, today: string): boolean {
  return sub.status === "ativa" && sub.next_charge_date > addDays(today, 1);
}

async function porToken(supabase: SupabaseClient, token: string): Promise<SubRow | null> {
  if (!token) return null;
  const r = await findSubscription(supabase, "access_token", token);
  return r.ok ? r.sub : null;
}

export async function getProgramadaView(supabase: SupabaseClient, token: string, today = todayInSaoPaulo()): Promise<{ view: ProgramadaView; sub: SubRow } | null> {
  const sub = await porToken(supabase, token);
  if (!sub) return null;
  const items = (await subscriptionItems(supabase, sub.id)) ?? [];
  const nomes = new Map<string, string>();
  if (items.length > 0) {
    const { data: rows } = await supabase.from("products").select("id, name").in("id", items.map((i) => i.product_id));
    for (const r of (rows as { id: string; name: string }[] | null) ?? []) nomes.set(r.id, r.name);
  }
  return {
    sub,
    view: {
      status: sub.status,
      intervalWeeks: sub.interval_weeks,
      nextChargeDate: sub.next_charge_date,
      customerName: sub.customer_name,
      entregas: sub.entregas,
      items: items.map((i) => ({ productId: i.product_id, name: nomes.get(i.product_id) ?? "Produto", qty: i.qty })),
      canChange: podeMudar(sub, today),
      canResume: sub.status === "pausada",
    },
  };
}

async function moverData(deps: ManageDeps, sub: SubRow, novaData: string): Promise<{ ok: true; sub: SubRow } | { ok: false; error: string }> {
  if (sub.asaas_subscription_id) {
    const r = await updateAsaasSubscription(deps.asaas, sub.asaas_subscription_id, { nextDueDate: novaData, updatePendingPayments: true }, deps.fetchFn);
    if (!r.ok) return { ok: false, error: ERRO };
  }
  const { error } = await deps.supabase
    .from("retail_subscriptions")
    .update({ next_charge_date: novaData, pending_delivery: null, updated_at: new Date().toISOString() })
    .eq("id", sub.id);
  if (error) {
    console.error("[programada] data não gravada:", error.message);
    return { ok: false, error: ERRO };
  }
  return { ok: true, sub: { ...sub, next_charge_date: novaData, pending_delivery: null } };
}

export async function aplicarAcao(deps: ManageDeps, token: string, acao: Acao): Promise<{ ok: true; sub: SubRow } | { ok: false; error: string }> {
  const sub = await porToken(deps.supabase, token);
  if (!sub) return { ok: false, error: "Link inválido ou expirado. Peça um novo link." };
  const today = deps.today ?? todayInSaoPaulo();
  const now = new Date().toISOString();

  if (acao.tipo === "cancelar") {
    if (sub.status === "cancelada") return { ok: true, sub };
    if (sub.asaas_subscription_id) {
      const r = await cancelAsaasSubscription(deps.asaas, sub.asaas_subscription_id, deps.fetchFn);
      if (!r.ok) return { ok: false, error: ERRO };
    }
    const { error } = await deps.supabase.from("retail_subscriptions").update({ status: "cancelada", canceled_at: now, updated_at: now }).eq("id", sub.id);
    if (error) {
      console.error("[programada] cancelamento não gravado:", error.message);
      return { ok: false, error: ERRO };
    }
    return { ok: true, sub: { ...sub, status: "cancelada" } };
  }

  if (!podeMudar(sub, today)) {
    if (sub.status !== "ativa") return { ok: false, error: "Esta compra programada não está ativa." };
    return { ok: false, error: `A entrega de ${data(sub.next_charge_date)} já está sendo preparada. Você pode mudar a partir da próxima.` };
  }

  if (acao.tipo === "pular") return moverData(deps, sub, addWeeks(sub.next_charge_date, sub.interval_weeks));
  if (acao.tipo === "adiar") {
    if (acao.semanas !== 1 && acao.semanas !== 2) return { ok: false, error: "Escolha adiar 1 ou 2 semanas." };
    return moverData(deps, sub, addWeeks(sub.next_charge_date, acao.semanas));
  }
  if (acao.tipo === "intervalo") {
    if (!isValidInterval(deps.programada, acao.weeks)) return { ok: false, error: "Escolha um dos intervalos oferecidos." };
    const { error } = await deps.supabase.from("retail_subscriptions").update({ interval_weeks: acao.weeks, updated_at: now }).eq("id", sub.id);
    if (error) return { ok: false, error: ERRO };
    return { ok: true, sub: { ...sub, interval_weeks: acao.weeks } };
  }

  // quantidade
  if (!Number.isInteger(acao.qty) || acao.qty < 0 || acao.qty > 999) return { ok: false, error: "Quantidade inválida." };
  const items = await subscriptionItems(deps.supabase, sub.id);
  if (!items) return { ok: false, error: ERRO };
  if (!items.some((i) => i.product_id === acao.productId)) return { ok: false, error: "Item não encontrado." };
  if (acao.qty === 0 && items.length === 1) return { ok: false, error: "Para parar as entregas, cancele a compra programada." };
  const q = deps.supabase.from("retail_subscription_items");
  const { error } =
    acao.qty === 0
      ? await q.delete().eq("subscription_id", sub.id).eq("product_id", acao.productId)
      : await q.update({ qty: acao.qty }).eq("subscription_id", sub.id).eq("product_id", acao.productId);
  if (error) return { ok: false, error: ERRO };
  await deps.supabase.from("retail_subscriptions").update({ pending_delivery: null, updated_at: now }).eq("id", sub.id);
  return { ok: true, sub: { ...sub, pending_delivery: null } };
}

/** Troca de cartão (ou retomada de pausada): a próxima entrega é cobrada agora no cartão novo e a assinatura nova substitui a antiga. */
export async function trocarCartao(deps: ManageDeps, token: string): Promise<{ ok: true; paymentUrl: string } | { ok: false; error: string }> {
  const sub = await porToken(deps.supabase, token);
  if (!sub || (sub.status !== "ativa" && sub.status !== "pausada")) return { ok: false, error: "Esta compra programada não pode receber um cartão novo." };
  const semFrete = await recurringDelivery(deps.supabase, deps.channel, deps.programada, sub.id, 0);
  if (!semFrete) return { ok: false, error: ERRO };
  if (semFrete.delivery.lines.length === 0) return { ok: false, error: "Os itens da sua compra programada estão sem estoque agora. Tente mais tarde." };
  const quote = await quoteShipping(
    deps.melhorEnvio,
    { toCep: sub.cep, pkg: shippingPackageFor(semFrete.delivery.lines), insuranceValue: semFrete.delivery.subtotal },
    deps.fetchFn,
  );
  if (!quote.ok || quote.options.length === 0) return { ok: false, error: ERRO };
  const frete = quote.options.find((o) => o.serviceId === sub.service_id) ?? [...quote.options].sort((a, b) => a.price - b.price)[0];
  const delivery = buildDelivery(semFrete.delivery.lines, deps.programada, false, frete.price);
  const today = deps.today ?? todayInSaoPaulo();

  const checkout = await createAsaasRecurringCheckout(
    deps.asaas,
    {
      reference: `prog:${sub.id}:troca`,
      firstValue: delivery.total,
      cycle: cycleFor(sub.interval_weeks),
      nextDueDate: addWeeks(today, sub.interval_weeks),
      customer: { nome: sub.customer_name, cpf: sub.customer_cpf, email: sub.customer_email, whatsapp: sub.customer_whatsapp },
      successUrl: `${deps.siteUrl}/programada/${sub.access_token}?cartao=1`,
      cancelUrl: `${deps.siteUrl}/programada/${sub.access_token}`,
      expiredUrl: `${deps.siteUrl}/programada/${sub.access_token}`,
      minutesToExpire: 60,
    },
    deps.fetchFn,
  );
  if (!checkout.ok) return checkout;
  const { error } = await deps.supabase
    .from("retail_subscriptions")
    .update({ replacement_checkout_id: checkout.checkoutId, pending_delivery: delivery, updated_at: new Date().toISOString() })
    .eq("id", sub.id);
  if (error) {
    console.error("[programada] troca de cartão não gravada:", error.message);
    return { ok: false, error: ERRO };
  }
  return { ok: true, paymentUrl: checkout.link };
}

export async function linksPorEmail(supabase: SupabaseClient, email: string): Promise<SubRow[]> {
  const e = email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return [];
  const { data, error } = await supabase.from("retail_subscriptions").select(SUB_SELECT).eq("customer_email", e).in("status", ["ativa", "pausada"]);
  if (error) {
    console.error("[programada] links não consultados:", error.message);
    return [];
  }
  return (data as unknown as SubRow[] | null) ?? [];
}
```

O checkout já grava `customer_email` em minúsculas (`parseCheckoutInput` faz `toLowerCase`), então a busca por igualdade funciona.

Em `packages/core/package.json` → `exports`: `"./retail-programada-manage": "./src/retail-programada-manage.ts",`

Run: `pnpm --filter @mypet/core test -- retail-programada-manage`
Expected: PASS.

- [ ] **Step 4: Ações e páginas do app**

Antes, leia os guias de páginas dinâmicas (`params` como Promise), server actions e `searchParams` em `apps/azpetshop/node_modules/next/dist/docs/`.

```ts
// apps/azpetshop/app/programada/[token]/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { getHubServiceClient } from "@mypet/core/supabase";
import { aplicarAcao, trocarCartao, type Acao, type ManageDeps } from "@mypet/core/retail-programada-manage";
import { clientConfig } from "@/client.config";
import { checkoutEnv } from "@/lib/checkout-env";
import { RETAIL } from "@/lib/empresa";
import { smtpMailer } from "@/lib/pedido-emails";
import { emailProgramadaCancelada, enviarProgramada, programadaParaEmail } from "@/lib/programada-emails";

const INDISPONIVEL = "Indisponível no momento. Tente novamente mais tarde.";

function deps(): ManageDeps | null {
  if (!RETAIL.programada) return null;
  try {
    const env = checkoutEnv();
    return { supabase: getHubServiceClient(), asaas: env.asaas, melhorEnvio: env.melhorEnvio, channel: clientConfig.catalogChannel, programada: RETAIL.programada, siteUrl: env.siteUrl };
  } catch (e) {
    console.error("[programada] configuração ausente:", e instanceof Error ? e.message : e);
    return null;
  }
}

export async function acaoProgramada(token: string, acao: Acao): Promise<{ ok: true } | { ok: false; error: string }> {
  const d = deps();
  if (!d) return { ok: false, error: INDISPONIVEL };
  const r = await aplicarAcao(d, token, acao);
  if (!r.ok) return r;
  if (acao.tipo === "cancelar") {
    try {
      await enviarProgramada(smtpMailer(), r.sub.customer_email, emailProgramadaCancelada(programadaParaEmail(r.sub, d.siteUrl)), "cancelamento");
    } catch (err) {
      console.error("[programada] aviso de cancelamento:", (err as Error).message);
    }
  }
  revalidatePath(`/programada/${token}`);
  return { ok: true };
}

export async function novoCartao(token: string): Promise<{ ok: true; paymentUrl: string } | { ok: false; error: string }> {
  const d = deps();
  if (!d) return { ok: false, error: INDISPONIVEL };
  return trocarCartao(d, token);
}
```

```tsx
// apps/azpetshop/app/programada/[token]/page.tsx
import Link from "next/link";
import { notFound } from "next/navigation";
import { getHubServiceClient } from "@mypet/core/supabase";
import { getProgramadaView } from "@mypet/core/retail-programada-manage";
import { getMenuCategorias } from "@/lib/arvore-server";
import { SiteNav } from "@mypet/core/components/site-nav";
import { BLOG_HREF } from "@/lib/blog-origin";
import { clientConfig } from "@/client.config";
import { RETAIL } from "@/lib/empresa";
import { Gerenciar } from "./gerenciar";

const { palette: P } = clientConfig;

export const metadata = { title: `Minha compra programada — ${clientConfig.name}`, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function ProgramadaPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ novo?: string; cartao?: string }>;
}) {
  const [{ token }, sp] = await Promise.all([params, searchParams]);
  if (!RETAIL.programada) notFound();
  const r = await getProgramadaView(getHubServiceClient(), token);
  if (!r) notFound();
  const categories = await getMenuCategorias();
  return (
    <div style={{ background: P.gray50, minHeight: "100vh", color: P.gray800 }}>
      <SiteNav categories={categories} audienceLabel={null} blogHref={BLOG_HREF} />
      <main style={{ maxWidth: 640, margin: "0 auto", padding: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 900, color: P.navy, marginBottom: 8 }}>Minha compra programada</h1>
        {sp.novo && (
          <p role="status" style={{ background: P.pinkLight, padding: 12, borderRadius: 12, marginBottom: 16 }}>
            Pagamento recebido! Você vai receber a confirmação por e-mail, com este mesmo link.
          </p>
        )}
        {sp.cartao && (
          <p role="status" style={{ background: P.pinkLight, padding: 12, borderRadius: 12, marginBottom: 16 }}>
            Cartão atualizado. Esta entrega foi cobrada e já está sendo preparada.
          </p>
        )}
        <Gerenciar token={token} view={r.view} intervals={RETAIL.programada.intervalsWeeks} />
        <p style={{ marginTop: 24, fontSize: 13 }}>
          <Link href="/politicas/compra-programada" style={{ color: P.gray600 }}>Regras da compra programada</Link>
        </p>
      </main>
    </div>
  );
}
```

```tsx
// apps/azpetshop/app/programada/[token]/gerenciar.tsx
"use client";

import { useState, useTransition } from "react";
import { intervalLabel } from "@mypet/core/retail-programada";
import type { Acao, ProgramadaView } from "@mypet/core/retail-programada-manage";
import { clientConfig } from "@/client.config";
import { acaoProgramada, novoCartao } from "./actions";

const { palette: P } = clientConfig;
const data = (iso: string) => iso.split("-").reverse().join("/");
const STATUS: Record<string, string> = { ativa: "Ativa", pausada: "Pausada", cancelada: "Cancelada", aguardando_pagamento: "Aguardando pagamento", expirada: "Não concluída" };
const botao = { padding: "10px 16px", borderRadius: 100, border: `1.5px solid ${P.gray200}`, background: P.white, fontWeight: 800, cursor: "pointer" } as const;

export function Gerenciar({ token, view, intervals }: { token: string; view: ProgramadaView; intervals: number[] }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState("");
  const [confirmarCancelamento, setConfirmarCancelamento] = useState(false);

  const executar = (acao: Acao, ok: string) =>
    start(async () => {
      setMsg("");
      const r = await acaoProgramada(token, acao);
      setMsg(r.ok ? ok : r.error);
    });

  const cartao = () =>
    start(async () => {
      setMsg("");
      const r = await novoCartao(token);
      if (r.ok) window.location.assign(r.paymentUrl);
      else setMsg(r.error);
    });

  const ativa = view.status === "ativa";
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section style={{ background: P.white, border: `1px solid ${P.gray200}`, borderRadius: 16, padding: 20 }}>
        <p><b>Situação:</b> {STATUS[view.status] ?? view.status}</p>
        {(ativa || view.status === "pausada") && <p><b>Frequência:</b> {intervalLabel(view.intervalWeeks)}</p>}
        {ativa && <p><b>Próxima cobrança:</b> {data(view.nextChargeDate)} (avisamos por e-mail 3 dias antes)</p>}
        <p><b>Entregas pagas:</b> {view.entregas}</p>
      </section>

      <section style={{ background: P.white, border: `1px solid ${P.gray200}`, borderRadius: 16, padding: 20, display: "grid", gap: 10 }}>
        <h2 style={{ fontSize: 16, fontWeight: 900, color: P.navy }}>Itens</h2>
        {view.items.map((i) => (
          <div key={i.productId} style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ flex: 1 }}>{i.name}</span>
            {view.canChange ? (
              <select
                aria-label={`Quantidade de ${i.name}`}
                value={String(i.qty)}
                disabled={pending}
                onChange={(e) => executar({ tipo: "quantidade", productId: i.productId, qty: Number(e.target.value) }, "Quantidade atualizada.")}
              >
                {view.items.length > 1 && <option value="0">Remover</option>}
                {Array.from({ length: Math.max(10, i.qty) }, (_, k) => k + 1).map((n) => (
                  <option key={n} value={String(n)}>{n}</option>
                ))}
              </select>
            ) : (
              <b>{i.qty}x</b>
            )}
          </div>
        ))}
      </section>

      {view.canChange && (
        <section style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button type="button" style={botao} disabled={pending} onClick={() => executar({ tipo: "pular" }, "Próxima entrega pulada.")}>Pular a próxima</button>
          <button type="button" style={botao} disabled={pending} onClick={() => executar({ tipo: "adiar", semanas: 1 }, "Entrega adiada 1 semana.")}>Adiar 1 semana</button>
          <button type="button" style={botao} disabled={pending} onClick={() => executar({ tipo: "adiar", semanas: 2 }, "Entrega adiada 2 semanas.")}>Adiar 2 semanas</button>
          <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
            Frequência
            <select aria-label="Frequência" value={String(view.intervalWeeks)} disabled={pending} onChange={(e) => executar({ tipo: "intervalo", weeks: Number(e.target.value) }, "Frequência atualizada. Vale a partir da próxima entrega.")}>
              {intervals.map((w) => <option key={w} value={String(w)}>{intervalLabel(w)}</option>)}
            </select>
          </label>
        </section>
      )}

      {(ativa || view.canResume) && (
        <button type="button" style={botao} disabled={pending} onClick={cartao}>
          {view.canResume ? "Retomar com um cartão novo" : "Trocar o cartão"}
        </button>
      )}
      {(ativa || view.canResume) && (
        <p style={{ fontSize: 12, color: P.gray600 }}>Ao informar um cartão novo, a próxima entrega é cobrada na hora e enviada.</p>
      )}

      {(ativa || view.status === "pausada") &&
        (confirmarCancelamento ? (
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span>Cancelar a compra programada?</span>
            <button type="button" style={{ ...botao, borderColor: P.pinkDark, color: P.pinkDark }} disabled={pending} onClick={() => executar({ tipo: "cancelar" }, "Compra programada cancelada. Nada mais será cobrado.")}>Sim, cancelar</button>
            <button type="button" style={botao} onClick={() => setConfirmarCancelamento(false)}>Voltar</button>
          </div>
        ) : (
          <button type="button" style={{ ...botao, color: P.pinkDark }} onClick={() => setConfirmarCancelamento(true)}>Cancelar compra programada</button>
        ))}

      {msg && <p role="status" style={{ fontWeight: 700, color: P.navy }}>{msg}</p>}
    </div>
  );
}
```

```ts
// apps/azpetshop/app/programada/actions.ts
"use server";

import { getHubServiceClient } from "@mypet/core/supabase";
import { linksPorEmail } from "@mypet/core/retail-programada-manage";
import { clientConfig } from "@/client.config";
import { smtpMailer } from "@/lib/pedido-emails";
import { emailLinks, enviarProgramada } from "@/lib/programada-emails";

export const MENSAGEM_REENVIO = "Se houver uma compra programada neste e-mail, enviamos o link de acesso agora.";

export async function reenviarLink(email: string): Promise<{ message: string }> {
  try {
    const subs = await linksPorEmail(getHubServiceClient(), String(email ?? ""));
    if (subs.length > 0) {
      const siteUrl = process.env.SITE_URL ?? `https://${clientConfig.domain}`;
      await enviarProgramada(
        smtpMailer(),
        subs[0].customer_email,
        emailLinks(subs[0].customer_name, subs.map((s) => ({ url: `${siteUrl}/programada/${s.access_token}`, nextChargeDate: s.next_charge_date }))),
        "reenvio",
      );
    }
  } catch (err) {
    console.error("[programada] reenvio do link falhou:", (err as Error).message);
  }
  // Mesma resposta sempre: não revela se o e-mail tem compra programada.
  return { message: MENSAGEM_REENVIO };
}
```

`MENSAGEM_REENVIO` não pode ser exportada de um arquivo `"use server"` (só funções async podem). Deixe a constante sem `export`, como `const MENSAGEM_REENVIO = ...`.

```tsx
// apps/azpetshop/app/programada/reenviar-form.tsx
"use client";

import { useState, useTransition } from "react";
import { clientConfig } from "@/client.config";
import { reenviarLink } from "./actions";

const { palette: P } = clientConfig;

export function ReenviarForm() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => setMsg((await reenviarLink(email)).message));
      }}
      style={{ display: "grid", gap: 10 }}
    >
      <label style={{ display: "grid", gap: 4, fontWeight: 700, color: P.navy }}>
        E-mail usado na compra
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" style={{ padding: "10px 12px", border: `1.5px solid ${P.gray200}`, borderRadius: 10, fontSize: 15 }} />
      </label>
      <button type="submit" disabled={pending} style={{ padding: 12, borderRadius: 100, border: "none", background: P.pink, color: "#fff", fontWeight: 800 }}>
        {pending ? "Enviando…" : "Enviar meu link"}
      </button>
      {msg && <p role="status">{msg}</p>}
    </form>
  );
}
```

```tsx
// apps/azpetshop/app/programada/page.tsx
import { getMenuCategorias } from "@/lib/arvore-server";
import { SiteNav } from "@mypet/core/components/site-nav";
import { BLOG_HREF } from "@/lib/blog-origin";
import { clientConfig } from "@/client.config";
import { ReenviarForm } from "./reenviar-form";

const { palette: P } = clientConfig;

export const metadata = { title: `Acessar minha compra programada — ${clientConfig.name}`, robots: { index: false } };

export default async function ReenviarPage() {
  const categories = await getMenuCategorias();
  return (
    <div style={{ background: P.gray50, minHeight: "100vh", color: P.gray800 }}>
      <SiteNav categories={categories} audienceLabel={null} blogHref={BLOG_HREF} />
      <main style={{ maxWidth: 480, margin: "0 auto", padding: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 900, color: P.navy, marginBottom: 8 }}>Minha compra programada</h1>
        <p style={{ marginBottom: 16 }}>Informe o e-mail da compra e enviaremos o link para gerenciar suas entregas.</p>
        <ReenviarForm />
      </main>
    </div>
  );
}
```

- [ ] **Step 5: Typecheck e build**

Run: `pnpm --filter azpetshop exec tsc --noEmit`
Expected: sem erros.

Run: `pnpm --filter azpetshop build`
Expected: OK; `/programada` e `/programada/[token]` aparecem no relatório de rotas.

- [ ] **Step 6: Commit**

```bash
git add packages/core/src/retail-programada-manage.ts packages/core/src/retail-programada-manage.test.ts packages/core/package.json apps/azpetshop/app/programada
git commit -m "feat(azpetshop): página para gerenciar a compra programada e reenvio do link"
```

---

### Task 12: Política, desconto no pedido e verificação final

**Files:**
- Modify: `apps/azpetshop/lib/politicas.ts`
- Modify: `apps/azpetshop/lib/politicas.test.ts`
- Modify: `packages/core/src/retail-orders-server.ts`
- Modify: `apps/azpetshop/lib/pedido-emails.ts`
- Modify: `apps/azpetshop/lib/pedido-emails.test.ts`
- Modify: `apps/azpetshop/app/pedido/[id]/page.tsx`
- Modify: `docs/superpowers/specs/2026-12-12-azpetshop-compra-programada-design.md` (marcar a entrega)

**Interfaces:**
- Consumes: as Tasks 2 a 11.
- Produces:
  - `RetailOrderView.discount: number`;
  - `PedidoParaEmail.discount?: number`;
  - política com slug `compra-programada`.

- [ ] **Step 1: Testes**

Em `apps/azpetshop/lib/politicas.test.ts`:

```ts
it("tem a política da compra programada com teto, CPF e cancelamento", () => {
  const p = getPolitica("compra-programada")!;
  const texto = p.secoes.flatMap((s) => s.paragrafos).join(" ");
  expect(texto).toContain("R$ 50");
  expect(texto).toContain("uma vez por CPF");
  expect(texto).toMatch(/cancelar a qualquer momento/i);
});
```

Em `apps/azpetshop/lib/pedido-emails.test.ts` (use o objeto de pedido de exemplo do arquivo; aqui ele se chama `pedido`):

```ts
it("mostra o desconto da compra programada quando houver", () => {
  const m = emailPedidoPagoCliente({ ...pedido, discount: 35 });
  expect(m.text).toMatch(/Desconto compra programada: − R\$\s*35,00/);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm --filter azpetshop test -- politicas pedido-emails`
Expected: os 2 testes novos FALHAM.

- [ ] **Step 3: Implementar**

Em `politicas.ts`:
- `export type PoliticaSlug = "troca-e-devolucao" | "privacidade" | "entrega" | "pagamento" | "compra-programada";`
- acrescente ao fim do array `POLITICAS`:

```ts
  {
    slug: "compra-programada",
    titulo: "Compra programada",
    resumo: "Como funcionam as entregas automáticas, os descontos e o cancelamento.",
    secoes: [
      {
        titulo: "Como funciona",
        paragrafos: [
          "Na compra programada você escolhe os produtos e de quanto em quanto tempo quer recebê-los (a cada 2, 4, 6 ou 8 semanas). Cobramos cada entrega automaticamente no cartão de crédito informado e enviamos o pedido.",
          "Só produtos de consumo recorrente podem ser programados. A opção aparece na página de cada produto elegível.",
        ],
      },
      {
        titulo: "Descontos",
        paragrafos: [
          "No primeiro pedido da compra programada, os itens programados têm 35% de desconto, limitado a R$ 50 por pedido. Esse desconto vale uma vez por CPF.",
          "Nas entregas seguintes, os itens programados têm 5% de desconto sobre o preço da loja no dia da cobrança. O frete é cobrado em todas as entregas.",
        ],
      },
      {
        titulo: "Aviso antes de cada cobrança",
        paragrafos: [
          "Três dias antes de cada cobrança enviamos um e-mail com os itens, o valor e o link para gerenciar. Se um preço mudar, o valor novo aparece nesse e-mail. Item sem estoque fica de fora daquela entrega; se nenhum item estiver disponível, a entrega é adiada e nada é cobrado.",
        ],
      },
      {
        titulo: "Pular, alterar ou cancelar",
        paragrafos: [
          "Não há fidelidade. Pelo link enviado por e-mail você pode pular ou adiar uma entrega, mudar a frequência e as quantidades, trocar o cartão e cancelar a qualquer momento, sem custo. Alterações na entrega já avisada podem ser feitas até 2 dias antes da cobrança.",
          `Perdeu o link? Peça um novo em ${"/programada"} ou fale conosco ${contato}.`,
        ],
      },
      {
        titulo: "Cobrança recusada",
        paragrafos: [
          "Se o cartão recusar a cobrança, avisamos por e-mail e tentamos de novo. Depois de duas recusas seguidas, a compra programada é pausada até você informar um cartão novo.",
        ],
      },
      {
        titulo: "Trocas e arrependimento",
        paragrafos: ["Cada entrega é um pedido comum e segue a política de Trocas e devoluções, inclusive o direito de arrependimento de 7 dias."],
      },
    ],
  },
```

Em `packages/core/src/retail-orders-server.ts`:
- acrescente `discount: number;` ao tipo `RetailOrderView` (logo depois de `subtotal: number;`);
- no `SELECT`, troque `subtotal, shipping_price, total,` por `subtotal, discount, shipping_price, total,`;
- no retorno de `getRetailOrderById`, acrescente `discount: num(r.discount),`.

Em `apps/azpetshop/lib/pedido-emails.ts`:
- em `pedidoParaEmail`, acrescente `discount: order.discount,`;
- em `emailPedidoPagoCliente` e em `emailPedidoPagoEquipe`, entre `itensEmTexto(p),` e a linha do frete, acrescente:

```ts
      ...(p.discount ? [`Desconto compra programada: − ${formatBRL(p.discount)}`] : []),
```

Em `apps/azpetshop/app/pedido/[id]/page.tsx`, logo antes da linha do Frete (linha 59), acrescente:

```tsx
          {order.discount > 0 && (
            <div style={{ display: "flex", justifyContent: "space-between" }}><span>Desconto compra programada</span><span>− {formatBRL(order.discount)}</span></div>
          )}
```

- [ ] **Step 4: Rodar tudo**

Run: `pnpm --filter @mypet/core test`
Expected: tudo PASS.

Run: `pnpm --filter azpetshop test`
Expected: tudo PASS, exceto as 7 falhas antigas de `checkout-form.test.tsx`.

Run: `pnpm --filter azpetshop exec tsc --noEmit && pnpm --filter azpetshop build`
Expected: sem erros.

Run: `pnpm test`
Expected: as suítes dos outros apps (zemann, distribuidorapetshop) continuam verdes, porque o core só mudou de forma opt-in.

- [ ] **Step 5: Ponta a ponta no sandbox (manual, com o Fábio)**

1. Ambiente de preview com as variáveis abaixo:
   - `ASAAS_BASE_URL=https://api-sandbox.asaas.com`, `ASAAS_API_KEY` (sandbox) e `ASAAS_WEBHOOK_TOKEN`;
   - `MELHOR_ENVIO_*` (sandbox), `LOJA_CEP_ORIGEM`, `SMTP_*`, `PEDIDOS_EMAIL_EQUIPE` e `CRON_SECRET`;
   - `checkout` em `"ambos"` só no preview.
2. Webhook do sandbox apontando para `<preview>/api/webhooks/asaas`, com os eventos `CHECKOUT_*`, `SUBSCRIPTION_CREATED`, `PAYMENT_CONFIRMED`, `PAYMENT_OVERDUE`, `PAYMENT_CREDIT_CARD_CAPTURE_REFUSED` e `PAYMENT_REPROVED_BY_RISK_ANALYSIS`.
3. Na página de uma areia de gato: compra programada pré-selecionada → adicionar → carrinho → checkout → pagar com o cartão de teste.
   Conferir no banco:
   - assinatura `ativa`;
   - pedido com `subscription_cycle = 1` e desconto de 35% com teto;
   - CPF gravado em `retail_first_order_discounts`;
   - e-mail de confirmação com o link.
4. Na página `/programada/<token>`: pular, adiar 1 semana, trocar a frequência e mudar a quantidade, conferindo no Asaas que a próxima data mudou.
5. Forçar a rotina: definir `next_charge_date = hoje + 3` no banco e chamar `curl -H "Authorization: Bearer $CRON_SECRET" <preview>/api/cron/compras-programadas`.
   Expected: `{"avisadas":1,...}`, valor atualizado no Asaas e e-mail de aviso.
6. Cancelar pela página. Conferir que a assinatura sumiu no Asaas e que chegou o e-mail.

- [ ] **Step 6: Marcar a entrega na spec e fazer o commit**

No fim da spec, acrescente uma seção `## Implementação` com a data, a lista de commits (`git log --oneline` desde o commit da spec) e o que ficou pendente para produção:
- migration aplicada no `hub_catalogo`;
- `CRON_SECRET` na Vercel;
- eventos novos no webhook de produção;
- checkout em `ambos` (frente "Checkout online AZ Pet Shop").

```bash
git add apps/azpetshop/lib/politicas.ts apps/azpetshop/lib/politicas.test.ts packages/core/src/retail-orders-server.ts apps/azpetshop/lib/pedido-emails.ts apps/azpetshop/lib/pedido-emails.test.ts "apps/azpetshop/app/pedido/[id]/page.tsx" docs/superpowers/specs/2026-12-12-azpetshop-compra-programada-design.md
git commit -m "feat(azpetshop): política e desconto da compra programada no pedido; registro da entrega"
```

- [ ] **Step 7: Atualizar a frente no Obsidian**

Em `C:\Users\My Pet\OneDrive\Documentos\Obsidian Vault\Frentes\mypet-landing\Compra programada AZ Pet Shop.md`:
- `status: aguardando`;
- `espera: acao`;
- `bloqueio:` migration em produção + `CRON_SECRET` + eventos no webhook + frente do checkout online no ar;
- `proximo_passo`;
- uma entrada nova no `## Diário` com os commits.
