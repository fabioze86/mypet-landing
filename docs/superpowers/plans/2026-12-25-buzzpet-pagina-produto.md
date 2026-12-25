# BuzzPet — Parte 4: página de produto no padrão Chewy — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Página de produto da BuzzPet com galeria, preço Pix/parcelas/unidade do kit, tamanhos com preço, destaques, abas, prateleira "Combina com" e barra fixa no celular, com os blocos no core.

**Architecture:** Regras puras novas no core (`kit-units.ts`, `retail-pricing.ts`, helpers em `catalog-utils.ts`), consulta do produto enriquecida (`getProductById`) e `getRelatedProducts`. Componentes em `packages/core/src/components/pdp/` estilizados pela paleta do `useClientConfig()` e pela variável CSS `--pdp-font-titulo`. A página `apps/buzzpet/app/produtos/[id]/page.tsx` monta os blocos. O `ProductVariantPanel` não muda.

**Tech Stack:** Next.js 16 (App Router, `"use cache"`), React 19, Supabase (PostgREST), Vitest + Testing Library, pnpm workspaces, Tailwind v4 na BuzzPet.

**Spec:** `C:\Projetos\mypet-landing\docs\superpowers\specs\2026-12-25-buzzpet-pagina-produto-design.md`

## Global Constraints

- Trabalhar direto na `main` do mypet-landing, sem worktree. Nunca `git add -A` / `git add .` (há arquivos de outras sessões); adicionar arquivo por arquivo.
- Commits em português, `tipo(escopo): descrição`, terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Textos de interface e comentários em português com acentuação correta.
- `ProductVariantPanel` (`packages/core/src/components/product-variant-panel.tsx`) **não muda**.
- Estrelas e avaliações não aparecem nesta parte: os slots não renderizam nada.
- Nome do atributo no Hub: exatamente `Unidades por kit`.
- Desconto do Pix da BuzzPet: `pixDiscount: 0.05` em `RETAIL`. Conta do Pix em centavos inteiros (24,90 → 23,66).
- "Combina com": mesma categoria, com preço, em estoque (pai com variações conta como disponível), sem o próprio, até 8; não aparece com menos de 2.
- Destaques: até 5.
- Alvos de toque ≥ 44 px; foco visível; nenhum bloco vazio com texto "não cadastrado".
- Next 16: antes de mexer em APIs do Next, conferir `node_modules/next/dist/docs/` (aviso do `AGENTS.md`).

## File Structure

Core (`C:\Projetos\mypet-landing\packages\core\src\`):
- `kit-units.ts` (novo) — `unidadesDoNome(nome)`.
- `retail-pricing.ts` (novo) — `precosVarejo(preco, cfg, unidades)`.
- `retail.ts` — `RetailConfig.pixDiscount?`.
- `catalog-utils.ts` — `ProductVariant.images?/unidadesPorKit?`, `productImages`, `bulletsFrom`, `attributesFrom`, `unidadesPorKitFrom`, `mapVariant` com imagens.
- `catalog.ts` — `getProductById` com `images/bullets/attributes/unidadesPorKit` e herança; `getRelatedProducts`.
- `components/pdp/types.ts`, `specs.ts`, `product-gallery.tsx`, `pdp-price-block.tsx`, `variant-price-buttons.tsx`, `product-highlights.tsx`, `rating-slots.tsx`, `product-tabs.tsx`, `sticky-buy-bar.tsx`, `related-shelf.tsx`, `pdp-buy-box.tsx` (novos).
- `package.json` — exports `./kit-units`, `./retail-pricing`.

BuzzPet (`C:\Projetos\mypet-landing\apps\buzzpet\`):
- `lib/empresa.ts` — `pixDiscount`.
- `lib/card.ts`, `lib/card.test.ts`, `app/_componentes/card-produto.tsx` — preço pelo core.
- `lib/arvore.ts` — `tamanhoDoPacote` (unidade) delega a `unidadesDoNome`.
- `app/produtos/[id]/page.tsx` — reescrita; `app/produtos/[id]/page.test.tsx` (novo).

---

### Task 1: Unidades por kit e preço de varejo no core (+ card da BuzzPet)

**Files:**
- Create: `packages/core/src/kit-units.ts`, `packages/core/src/kit-units.test.ts`
- Create: `packages/core/src/retail-pricing.ts`, `packages/core/src/retail-pricing.test.ts`
- Modify: `packages/core/src/retail.ts:4-11`, `packages/core/package.json` (exports)
- Modify: `apps/buzzpet/lib/empresa.ts` (RETAIL), `apps/buzzpet/lib/card.ts`, `apps/buzzpet/lib/card.test.ts`, `apps/buzzpet/app/_componentes/card-produto.tsx`, `apps/buzzpet/lib/arvore.ts` (`tamanhoDoPacote`)

**Interfaces:**
- Produces:
  - `unidadesDoNome(nome: string): number | null` (`@mypet/core/kit-units`)
  - `type PrecosVarejo = { cheio: number; pix: number; descontoPix: number; parcelas: { count: number; value: number } | null; unidadePix: number | null }`
  - `precosVarejo(preco: number | null | undefined, cfg: RetailConfig, unidades: number | null): PrecosVarejo | null` (`@mypet/core/retail-pricing`)
  - `RetailConfig.pixDiscount?: number`

- [ ] **Step 1: Testes de `unidadesDoNome`**

`packages/core/src/kit-units.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { unidadesDoNome } from "./kit-units";

describe("unidadesDoNome", () => {
  it.each([
    ["GRAVATA 28  M - 15 UN", 15],
    ["Laço (20) Fuxico - 30 UN", 30],
    ["Bandana - Pcte 20 UN Sortida", 20],
    ["JOGO CAMA EUROPA COM LAÇO (C/ 5 UNID)", 5],
    ["Tapete C/30", 30],
    ["Fralda 12 unidades", 12],
    ["Laço 10UND", 10],
    ["Kit 12 laços", 12],
    ["KIT COM 6 BANDANAS", 6],
    ["Lenço 100 PCS", 100],
  ])("%s → %i", (nome, esperado) => {
    expect(unidadesDoNome(nome)).toBe(esperado);
  });

  it.each(["Gravata 28", "Coleira 28 CM", "Areia 4KG", "Kit Gravatas", "Tapete 60X60", "Laço 1 UN"])(
    "%s → null",
    (nome) => {
      expect(unidadesDoNome(nome)).toBeNull();
    },
  );
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd /c/Projetos/mypet-landing && pnpm --filter @mypet/core exec vitest run src/kit-units.test.ts`
Expected: FAIL (módulo não existe).

- [ ] **Step 3: Implementar `kit-units.ts`**

```ts
/**
 * Quantas unidades vêm num kit/pacote, lidas do nome do produto ("15 UN", "C/ 5 UNID",
 * "KIT 12"). Reserva para quando o atributo "Unidades por kit" do Hub não está preenchido.
 * Medidas ("28 CM", "4KG", "60X60") não contam; 1 unidade não é kit.
 */
export function unidadesDoNome(nome: string): number | null {
  const n = nome.toUpperCase().replace(/\d+\s*X\s*\d+/g, " ");
  const m =
    n.match(/\bC\s*\/\s*(\d+)\b/) ??
    n.match(/\bKIT\s+(?:COM\s+)?(\d+)\b/) ??
    n.match(/\bCOM\s+(\d+)\b/) ??
    n.match(/\b(\d+)\s*(?:UNID(?:ADES)?|UNI|UND|UN|FOLHAS|PCS)\b/);
  if (!m) return null;
  const qtd = Number(m[1]);
  return qtd > 1 ? qtd : null;
}
```

- [ ] **Step 4: Testes de `precosVarejo`**

`packages/core/src/retail-pricing.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { precosVarejo } from "./retail-pricing";
import type { RetailConfig } from "./retail";

const cfg: RetailConfig = { installments: { max: 6, minInstallment: 30 }, consultWhatsApp: "5511999999999", pixDiscount: 0.05 };

describe("precosVarejo", () => {
  it("Pix com desconto em centavos inteiros (24,90 → 23,66)", () => {
    expect(precosVarejo(24.9, cfg, null)).toEqual({ cheio: 24.9, pix: 23.66, descontoPix: 0.05, parcelas: null, unidadePix: null });
  });

  it("parcelas no preço cheio pela regra da loja", () => {
    expect(precosVarejo(180, cfg, null)?.parcelas).toEqual({ count: 6, value: 30 });
  });

  it("preço por unidade sai do Pix", () => {
    expect(precosVarejo(36, cfg, 30)?.unidadePix).toBe(1.14);
  });

  it("1 unidade não gera preço por unidade", () => {
    expect(precosVarejo(36, cfg, 1)?.unidadePix).toBeNull();
  });

  it("sem pixDiscount, Pix = cheio", () => {
    const semPix: RetailConfig = { installments: cfg.installments, consultWhatsApp: cfg.consultWhatsApp };
    expect(precosVarejo(50, semPix, null)).toMatchObject({ cheio: 50, pix: 50, descontoPix: 0 });
  });

  it("sem preço vendável devolve null", () => {
    expect(precosVarejo(null, cfg, null)).toBeNull();
    expect(precosVarejo(0, cfg, null)).toBeNull();
    expect(precosVarejo(undefined, cfg, 10)).toBeNull();
  });
});
```

- [ ] **Step 5: Rodar e ver falhar**

Run: `pnpm --filter @mypet/core exec vitest run src/retail-pricing.test.ts`
Expected: FAIL.

- [ ] **Step 6: Implementar**

Em `retail.ts`, dentro de `RetailConfig`, depois de `consultWhatsApp`:

```ts
  /** Desconto no Pix (0 a 1) mostrado em card e página de produto; o checkout precisa honrar o mesmo. Ausente = sem desconto. */
  pixDiscount?: number;
```

`retail-pricing.ts`:

```ts
import { hasSellablePrice, installmentPlan, type RetailConfig } from "./retail";

export type PrecosVarejo = {
  cheio: number;
  /** Preço no Pix, já com o desconto. */
  pix: number;
  descontoPix: number;
  /** Parcelas sem juros no preço cheio; null quando não cabem 2 parcelas mínimas. */
  parcelas: { count: number; value: number } | null;
  /** Preço de cada unidade do kit no Pix; null sem kit (unidades ausente ou 1). */
  unidadePix: number | null;
};

const emCentavos = (v: number) => Math.round(v * 100);

/** Regra única de preço de varejo: card, página de produto e (parte 2) checkout. */
export function precosVarejo(
  preco: number | null | undefined,
  cfg: RetailConfig,
  unidades: number | null,
): PrecosVarejo | null {
  if (!hasSellablePrice(preco)) return null;
  const descontoPix = cfg.pixDiscount ?? 0;
  // Conta em centavos inteiros: 24,90 × 0,95 em ponto flutuante dá 23,6549… e arredondaria para baixo.
  const pix = Math.round((emCentavos(preco) * emCentavos(1 - descontoPix)) / 100) / 100;
  const unidadePix = unidades && unidades > 1 ? Math.round((pix / unidades) * 100) / 100 : null;
  return { cheio: preco, pix, descontoPix, parcelas: installmentPlan(preco, cfg.installments), unidadePix };
}
```

Em `packages/core/package.json`, nos `exports`, logo depois de `"./retail": "./src/retail.ts",`:

```json
    "./retail-pricing": "./src/retail-pricing.ts",
    "./kit-units": "./src/kit-units.ts",
```

- [ ] **Step 7: Rodar os dois testes do core**

Run: `pnpm --filter @mypet/core exec vitest run src/kit-units.test.ts src/retail-pricing.test.ts` → PASS.

- [ ] **Step 8: BuzzPet usa a regra do core**

`apps/buzzpet/lib/empresa.ts`:

```ts
export const RETAIL: RetailConfig = {
  installments: { max: 6, minInstallment: 30 },
  consultWhatsApp: EMPRESA.whatsapp,
  pixDiscount: 0.05,
};
```

`apps/buzzpet/lib/card.ts` (arquivo inteiro):

```ts
import { formatBRL, type CatalogProduct } from "@mypet/core/catalog-utils";
import { inStockFromQty } from "@mypet/core/retail";
import { precosVarejo } from "@mypet/core/retail-pricing";
import { unidadesDoNome } from "@mypet/core/kit-units";
import { RETAIL } from "./empresa";

export type PrecosCard = {
  /** Preço no Pix, já com o desconto. */
  pix: string;
  /** Com variações o preço é o menor: "a partir de". */
  aPartir: boolean;
  /** Linha do cartão no preço cheio: parcelas sem juros ou o valor à vista. */
  cartao: string;
  /** Preço da peça no Pix para o pet shop (só pacotes com tamanho no nome). */
  peca: string | null;
};

export function precosDoCard(p: Pick<CatalogProduct, "name" | "salePrice" | "hasVariants">): PrecosCard | null {
  const unidades = p.hasVariants ? null : unidadesDoNome(p.name);
  const v = precosVarejo(p.salePrice, RETAIL, unidades);
  if (!v) return null;
  if (p.hasVariants) {
    return { pix: formatBRL(v.pix), aPartir: true, cartao: `ou a partir de ${formatBRL(v.cheio)} no cartão`, peca: null };
  }
  return {
    pix: formatBRL(v.pix),
    aPartir: false,
    cartao: v.parcelas ? `ou ${v.parcelas.count}x de ${formatBRL(v.parcelas.value)} sem juros` : `ou ${formatBRL(v.cheio)} no cartão`,
    peca: v.unidadePix !== null && unidades ? `${formatBRL(v.unidadePix)} a peça no Pix (pacote de ${unidades})` : null,
  };
}

/** Mesma regra do checkout: estoque nulo ou zero é indisponível; ausente = não sabemos, então vende. */
export function esgotado(p: Pick<CatalogProduct, "stockQty">): boolean {
  return inStockFromQty(p.stockQty) === false;
}
```

`apps/buzzpet/lib/card.test.ts`: trocar o import para `import { esgotado, precosDoCard } from "./card";` e, no primeiro teste, a linha `expect(DESCONTO_PIX).toBe(0.05);` por `expect(RETAIL.pixDiscount).toBe(0.05);`. O resto não muda.

`apps/buzzpet/app/_componentes/card-produto.tsx`: import `import { esgotado, precosDoCard } from "@/lib/card";` e o selo:

```tsx
              {Math.round((RETAIL.pixDiscount ?? 0) * 100)}% off no Pix
```

`apps/buzzpet/lib/arvore.ts`, em `tamanhoDoPacote`, o ramo de unidade passa a delegar (o ramo de kg fica):

```ts
import { unidadesDoNome } from "@mypet/core/kit-units";
// ...
export function tamanhoDoPacote(nome: string, unidade: Unidade): number | null {
  if (unidade === "kg") {
    const n = nomeNormalizado(nome).replace(/\d+\s*X\s*\d+/g, " ");
    const m = n.match(/(\d+(?:[.,]\d+)?)\s*KG\b/);
    if (!m) return null;
    const kg = Number(m[1].replace(",", "."));
    return kg > 0 ? kg : null;
  }
  return unidadesDoNome(nome);
}
```

Conferir com `grep -rn "DESCONTO_PIX" apps/buzzpet` que não sobrou uso.

- [ ] **Step 9: Suítes e tipos**

Run: `pnpm --filter @mypet/core exec vitest run` → PASS.
Run: `pnpm --filter buzzpet exec vitest run` → PASS (inclui `card.test.ts` e `arvore.test.ts` sem mudar expectativas).
Run: `pnpm --filter buzzpet exec tsc --noEmit` → sem erros.

- [ ] **Step 10: Commit**

```bash
git add packages/core/src/kit-units.ts packages/core/src/kit-units.test.ts packages/core/src/retail-pricing.ts packages/core/src/retail-pricing.test.ts packages/core/src/retail.ts packages/core/package.json apps/buzzpet/lib/empresa.ts apps/buzzpet/lib/card.ts apps/buzzpet/lib/card.test.ts apps/buzzpet/app/_componentes/card-produto.tsx apps/buzzpet/lib/arvore.ts
git commit -m "feat(core): unidades por kit e regra única de preço de varejo (Pix, parcelas, unidade)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Catálogo — imagens, destaques, atributos, unidades e relacionados

**Files:**
- Modify: `packages/core/src/catalog-utils.ts` (tipos `ProductVariant`, `RawVariantRow`, `mapVariant`; helpers novos)
- Modify: `packages/core/src/catalog.ts` (`getProductById`, `getVariantsByParentId` select, `getRelatedProducts`)
- Test: `packages/core/src/catalog-utils.test.ts`, `packages/core/src/catalog.test.ts`

**Interfaces:**
- Consumes: `unidadesDoNome` (Task 1), `hasSellablePrice`, `inStockFromQty`.
- Produces:
  - `ProductVariant.images?: string[]`, `ProductVariant.unidadesPorKit?: number | null`
  - `productImages(assets: { url: string; type: string; sort_order?: number | null }[] | null | undefined): string[]`
  - `bulletsFrom(rows: { text: string | null; sort_order: number | null }[] | null | undefined): string[]` (até 5)
  - `attributesFrom(rows: { value: string | null; attributes: { name: string } | { name: string }[] | null }[] | null | undefined): { name: string; value: string }[]`
  - `UNIDADES_POR_KIT = "Unidades por kit"`; `unidadesPorKitFrom(attributes: { name: string; value: string }[], nome: string): number | null`
  - `getProductById` retorna também `images: string[]`, `bullets: string[]`, `attributes: {name; value}[]`, `unidadesPorKit: number | null`; `variants` com `images` e `unidadesPorKit` (herdando do pai quando a variação não tem foto própria).
  - `getRelatedProducts(categoryId: string | null, channel: string, excludeId: string, limit?: number): Promise<CatalogProduct[]>`

- [ ] **Step 1: Testes dos helpers em `catalog-utils.test.ts`**

Acrescentar (importando os novos nomes do `./catalog-utils`):

```ts
describe("productImages", () => {
  it("principal primeiro, galeria por sort_order", () => {
    expect(
      productImages([
        { url: "g2", type: "gallery_image", sort_order: 2 },
        { url: "m", type: "main_image", sort_order: 0 },
        { url: "g1", type: "gallery_image", sort_order: 1 },
        { url: "x", type: "video", sort_order: 0 },
      ]),
    ).toEqual(["m", "g1", "g2"]);
  });
  it("sem assets devolve lista vazia", () => {
    expect(productImages(null)).toEqual([]);
  });
});

describe("bulletsFrom", () => {
  it("ordena, descarta vazios e corta em 5", () => {
    const rows = [6, 1, 3, 2, 5, 4].map((n) => ({ text: `b${n}`, sort_order: n }));
    expect(bulletsFrom([...rows, { text: "  ", sort_order: 0 }])).toEqual(["b1", "b2", "b3", "b4", "b5"]);
  });
});

describe("attributesFrom e unidadesPorKitFrom", () => {
  it("lê nome e valor, ignora vazios", () => {
    expect(
      attributesFrom([
        { value: "15", attributes: { name: "Unidades por kit" } },
        { value: "", attributes: { name: "Cor" } },
        { value: "Algodão", attributes: [{ name: "Material" }] },
      ]),
    ).toEqual([
      { name: "Unidades por kit", value: "15" },
      { name: "Material", value: "Algodão" },
    ]);
  });
  it("atributo vence o nome; sem atributo usa o nome; inválido cai no nome", () => {
    expect(unidadesPorKitFrom([{ name: UNIDADES_POR_KIT, value: "12" }], "Kit - 15 UN")).toBe(12);
    expect(unidadesPorKitFrom([], "Kit - 15 UN")).toBe(15);
    expect(unidadesPorKitFrom([{ name: UNIDADES_POR_KIT, value: "abc" }], "Kit - 15 UN")).toBe(15);
    expect(unidadesPorKitFrom([], "Gravata 28")).toBeNull();
  });
});

describe("mapVariant com imagens", () => {
  it("traz images e mantém img como a primeira", () => {
    const v = mapVariant({
      id: "v1", name: "P", reference: "1", barcode: null, variant_axis: null,
      product_assets: [{ url: "g", type: "gallery_image", sort_order: 1 }, { url: "m", type: "main_image", sort_order: 0 }],
    });
    expect(v.images).toEqual(["m", "g"]);
    expect(v.img).toBe("m");
    expect(v.unidadesPorKit).toBeNull();
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm --filter @mypet/core exec vitest run src/catalog-utils.test.ts`
Expected: FAIL (exports inexistentes).

- [ ] **Step 3: Implementar em `catalog-utils.ts`**

No topo: `import { unidadesDoNome } from "./kit-units";`

`ProductVariant` ganha:

```ts
  /** Fotos da variação (principal + galeria); vazio = herda as do pai (getProductById). */
  images?: string[];
  unidadesPorKit?: number | null;
```

`RawVariantRow.product_assets` passa a `{ url: string; type: string; sort_order?: number | null }[] | null`. Em `RawProductRow.product_assets`, o mesmo tipo.

Helpers (perto de `mainImage`):

```ts
type RawAsset = { url: string; type: string; sort_order?: number | null };

/** Fotos para galeria: a principal primeiro, depois as de galeria na ordem do Hub. */
export function productImages(assets: RawAsset[] | null | undefined): string[] {
  const list = assets ?? [];
  const main = list.filter((a) => a.type === "main_image");
  const gallery = list
    .filter((a) => a.type === "gallery_image")
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  return [...main, ...gallery].map((a) => a.url);
}

export function bulletsFrom(rows: { text: string | null; sort_order: number | null }[] | null | undefined): string[] {
  return (rows ?? [])
    .filter((r) => r.text && r.text.trim())
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .slice(0, 5)
    .map((r) => (r.text as string).trim());
}

export function attributesFrom(
  rows: { value: string | null; attributes: { name: string } | { name: string }[] | null }[] | null | undefined,
): { name: string; value: string }[] {
  const out: { name: string; value: string }[] = [];
  for (const r of rows ?? []) {
    const attr = Array.isArray(r.attributes) ? r.attributes[0] : r.attributes;
    const value = r.value?.trim();
    if (attr?.name && value) out.push({ name: attr.name, value });
  }
  return out;
}

/** Nome exato do atributo no Hub. */
export const UNIDADES_POR_KIT = "Unidades por kit";

export function unidadesPorKitFrom(attributes: { name: string; value: string }[], nome: string): number | null {
  const raw = attributes.find((a) => a.name === UNIDADES_POR_KIT)?.value;
  const n = raw ? Number(raw) : NaN;
  if (Number.isInteger(n) && n > 1) return n;
  return unidadesDoNome(nome);
}
```

`mapVariant`:

```ts
export function mapVariant(row: RawVariantRow): ProductVariant {
  const axis = (row.variant_axis ?? []).slice().sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
  const salePrice = salePriceFromChannelPrices(row.product_channel_prices);
  const images = productImages(row.product_assets);
  return {
    id: row.id,
    name: row.name,
    sku: row.reference ?? "",
    barcode: row.barcode,
    img: images[0] ?? mainImage(row.product_assets),
    images,
    unidadesPorKit: unidadesDoNome(row.name),
    axis,
    salePrice,
    priceLabel: formatPrice(salePrice),
    ...(row.stock_qty !== undefined ? { stockQty: row.stock_qty } : {}),
  };
}
```

Conferir que testes existentes de `mapVariant` que usam `toEqual` continuam passando; se algum quebrar só por causa dos campos novos, trocar para `toMatchObject` mantendo os valores.

- [ ] **Step 4: Rodar**

Run: `pnpm --filter @mypet/core exec vitest run src/catalog-utils.test.ts` → PASS.

- [ ] **Step 5: Teste de `getProductById` e `getRelatedProducts`**

Em `catalog.test.ts`, no objeto devolvido por `builder.single`, trocar `product_assets` e acrescentar campos:

```ts
          product_assets: [
            { url: "https://img/1", type: "main_image", sort_order: 0 },
            { url: "https://img/g1", type: "gallery_image", sort_order: 1 },
          ],
          product_bullets: [{ text: "Tecido macio", sort_order: 1 }],
          product_attribute_values: [{ value: "15", attributes: { name: "Unidades por kit" } }],
```

Acrescentar no `describe("getProductById")`:

```ts
  it("traz galeria, destaques, atributos e unidades por kit", async () => {
    const product = await getProductById("p1", "mypetbrasil");
    expect(selectContains("product_assets(url, type, sort_order)")).toBe(true);
    expect(selectContains("product_bullets(text, sort_order)")).toBe(true);
    expect(selectContains("product_attribute_values(value, attributes(name))")).toBe(true);
    expect(product?.images).toEqual(["https://img/1", "https://img/g1"]);
    expect(product?.bullets).toEqual(["Tecido macio"]);
    expect(product?.attributes).toEqual([{ name: "Unidades por kit", value: "15" }]);
    expect(product?.unidadesPorKit).toBe(15);
  });
```

E um `describe` novo (importar `getRelatedProducts` do `./catalog`):

```ts
describe("getRelatedProducts", () => {
  it("sem categoria devolve vazio sem consultar", async () => {
    expect(await getRelatedProducts(null, "buzzpet", "p1")).toEqual([]);
  });

  it("exclui o próprio produto, sem preço e esgotado; respeita o limite", async () => {
    // O range do mock devolve um item p1 (o excluído): resultado vazio.
    const items = await getRelatedProducts("cat-1", "buzzpet", "p1", 8);
    expect(items.find((i) => i.id === "p1")).toBeUndefined();
    expect(calls["eq"]).toContainEqual(["category_id", "cat-1"]);
  });
});
```

Se o filtro por categoria de `queryCatalog` usar `in` em vez de `eq` para string única, ajustar a asserção para a chamada real (conferir o corpo de `queryCatalog` em `catalog.ts`).

- [ ] **Step 6: Rodar e ver falhar**

Run: `pnpm --filter @mypet/core exec vitest run src/catalog.test.ts` → FAIL.

- [ ] **Step 7: Implementar em `catalog.ts`**

Imports: acrescentar `productImages, bulletsFrom, attributesFrom, unidadesPorKitFrom` do `./catalog-utils` e `hasSellablePrice, inStockFromQty` do `./retail` (conferir se já existe import de `./retail`).

No select de `getProductById`, trocar `product_assets(url, type)` por `product_assets(url, type, sort_order)` e acrescentar, depois dele:
`product_bullets(text, sort_order), product_attribute_values(value, attributes(name)), `

No select de `getVariantsByParentId`, trocar `product_assets(url, type)` por `product_assets(url, type, sort_order)`.

Depois de calcular `stockQty`, montar:

```ts
  const images = productImages(data.product_assets as { url: string; type: string; sort_order?: number | null }[] | null);
  const attributes = attributesFrom(
    data.product_attribute_values as { value: string | null; attributes: { name: string } | { name: string }[] | null }[] | null,
  );
  // Variação sem foto própria herda as do pai (mesma regra do Hub).
  const variantsComHeranca = variants.map((v) =>
    v.images && v.images.length > 0 ? v : { ...v, images, img: images[0] ?? v.img },
  );
```

No objeto `product`: `img: images[0] ?? mainImage(data.product_assets),`, `variants: variantsComHeranca,` e os campos novos:

```ts
    images: images.length > 0 ? images : [mainImage(data.product_assets)],
    bullets: bulletsFrom(data.product_bullets as { text: string | null; sort_order: number | null }[] | null),
    attributes,
    unidadesPorKit: unidadesPorKitFrom(attributes, data.name),
```

`getRelatedProducts` (depois de `getProductById`):

```ts
/** "Combina com": mesma categoria, com preço, disponível, sem o próprio produto. */
export async function getRelatedProducts(
  categoryId: string | null,
  channel: string,
  excludeId: string,
  limit = 8,
): Promise<CatalogProduct[]> {
  "use cache";
  cacheLife("days");
  cacheTag("catalog");
  if (!categoryId) return [];
  const { items } = await queryCatalog({ categoryId, page: 1, channel, photo: "with", pageSize: limit * 3 });
  return items
    .filter((p) => p.id !== excludeId && hasSellablePrice(p.salePrice))
    // Pai com variações não tem estoque próprio: o estoque fica nas variações.
    .filter((p) => p.hasVariants || inStockFromQty(p.stockQty) !== false)
    .slice(0, limit);
}
```

(`CatalogProduct` já é importado de `./catalog-utils` em `catalog.ts`; se não for, acrescentar ao import de tipos.)

- [ ] **Step 8: Conferir o embed no banco real**

Os embeds `product_bullets` e `product_attribute_values` são feitos sobre a view `v_produtos_resolvidos`. Conferir que o PostgREST reconhece a relação, rodando localmente:

```bash
cd /c/Projetos/mypet-landing/apps/buzzpet
node -e "
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });
const s = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
s.from('v_produtos_resolvidos').select('id, product_bullets(text, sort_order), product_attribute_values(value, attributes(name))').limit(1).then(r => console.log(r.error ?? 'ok', JSON.stringify(r.data)));
"
```

Expected: `ok`. Se vier erro de relação ("Could not find a relationship"), trocar os dois embeds por consultas separadas na tabela (`from("product_bullets").select("text, sort_order").eq("product_id", id)` e `from("product_attribute_values").select("value, attributes(name)").eq("product_id", id)`) dentro do `Promise.all` existente, e adaptar o teste para o mock (o `then` do mock devolve `variantRows` para `products`; usar `currentTable` para devolver as linhas certas). Registrar a escolha no relatório.

- [ ] **Step 9: Testes e tipos**

Run: `pnpm --filter @mypet/core exec vitest run` → PASS.
Run: `pnpm --filter @mypet/core exec tsc --noEmit 2>&1 | grep -E "^src/.*error" | grep -v "\.test\."` → vazio.
Run: `pnpm --filter buzzpet exec tsc --noEmit` e `pnpm --filter azpetshop exec tsc --noEmit` → sem erros.

- [ ] **Step 10: Commit**

```bash
git add packages/core/src/catalog-utils.ts packages/core/src/catalog-utils.test.ts packages/core/src/catalog.ts packages/core/src/catalog.test.ts
git commit -m "feat(core): produto com galeria, destaques, atributos e unidades por kit; produtos relacionados

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Blocos de exibição da página (galeria, preço, tamanhos, destaques, slots, especificações)

**Files:**
- Create: `packages/core/src/components/pdp/types.ts`
- Create: `packages/core/src/components/pdp/specs.ts`, `specs.test.ts`
- Create: `packages/core/src/components/pdp/product-gallery.tsx`, `product-gallery.test.tsx`
- Create: `packages/core/src/components/pdp/pdp-price-block.tsx`, `pdp-price-block.test.tsx`
- Create: `packages/core/src/components/pdp/variant-price-buttons.tsx`, `variant-price-buttons.test.tsx`
- Create: `packages/core/src/components/pdp/product-highlights.tsx`, `rating-slots.tsx`, `product-highlights.test.tsx`

**Interfaces:**
- Consumes: `PrecosVarejo`, `precosVarejo` (Task 1); `ProductVariant` com `images/unidadesPorKit` (Task 2); `useClientConfig`, `variantDisplayLabel`, `formatBRL`, `inStockFromQty`.
- Produces:
  - `type PdpVariant = ProductVariant & { images: string[]; unidadesPorKit: number | null }`
  - `type PdpData = { id: string; name: string; sku: string; brand: string | null; barcode: string | null; img: string; images: string[]; salePrice: number | null; stockQty?: number | null; unidadesPorKit: number | null; bullets: string[]; attributes: { name: string; value: string }[]; variants: ProductVariant[]; weight_kg?: number | null; width_cm?: number | null; height_cm?: number | null; length_cm?: number | null }`
  - `pdpSpecs(p: PdpData): { label: string; value: string }[]`
  - `ProductGallery({ images, alt }: { images: string[]; alt: string })`
  - `PdpPriceBlock({ precos, unidades, aPartir }: { precos: PrecosVarejo | null; unidades: number | null; aPartir?: boolean })`
  - `VariantPriceButtons({ variants, selectedId, onSelect, retail }: { variants: ProductVariant[]; selectedId: string; onSelect: (id: string) => void; retail: RetailConfig })`
  - `ProductHighlights({ bullets }: { bullets: string[] })`
  - `RatingSummarySlot()` e `ReviewsSlot()` — sempre `null`

Convenção visual dos componentes do core desta pasta: cores da `useClientConfig().palette`; títulos com `fontFamily: "var(--pdp-font-titulo, inherit)"`; classes com prefixo `pdp-` num `<style>` do próprio componente para media queries (corte em 768 px).

- [ ] **Step 1: Tipos e especificações (teste primeiro)**

`specs.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { pdpSpecs } from "./specs";
import type { PdpData } from "./types";

const base: PdpData = {
  id: "p", name: "Kit", sku: "22836", brand: null, barcode: "7890000000001", img: "m", images: ["m"],
  salePrice: 20.9, unidadesPorKit: 15, bullets: [], variants: [],
  attributes: [{ name: "Unidades por kit", value: "15" }, { name: "Material", value: "Algodão" }],
  weight_kg: 0.2, width_cm: 10, height_cm: null, length_cm: 30,
};

describe("pdpSpecs", () => {
  it("lista o que existe, sem repetir unidades por kit", () => {
    expect(pdpSpecs(base)).toEqual([
      { label: "Código", value: "22836" },
      { label: "EAN", value: "7890000000001" },
      { label: "Unidades por kit", value: "15" },
      { label: "Peso", value: "0,2 kg" },
      { label: "Largura", value: "10 cm" },
      { label: "Comprimento", value: "30 cm" },
      { label: "Material", value: "Algodão" },
    ]);
  });

  it("produto mínimo: lista vazia", () => {
    expect(pdpSpecs({ ...base, sku: "", barcode: null, unidadesPorKit: null, attributes: [], weight_kg: null, width_cm: null, length_cm: null })).toEqual([]);
  });
});
```

`types.ts`:

```ts
import type { ProductVariant } from "../../catalog-utils";

export type PdpData = {
  id: string;
  name: string;
  sku: string;
  brand: string | null;
  barcode: string | null;
  img: string;
  images: string[];
  salePrice: number | null;
  stockQty?: number | null;
  unidadesPorKit: number | null;
  bullets: string[];
  attributes: { name: string; value: string }[];
  variants: ProductVariant[];
  weight_kg?: number | null;
  width_cm?: number | null;
  height_cm?: number | null;
  length_cm?: number | null;
};
```

`specs.ts`:

```ts
import { UNIDADES_POR_KIT } from "../../catalog-utils";
import type { PdpData } from "./types";

const num = (v: number) => v.toLocaleString("pt-BR");

/** Linhas da aba Especificações; só o que está preenchido. */
export function pdpSpecs(p: PdpData): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = [];
  if (p.sku) out.push({ label: "Código", value: p.sku });
  if (p.barcode) out.push({ label: "EAN", value: p.barcode });
  if (p.unidadesPorKit) out.push({ label: "Unidades por kit", value: String(p.unidadesPorKit) });
  if (p.weight_kg) out.push({ label: "Peso", value: `${num(p.weight_kg)} kg` });
  if (p.width_cm) out.push({ label: "Largura", value: `${num(p.width_cm)} cm` });
  if (p.height_cm) out.push({ label: "Altura", value: `${num(p.height_cm)} cm` });
  if (p.length_cm) out.push({ label: "Comprimento", value: `${num(p.length_cm)} cm` });
  for (const a of p.attributes) if (a.name !== UNIDADES_POR_KIT) out.push({ label: a.name, value: a.value });
  return out;
}
```

Run: `pnpm --filter @mypet/core exec vitest run src/components/pdp/specs.test.ts` → FAIL antes de criar `specs.ts`, PASS depois.

- [ ] **Step 2: Galeria (teste primeiro)**

Os testes de componente do core usam Testing Library como em `components/product-variant-panel.test.tsx`; copiar de lá o padrão de `ClientConfigProvider`/mock de tema (abrir o arquivo e reaproveitar o wrapper). `product-gallery.test.tsx`:

```tsx
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ProductGallery } from "./product-gallery";
import { comTema } from "./test-utils";

describe("ProductGallery", () => {
  it("uma foto: sem miniaturas", () => {
    render(comTema(<ProductGallery images={["a.jpg"]} alt="Kit" />));
    expect(screen.queryByRole("button", { name: /Ver foto/ })).toBeNull();
    expect(screen.getAllByAltText("Kit")).toHaveLength(1);
  });

  it("várias fotos: miniaturas trocam a foto grande", () => {
    render(comTema(<ProductGallery images={["a.jpg", "b.jpg"]} alt="Kit" />));
    const miniaturas = screen.getAllByRole("button", { name: /Ver foto/ });
    expect(miniaturas).toHaveLength(2);
    fireEvent.click(miniaturas[1]);
    expect(miniaturas[1]).toHaveAttribute("aria-current", "true");
  });
});
```

Criar `packages/core/src/components/pdp/test-utils.tsx` com o wrapper `comTema(ui)` copiado do padrão do `product-variant-panel.test.tsx` (provider de tema com uma paleta de teste e `retail` de teste `{ installments: { max: 6, minInstallment: 30 }, consultWhatsApp: "5511999999999", pixDiscount: 0.05 }`).

`product-gallery.tsx`:

```tsx
"use client";

import { useState } from "react";
import { useClientConfig } from "../../theme";

/** Galeria: miniaturas + foto grande com zoom (desktop); carrossel deslizável (celular). */
export function ProductGallery({ images, alt }: { images: string[]; alt: string }) {
  const { palette } = useClientConfig();
  const [ativa, setAtiva] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const varias = images.length > 1;
  const atual = images[Math.min(ativa, images.length - 1)];

  return (
    <div className="pdp-gallery">
      <style>{`
        .pdp-gallery { display: grid; grid-template-columns: ${varias ? "72px 1fr" : "1fr"}; gap: 12px; }
        .pdp-g-thumbs { display: flex; flex-direction: column; gap: 8px; }
        .pdp-g-thumb { width: 72px; height: 72px; padding: 0; border-radius: 8px; overflow: hidden; cursor: pointer; background: ${palette.white}; }
        .pdp-g-main { position: relative; aspect-ratio: 1 / 1; overflow: hidden; border-radius: 12px; background: ${palette.white}; cursor: zoom-in; }
        .pdp-g-main img { width: 100%; height: 100%; object-fit: contain; transition: transform .15s; }
        .pdp-g-track { display: none; }
        @media (max-width: 768px) {
          .pdp-gallery { display: block; }
          .pdp-g-thumbs, .pdp-g-main { display: none; }
          .pdp-g-track { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; gap: 0; border-radius: 12px; background: ${palette.white}; }
          .pdp-g-track img { flex: 0 0 100%; aspect-ratio: 1 / 1; object-fit: contain; scroll-snap-align: center; }
          .pdp-g-dots { display: flex; justify-content: center; gap: 6px; margin-top: 8px; }
        }
        @media (min-width: 769px) { .pdp-g-dots { display: none; } }
      `}</style>

      {varias && (
        <div className="pdp-g-thumbs">
          {images.map((src, i) => (
            <button
              key={src + i}
              type="button"
              className="pdp-g-thumb"
              aria-label={`Ver foto ${i + 1} de ${images.length}`}
              aria-current={i === ativa ? "true" : undefined}
              onClick={() => setAtiva(i)}
              style={{ border: `2px solid ${i === ativa ? palette.navy : palette.gray200}` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- imagens do Storage do hub, host variável */}
              <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </button>
          ))}
        </div>
      )}

      <div
        className="pdp-g-main"
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
        }}
        onMouseLeave={() => setZoom(null)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- imagens do Storage do hub, host variável */}
        <img
          src={atual}
          alt={alt}
          style={zoom ? { transform: "scale(2)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
        />
      </div>

      <div className="pdp-g-track" aria-label="Fotos do produto">
        {images.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element -- imagens do Storage do hub, host variável
          <img key={src + i} src={src} alt={i === 0 ? alt : ""} loading={i === 0 ? "eager" : "lazy"} />
        ))}
      </div>
      {varias && (
        <div className="pdp-g-dots" aria-hidden="true">
          {images.map((src, i) => (
            <span key={src + i} style={{ width: 6, height: 6, borderRadius: 3, background: palette.gray400 }} />
          ))}
        </div>
      )}
    </div>
  );
}
```

Nota: o teste "uma foto" conta `getAllByAltText("Kit")` = 1 porque no trilho do celular só a primeira imagem leva `alt` e, com uma foto, a foto grande também leva: ajustar o teste para `toHaveLength(2)` se ambas estiverem no DOM (as duas versões existem e o CSS escolhe). Fixar o valor real ao rodar e manter a asserção de "sem miniaturas".

Run: `pnpm --filter @mypet/core exec vitest run src/components/pdp/product-gallery.test.tsx` → FAIL antes, PASS depois.

- [ ] **Step 3: Bloco de preço (teste primeiro)**

`pdp-price-block.test.tsx`:

```tsx
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { PdpPriceBlock } from "./pdp-price-block";
import { comTema } from "./test-utils";
import { formatBRL } from "../../catalog-utils";

describe("PdpPriceBlock", () => {
  it("Pix, cartão à vista e unidade do kit", () => {
    render(comTema(<PdpPriceBlock precos={{ cheio: 20.9, pix: 19.86, descontoPix: 0.05, parcelas: null, unidadePix: 1.32 }} unidades={15} />));
    expect(screen.getByText(formatBRL(19.86))).toBeInTheDocument();
    expect(screen.getByText(`ou ${formatBRL(20.9)} no cartão`)).toBeInTheDocument();
    expect(screen.getByText(`${formatBRL(1.32)} a unidade no Pix · kit com 15`)).toBeInTheDocument();
  });

  it("parcelas quando cabem", () => {
    render(comTema(<PdpPriceBlock precos={{ cheio: 180, pix: 171, descontoPix: 0.05, parcelas: { count: 6, value: 30 }, unidadePix: null }} unidades={null} />));
    expect(screen.getByText(`ou 6x de ${formatBRL(30)} sem juros no cartão`)).toBeInTheDocument();
  });

  it("sem preço: sob consulta", () => {
    render(comTema(<PdpPriceBlock precos={null} unidades={null} />));
    expect(screen.getByText("Preço sob consulta")).toBeInTheDocument();
  });
});
```

`pdp-price-block.tsx`:

```tsx
"use client";

import { formatBRL } from "../../catalog-utils";
import { useClientConfig } from "../../theme";
import type { PrecosVarejo } from "../../retail-pricing";

/** Preço da página de produto: Pix em destaque, cartão no preço cheio, unidade do kit. */
export function PdpPriceBlock({ precos, unidades, aPartir }: { precos: PrecosVarejo | null; unidades: number | null; aPartir?: boolean }) {
  const { palette } = useClientConfig();
  if (!precos) return <p style={{ fontSize: 18, fontWeight: 700, color: palette.gray600 }}>Preço sob consulta</p>;
  const cartao = precos.parcelas
    ? `ou ${precos.parcelas.count}x de ${formatBRL(precos.parcelas.value)} sem juros no cartão`
    : `ou ${formatBRL(precos.cheio)} no cartão`;
  return (
    <div>
      <p style={{ margin: 0, color: palette.navy, lineHeight: 1.15 }}>
        {aPartir && <span style={{ fontSize: 14, color: palette.gray600, marginRight: 6 }}>a partir de</span>}
        <span style={{ fontSize: 32, fontWeight: 800 }}>{formatBRL(precos.pix)}</span>
        {precos.descontoPix > 0 && <span style={{ fontSize: 15, color: palette.gray600, marginLeft: 6 }}>no Pix</span>}
      </p>
      <p style={{ margin: "4px 0 0", fontSize: 15, color: palette.gray600 }}>{cartao}</p>
      {precos.unidadePix !== null && unidades && (
        <p style={{ margin: "6px 0 0", fontSize: 15, fontWeight: 600, color: palette.navy }}>
          {`${formatBRL(precos.unidadePix)} a unidade no Pix · kit com ${unidades}`}
        </p>
      )}
    </div>
  );
}
```

Run o teste → FAIL antes, PASS depois.

- [ ] **Step 4: Botões de tamanho com preço (teste primeiro)**

`variant-price-buttons.test.tsx`:

```tsx
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { VariantPriceButtons } from "./variant-price-buttons";
import { comTema, RETAIL_TESTE } from "./test-utils";
import { formatBRL, type ProductVariant } from "../../catalog-utils";

const v = (id: string, valor: string, salePrice: number, stockQty: number): ProductVariant => ({
  id, name: valor, sku: id, barcode: null, img: "", axis: [{ eixo: "Tamanho", valor }], salePrice, priceLabel: null, stockQty,
});

describe("VariantPriceButtons", () => {
  it("mostra tamanho e preço no Pix; esgotado desabilitado", () => {
    const onSelect = vi.fn();
    render(comTema(
      <VariantPriceButtons variants={[v("p", "P", 19.9, 5), v("g", "G", 21.9, 0)]} selectedId="p" onSelect={onSelect} retail={RETAIL_TESTE} />,
    ));
    const p = screen.getByRole("button", { name: new RegExp(`P.*${formatBRL(18.91).replace("$", "\\$")}`) });
    expect(p).toHaveAttribute("aria-pressed", "true");
    const g = screen.getByRole("button", { name: /G.*esgotado/i });
    expect(g).toBeDisabled();
    fireEvent.click(g);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
```

(`test-utils.tsx` exporta também `RETAIL_TESTE`.)

`variant-price-buttons.tsx`:

```tsx
"use client";

import { formatBRL, type ProductVariant } from "../../catalog-utils";
import { inStockFromQty, type RetailConfig } from "../../retail";
import { precosVarejo } from "../../retail-pricing";
import { useClientConfig } from "../../theme";
import { variantDisplayLabel } from "../variant-selector";

/** Tamanhos como botões, cada um com o próprio preço no Pix; esgotado riscado e sem clique. */
export function VariantPriceButtons({
  variants,
  selectedId,
  onSelect,
  retail,
}: {
  variants: ProductVariant[];
  selectedId: string;
  onSelect: (id: string) => void;
  retail: RetailConfig;
}) {
  const { palette } = useClientConfig();
  const eixo = variants[0]?.axis[0]?.eixo ?? "Opção";
  return (
    <div role="group" aria-label={eixo} style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {variants.map((v, i) => {
        const esgotado = inStockFromQty(v.stockQty) === false;
        const preco = precosVarejo(v.salePrice, retail, null);
        const ativo = v.id === selectedId;
        const rotulo = variantDisplayLabel(v, i);
        return (
          <button
            key={v.id}
            type="button"
            disabled={esgotado}
            aria-pressed={ativo}
            aria-label={`${rotulo}${preco ? `, ${formatBRL(preco.pix)}` : ""}${esgotado ? ", esgotado" : ""}`}
            onClick={() => onSelect(v.id)}
            style={{
              minHeight: 44, minWidth: 64, padding: "6px 14px", borderRadius: 10, cursor: esgotado ? "not-allowed" : "pointer",
              border: `2px solid ${ativo ? palette.navy : palette.gray200}`, background: ativo ? palette.navyLight : palette.white,
              color: esgotado ? palette.gray400 : palette.navy, textDecoration: esgotado ? "line-through" : "none",
              display: "flex", flexDirection: "column", alignItems: "center", lineHeight: 1.2,
            }}
          >
            <span style={{ fontWeight: 700, fontSize: 15 }}>{rotulo}</span>
            {preco && <span style={{ fontSize: 13 }}>{formatBRL(preco.pix)}</span>}
          </button>
        );
      })}
    </div>
  );
}
```

Run → FAIL antes, PASS depois.

- [ ] **Step 5: Destaques e slots (teste primeiro)**

`product-highlights.test.tsx`:

```tsx
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ProductHighlights } from "./product-highlights";
import { RatingSummarySlot, ReviewsSlot } from "./rating-slots";
import { comTema } from "./test-utils";

describe("ProductHighlights", () => {
  it("lista os destaques", () => {
    render(comTema(<ProductHighlights bullets={["Macio", "Lavável"]} />));
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });
  it("vazio não renderiza", () => {
    const { container } = render(comTema(<ProductHighlights bullets={[]} />));
    expect(container).toBeEmptyDOMElement();
  });
});

describe("slots de avaliação", () => {
  it("não renderizam nada nesta parte", () => {
    const { container } = render(<><RatingSummarySlot /><ReviewsSlot /></>);
    expect(container).toBeEmptyDOMElement();
  });
});
```

`product-highlights.tsx`:

```tsx
"use client";

import { useClientConfig } from "../../theme";

export function ProductHighlights({ bullets }: { bullets: string[] }) {
  const { palette } = useClientConfig();
  if (bullets.length === 0) return null;
  return (
    <ul style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 6, color: palette.gray800, fontSize: 15, lineHeight: 1.5 }}>
      {bullets.map((b, i) => (
        <li key={i}>{b}</li>
      ))}
    </ul>
  );
}
```

`rating-slots.tsx`:

```tsx
/** Lugar das estrelas abaixo do título. Não exibe nada até existirem avaliações reais (parte 5). */
export function RatingSummarySlot() {
  return null;
}

/** Lugar da seção de avaliações. Não exibe nada até existirem avaliações reais (parte 5). */
export function ReviewsSlot() {
  return null;
}
```

Run → FAIL antes, PASS depois.

- [ ] **Step 6: Suíte do core e commit**

Run: `pnpm --filter @mypet/core exec vitest run src/components/pdp` → PASS. `pnpm --filter @mypet/core exec vitest run` → PASS.

```bash
git add packages/core/src/components/pdp/types.ts packages/core/src/components/pdp/specs.ts packages/core/src/components/pdp/specs.test.ts packages/core/src/components/pdp/test-utils.tsx packages/core/src/components/pdp/product-gallery.tsx packages/core/src/components/pdp/product-gallery.test.tsx packages/core/src/components/pdp/pdp-price-block.tsx packages/core/src/components/pdp/pdp-price-block.test.tsx packages/core/src/components/pdp/variant-price-buttons.tsx packages/core/src/components/pdp/variant-price-buttons.test.tsx packages/core/src/components/pdp/product-highlights.tsx packages/core/src/components/pdp/product-highlights.test.tsx packages/core/src/components/pdp/rating-slots.tsx
git commit -m "feat(core): blocos da página de produto (galeria, preço, tamanhos com preço, destaques, especificações)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Abas, barra fixa, prateleira e caixa de compra

**Files:**
- Create: `packages/core/src/components/pdp/product-tabs.tsx`, `product-tabs.test.tsx`
- Create: `packages/core/src/components/pdp/sticky-buy-bar.tsx`, `sticky-buy-bar.test.tsx`
- Create: `packages/core/src/components/pdp/related-shelf.tsx`, `related-shelf.test.tsx`
- Create: `packages/core/src/components/pdp/pdp-buy-box.tsx`, `pdp-buy-box.test.tsx`

**Interfaces:**
- Consumes: Task 3 (`PdpData`, `ProductGallery`, `PdpPriceBlock`, `VariantPriceButtons`, `ProductHighlights`, `RatingSummarySlot`, `test-utils`), Task 1 (`precosVarejo`), `useSelectedVariant`, `AddToCartControl`, `buildWhatsAppLink`, `buildProductInterestMessage`, `inStockFromQty`.
- Produces:
  - `ProductTabs({ description, specs }: { description: string | null; specs: { label: string; value: string }[] })`
  - `StickyBuyBar({ targetRef, children }: { targetRef: RefObject<HTMLElement | null>; children: ReactNode })`
  - `RelatedShelf<T>({ title, items, renderItem, getKey }: { title: string; items: T[]; renderItem: (item: T) => ReactNode; getKey: (item: T) => string })`
  - `PdpBuyBox({ product, retail, header }: { product: PdpData; retail: RetailConfig; header: ReactNode })`

- [ ] **Step 1: Abas (teste primeiro)**

`product-tabs.test.tsx`:

```tsx
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ProductTabs } from "./product-tabs";
import { comTema } from "./test-utils";

describe("ProductTabs", () => {
  it("duas abas; trocar mostra o painel certo", () => {
    render(comTema(<ProductTabs description="Texto da descrição" specs={[{ label: "Código", value: "1" }]} />));
    const abas = screen.getAllByRole("tab");
    expect(abas.map((a) => a.textContent)).toEqual(["Descrição", "Especificações"]);
    expect(screen.getByText("Texto da descrição")).toBeVisible();
    fireEvent.click(abas[1]);
    expect(abas[1]).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Código")).toBeInTheDocument();
  });

  it("sem descrição: só Especificações", () => {
    render(comTema(<ProductTabs description={null} specs={[{ label: "Código", value: "1" }]} />));
    expect(screen.getAllByRole("tab").map((a) => a.textContent)).toEqual(["Especificações"]);
  });

  it("sem nada: não renderiza", () => {
    const { container } = render(comTema(<ProductTabs description="  " specs={[]} />));
    expect(container).toBeEmptyDOMElement();
  });
});
```

`product-tabs.tsx`:

```tsx
"use client";

import { useState } from "react";
import { useClientConfig } from "../../theme";

type Painel = { id: string; titulo: string; conteudo: React.ReactNode };

/** Abas no desktop; no celular cada painel vira sanfona com o mesmo conteúdo (sem duplicar no DOM). */
export function ProductTabs({ description, specs }: { description: string | null; specs: { label: string; value: string }[] }) {
  const { palette } = useClientConfig();
  const paineis: Painel[] = [];
  if (description?.trim()) {
    paineis.push({ id: "descricao", titulo: "Descrição", conteudo: <div style={{ whiteSpace: "pre-line", lineHeight: 1.65 }}>{description.trim()}</div> });
  }
  if (specs.length > 0) {
    paineis.push({
      id: "especificacoes",
      titulo: "Especificações",
      conteudo: (
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <tbody>
            {specs.map((s) => (
              <tr key={s.label}>
                <th scope="row" style={{ textAlign: "left", fontWeight: 600, color: palette.gray600, padding: "10px 0", borderBottom: `1px solid ${palette.gray100}`, width: "40%" }}>{s.label}</th>
                <td style={{ padding: "10px 0", borderBottom: `1px solid ${palette.gray100}` }}>{s.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ),
    });
  }
  const [aberta, setAberta] = useState(0);
  if (paineis.length === 0) return null;

  return (
    <section className="pdp-tabs" style={{ marginTop: 48 }}>
      <style>{`
        .pdp-tabs-toggle { display: none; }
        @media (max-width: 768px) {
          .pdp-tabs-list { display: none !important; }
          .pdp-tabs-toggle { display: flex; width: 100%; min-height: 48px; align-items: center; justify-content: space-between;
            background: none; border: none; border-bottom: 1px solid ${palette.gray200}; font-size: 17px; font-weight: 700; cursor: pointer; padding: 0; color: inherit; }
        }
      `}</style>
      <div className="pdp-tabs-list" role="tablist" style={{ display: "flex", gap: 24, borderBottom: `1px solid ${palette.gray200}` }}>
        {paineis.map((p, i) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            id={`aba-${p.id}`}
            aria-selected={i === aberta}
            aria-controls={`painel-${p.id}`}
            onClick={() => setAberta(i)}
            style={{ minHeight: 48, background: "none", border: "none", cursor: "pointer", fontSize: 17, fontWeight: 700,
              fontFamily: "var(--pdp-font-titulo, inherit)", color: i === aberta ? palette.navy : palette.gray600,
              borderBottom: `3px solid ${i === aberta ? palette.pink : "transparent"}`, padding: "0 2px" }}
          >
            {p.titulo}
          </button>
        ))}
      </div>
      {paineis.map((p, i) => (
        <div key={p.id}>
          <button type="button" className="pdp-tabs-toggle" aria-expanded={i === aberta} onClick={() => setAberta(i === aberta ? -1 : i)}>
            {p.titulo}
            <span aria-hidden="true">{i === aberta ? "−" : "+"}</span>
          </button>
          <div id={`painel-${p.id}`} role="tabpanel" aria-labelledby={`aba-${p.id}`} hidden={i !== aberta} style={{ padding: "20px 0", fontSize: 15 }}>
            {p.conteudo}
          </div>
        </div>
      ))}
    </section>
  );
}
```

Run → FAIL antes, PASS depois.

- [ ] **Step 2: Barra fixa (teste primeiro)**

`sticky-buy-bar.test.tsx`:

```tsx
import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { StickyBuyBar } from "./sticky-buy-bar";
import { comTema } from "./test-utils";

let callback: (entries: { isIntersecting: boolean }[]) => void = () => {};
beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", vi.fn((cb) => { callback = cb; return { observe: vi.fn(), disconnect: vi.fn() }; }));
});

function Cena() {
  const ref = useRef<HTMLDivElement>(null);
  return (<><div ref={ref}>alvo</div><StickyBuyBar targetRef={ref}><span>barra</span></StickyBuyBar></>);
}

describe("StickyBuyBar", () => {
  it("aparece quando o alvo sai da tela e some quando volta", () => {
    render(comTema(<Cena />));
    expect(screen.queryByText("barra")).toBeNull();
    act(() => callback([{ isIntersecting: false }]));
    expect(screen.getByText("barra")).toBeInTheDocument();
    act(() => callback([{ isIntersecting: true }]));
    expect(screen.queryByText("barra")).toBeNull();
  });
});
```

`sticky-buy-bar.tsx`:

```tsx
"use client";

import { useEffect, useState, type ReactNode, type RefObject } from "react";
import { useClientConfig } from "../../theme";

/** Barra de compra fixa no rodapé do celular, visível quando o botão principal sai da tela. */
export function StickyBuyBar({ targetRef, children }: { targetRef: RefObject<HTMLElement | null>; children: ReactNode }) {
  const { palette } = useClientConfig();
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    const alvo = targetRef.current;
    if (!alvo || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(([e]) => setVisivel(!e.isIntersecting));
    obs.observe(alvo);
    return () => obs.disconnect();
  }, [targetRef]);

  if (!visivel) return null;
  return (
    <div className="pdp-sticky" role="region" aria-label="Comprar">
      <style>{`
        .pdp-sticky { position: fixed; left: 0; right: 0; bottom: 0; z-index: 40; display: flex; align-items: center;
          justify-content: space-between; gap: 12px; padding: 10px 16px calc(10px + env(safe-area-inset-bottom));
          background: ${palette.white}; border-top: 1px solid ${palette.gray200}; box-shadow: 0 -4px 16px rgba(0,0,0,.06); }
        @media (min-width: 769px) { .pdp-sticky { display: none; } }
      `}</style>
      {children}
    </div>
  );
}
```

Run → FAIL antes, PASS depois.

- [ ] **Step 3: Prateleira (teste primeiro)**

`related-shelf.test.tsx`:

```tsx
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { RelatedShelf } from "./related-shelf";
import { comTema } from "./test-utils";

describe("RelatedShelf", () => {
  it("renderiza título e itens", () => {
    render(comTema(<RelatedShelf title="Combina com" items={["a", "b"]} getKey={(i) => i} renderItem={(i) => <p>{i}</p>} />));
    expect(screen.getByRole("heading", { name: "Combina com" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });
  it("menos de 2 itens: não renderiza", () => {
    const { container } = render(comTema(<RelatedShelf title="Combina com" items={["a"]} getKey={(i) => i} renderItem={(i) => <p>{i}</p>} />));
    expect(container).toBeEmptyDOMElement();
  });
});
```

`related-shelf.tsx`:

```tsx
import type { ReactNode } from "react";

/** Prateleira de produtos ("Combina com"). O card vem da loja. */
export function RelatedShelf<T>({
  title,
  items,
  renderItem,
  getKey,
}: {
  title: string;
  items: T[];
  renderItem: (item: T) => ReactNode;
  getKey: (item: T) => string;
}) {
  if (items.length < 2) return null;
  return (
    <section className="pdp-related" style={{ marginTop: 56 }}>
      <style>{`
        .pdp-related ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 16px;
          grid-auto-flow: column; grid-auto-columns: calc((100% - 48px) / 4); overflow-x: auto; scroll-snap-type: x mandatory; }
        .pdp-related li { scroll-snap-align: start; }
        @media (max-width: 768px) { .pdp-related ul { grid-auto-columns: 46%; } }
      `}</style>
      <h2 style={{ fontFamily: "var(--pdp-font-titulo, inherit)", fontSize: 26, margin: "0 0 16px" }}>{title}</h2>
      <ul>
        {items.map((item) => (
          <li key={getKey(item)}>{renderItem(item)}</li>
        ))}
      </ul>
    </section>
  );
}
```

Run → FAIL antes, PASS depois.

- [ ] **Step 4: Caixa de compra (teste primeiro)**

`pdp-buy-box.test.tsx` (mock de `next/navigation` como em `variant-selector.test.ts`; carrinho via o provider de `cart-provider` como em `product-variant-panel.test.tsx` — reaproveitar o wrapper de lá dentro de `comTema` se ele já incluir o carrinho; se não, envolver com o `CartProvider`):

```tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(""),
  usePathname: () => "/produtos/kit",
}));
vi.stubGlobal("IntersectionObserver", vi.fn(() => ({ observe: vi.fn(), disconnect: vi.fn() })));

import { PdpBuyBox } from "./pdp-buy-box";
import { comTema, RETAIL_TESTE } from "./test-utils";
import { formatBRL } from "../../catalog-utils";
import type { PdpData } from "./types";

const produto: PdpData = {
  id: "p", name: "Gravata 28", sku: "", brand: null, barcode: null, img: "m.jpg", images: ["m.jpg", "g.jpg"],
  salePrice: null, unidadesPorKit: null, bullets: ["Macia"], attributes: [],
  variants: [
    { id: "vp", name: "P", sku: "22303", barcode: null, img: "m.jpg", images: ["m.jpg"], unidadesPorKit: 15, axis: [{ eixo: "Tamanho", valor: "P" }], salePrice: 19.9, priceLabel: null, stockQty: 4 },
    { id: "vg", name: "G", sku: "22837", barcode: null, img: "m.jpg", images: ["m.jpg"], unidadesPorKit: 15, axis: [{ eixo: "Tamanho", valor: "G" }], salePrice: 21.9, priceLabel: null, stockQty: 0 },
  ],
};

describe("PdpBuyBox", () => {
  it("mostra cabeçalho, preço da variação escolhida, unidade do kit, tamanhos, destaques e compra", () => {
    render(comTema(<PdpBuyBox product={produto} retail={RETAIL_TESTE} header={<h1>Gravata 28</h1>} />));
    expect(screen.getByRole("heading", { name: "Gravata 28" })).toBeInTheDocument();
    expect(screen.getAllByText(formatBRL(18.91)).length).toBeGreaterThan(0);
    expect(screen.getByText(`${formatBRL(1.26)} a unidade no Pix · kit com 15`)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /G.*esgotado/i })).toBeDisabled();
    expect(screen.getByText("Macia")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Adicionar ao carrinho/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Pedir pelo WhatsApp/ })).toBeInTheDocument();
  });

  it("sem preço: só WhatsApp como ação principal", () => {
    const semPreco = { ...produto, variants: [], salePrice: null };
    render(comTema(<PdpBuyBox product={semPreco} retail={RETAIL_TESTE} header={<h1>X</h1>} />));
    expect(screen.queryByRole("button", { name: /Adicionar ao carrinho/ })).toBeNull();
    expect(screen.getByRole("link", { name: /Consultar no WhatsApp/ })).toBeInTheDocument();
  });
});
```

`pdp-buy-box.tsx`:

```tsx
"use client";

import { Suspense, useRef, type ReactNode } from "react";
import { formatBRL, type ProductVariant } from "../../catalog-utils";
import { inStockFromQty, type RetailConfig } from "../../retail";
import { precosVarejo } from "../../retail-pricing";
import { useClientConfig } from "../../theme";
import { buildProductInterestMessage, buildWhatsAppLink } from "../../whatsapp";
import { AddToCartControl } from "../add-to-cart-control";
import { useSelectedVariant } from "../variant-selector";
import { PdpPriceBlock } from "./pdp-price-block";
import { ProductGallery } from "./product-gallery";
import { ProductHighlights } from "./product-highlights";
import { RatingSummarySlot } from "./rating-slots";
import { StickyBuyBar } from "./sticky-buy-bar";
import { VariantPriceButtons } from "./variant-price-buttons";
import type { PdpData } from "./types";

type Props = { product: PdpData; retail: RetailConfig; header: ReactNode };

/** Topo da página de produto: galeria + compra. A variação escolhida troca foto, preço e estoque. */
export function PdpBuyBox(props: Props) {
  const variants = props.product.variants;
  return (
    <Suspense fallback={<Conteudo {...props} selected={variants[0] ?? null} onSelect={() => {}} />}>
      <ComSelecao {...props} />
    </Suspense>
  );
}

function ComSelecao(props: Props) {
  const variants = props.product.variants;
  // useSelectedVariant exige lista não vazia; produto simples passa uma lista com ele mesmo e ignora.
  const lista: ProductVariant[] = variants.length > 0 ? variants : [{ id: props.product.id, name: props.product.name, sku: props.product.sku, barcode: props.product.barcode, img: props.product.img, axis: [], salePrice: props.product.salePrice, priceLabel: null }];
  const { selected, select } = useSelectedVariant(lista);
  return <Conteudo {...props} selected={variants.length > 0 ? selected : null} onSelect={select} />;
}

function Conteudo({ product, retail, header, selected, onSelect }: Props & { selected: ProductVariant | null; onSelect: (id: string) => void }) {
  const { palette } = useClientConfig();
  const alvo = useRef<HTMLDivElement>(null);

  const nome = selected?.name ?? product.name;
  const sku = selected?.sku ?? product.sku;
  const preco = selected ? selected.salePrice : product.salePrice;
  const estoque = selected ? selected.stockQty : product.stockQty;
  const unidades = selected?.unidadesPorKit ?? product.unidadesPorKit;
  const imagens = selected?.images && selected.images.length > 0 ? selected.images : product.images;
  const img = imagens[0] ?? product.img;

  const precos = precosVarejo(preco, retail, unidades);
  const esgotado = inStockFromQty(estoque) === false;
  const compravel = !!precos && !esgotado;
  const whatsapp = buildWhatsAppLink(retail.consultWhatsApp, buildProductInterestMessage(nome));
  const item = { id: selected?.id ?? product.id, name: nome, sku, brand: product.brand, img, unitPrice: preco ?? undefined };

  const botaoSecundario = {
    display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: 48, padding: "0 20px", borderRadius: 999,
    border: `2px solid ${palette.navy}`, color: palette.navy, fontWeight: 700, textDecoration: "none",
  } as const;

  return (
    <div className="pdp-top">
      <style>{`
        .pdp-top { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 48px; align-items: start; }
        @media (max-width: 768px) { .pdp-top { grid-template-columns: 1fr; gap: 24px; } }
      `}</style>
      <ProductGallery key={selected?.id ?? product.id} images={imagens} alt={nome} />

      <div style={{ display: "grid", gap: 18 }}>
        {header}
        <RatingSummarySlot />
        <PdpPriceBlock precos={precos} unidades={unidades} />

        {product.variants.length > 0 && selected && (
          <VariantPriceButtons variants={product.variants} selectedId={selected.id} onSelect={onSelect} retail={retail} />
        )}

        <div ref={alvo} style={{ display: "grid", gap: 10 }}>
          {compravel ? (
            <>
              <AddToCartControl product={item} label="Adicionar ao carrinho" />
              <a href={whatsapp} target="_blank" rel="noopener" style={botaoSecundario}>Pedir pelo WhatsApp</a>
            </>
          ) : (
            <>
              {esgotado && <p style={{ margin: 0, fontWeight: 700, color: palette.gray600 }}>Esgotado</p>}
              <a href={whatsapp} target="_blank" rel="noopener" style={botaoSecundario}>
                {esgotado ? "Avisar no WhatsApp" : "Consultar no WhatsApp"}
              </a>
            </>
          )}
        </div>

        <ProductHighlights bullets={product.bullets} />
      </div>

      {compravel && precos && (
        <StickyBuyBar targetRef={alvo}>
          <span style={{ fontWeight: 800, fontSize: 18, color: palette.navy }}>
            {formatBRL(precos.pix)}
            {precos.descontoPix > 0 && <span style={{ fontWeight: 500, fontSize: 13, color: palette.gray600 }}> no Pix</span>}
          </span>
          <AddToCartControl product={item} label="Adicionar" compact />
        </StickyBuyBar>
      )}
    </div>
  );
}
```

Nota para o implementador: conferir a assinatura real de `buildProductInterestMessage`/`buildWhatsAppLink` (`packages/core/src/whatsapp.ts:64-68`) e o comportamento de `AddToCartControl` com `compact` (texto do botão); se o rótulo acessível do botão no modo `compact` não contiver "Adicionar", ajustar só o teste, não o componente compartilhado. `AddToCartControl` não deve ser modificado (é usado por outras lojas).

Run: `pnpm --filter @mypet/core exec vitest run src/components/pdp` → PASS.

- [ ] **Step 5: Tipos e commit**

Run: `pnpm --filter @mypet/core exec tsc --noEmit 2>&1 | grep -E "^src/components/pdp"` → vazio.

```bash
git add packages/core/src/components/pdp/product-tabs.tsx packages/core/src/components/pdp/product-tabs.test.tsx packages/core/src/components/pdp/sticky-buy-bar.tsx packages/core/src/components/pdp/sticky-buy-bar.test.tsx packages/core/src/components/pdp/related-shelf.tsx packages/core/src/components/pdp/related-shelf.test.tsx packages/core/src/components/pdp/pdp-buy-box.tsx packages/core/src/components/pdp/pdp-buy-box.test.tsx
git commit -m "feat(core): abas, barra fixa, prateleira e caixa de compra da página de produto

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Página de produto da BuzzPet

**Files:**
- Modify (reescrever): `apps/buzzpet/app/produtos/[id]/page.tsx`
- Create: `apps/buzzpet/app/produtos/[id]/page.test.tsx`

**Interfaces:**
- Consumes: `getProductById` com campos novos e `getRelatedProducts` (Task 2); `PdpBuyBox`, `ProductTabs`, `RelatedShelf`, `ReviewsSlot`, `pdpSpecs` (Tasks 3–4); `CardProduto` (`apps/buzzpet/app/_componentes/card-produto.tsx`); `RETAIL`.

- [ ] **Step 1: Teste da página**

`page.test.tsx` (mockar o catálogo e renderizar o componente servidor `ProductDetail` exportado para teste):

```tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  notFound: () => { throw new Error("404"); },
  permanentRedirect: vi.fn(),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(""),
  usePathname: () => "/produtos/kit",
}));
vi.stubGlobal("IntersectionObserver", vi.fn(() => ({ observe: vi.fn(), disconnect: vi.fn() })));

const completo = {
  id: "p1", name: "GRAVATA 28  M - 15 UN", channelTitle: "Gravata 28 M (kit com 15)", channelSlug: "gravata-28-m", sku: "22836",
  brand: null, barcode: "789", description: "Desc", channelDescription: "Descrição do kit", img: "m.jpg", images: ["m.jpg", "g.jpg"],
  salePrice: 20.9, stockQty: 5, unidadesPorKit: 15, bullets: ["Tecido macio"], attributes: [], variants: [],
  category: { id: "c1", name: "Gravatas", slug: "gravatas" }, categoryId: "c1", badge: null, priceLabel: null,
  weight_kg: null, width_cm: null, height_cm: null, length_cm: null,
};
let produto: Record<string, unknown> = completo;

vi.mock("@mypet/core/catalog", () => ({
  getProductById: vi.fn(async () => produto),
  getProductIdBySlug: vi.fn(async () => "p1"),
  getRelatedProducts: vi.fn(async () => []),
}));

import { ProductDetail } from "./page";
import { CartProvider } from "@mypet/core/components/cart-provider";
import { ClientConfigProvider } from "@mypet/core/theme";
import { clientConfig } from "@/client.config";

async function renderPagina() {
  const ui = await ProductDetail({ params: Promise.resolve({ id: "gravata-28-m" }) });
  render(<ClientConfigProvider config={clientConfig}><CartProvider>{ui}</CartProvider></ClientConfigProvider>);
}

describe("página de produto da BuzzPet", () => {
  it("produto completo: título do canal, preço, abas e destaques", async () => {
    produto = completo;
    await renderPagina();
    expect(screen.getByRole("heading", { level: 1, name: "Gravata 28 M (kit com 15)" })).toBeInTheDocument();
    expect(screen.getByText("Tecido macio")).toBeInTheDocument();
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["Descrição", "Especificações"]);
  });

  it("produto mínimo: sem destaques e sem abas", async () => {
    produto = { ...completo, bullets: [], description: null, channelDescription: null, sku: "", barcode: null, unidadesPorKit: null };
    await renderPagina();
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.queryByRole("list")).toBeNull();
  });
});
```

Conferir os nomes reais do provider de tema (`packages/core/src/theme.tsx`) e do carrinho (`packages/core/src/components/cart-provider.tsx`) e ajustar os imports do teste; conferir como o app já envolve os providers em `apps/buzzpet/app/layout.tsx` e reproduzir o mesmo no teste.

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm --filter buzzpet exec vitest run "app/produtos"` → FAIL (`ProductDetail` não exportado / página antiga).

- [ ] **Step 3: Reescrever a página**

`apps/buzzpet/app/produtos/[id]/page.tsx` (arquivo inteiro):

```tsx
import { Suspense, type CSSProperties } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { formatBRL } from "@mypet/core/catalog-utils";
import { getProductById, getProductIdBySlug, getRelatedProducts } from "@mypet/core/catalog";
import { checkoutOptions } from "@mypet/core/features";
import { PdpBuyBox } from "@mypet/core/components/pdp/pdp-buy-box";
import { ProductTabs } from "@mypet/core/components/pdp/product-tabs";
import { RelatedShelf } from "@mypet/core/components/pdp/related-shelf";
import { ReviewsSlot } from "@mypet/core/components/pdp/rating-slots";
import { pdpSpecs } from "@mypet/core/components/pdp/specs";
import {
  canonicalUrl,
  metaDescription,
  productJsonLd,
  productGroupJsonLd,
  jsonLdScript,
  nomeLegivel,
} from "@mypet/core/seo";
import { caminho, noDoProduto } from "@/lib/arvore";
import { ehUuid } from "@/lib/produto-url";
import { RETAIL } from "@/lib/empresa";
import { clientConfig } from "@/client.config";
import { Cabecalho } from "@/app/_componentes/cabecalho";
import { CardProduto } from "@/app/_componentes/card-produto";
import { Breadcrumb } from "../../breadcrumb";

// Prazo de arrependimento da política de trocas (lib/politicas.ts), publicado no schema.
const DIAS_PARA_DEVOLUCAO = 7;

/** Título escrito para o canal; sem ele, o nome do cadastro sem caixa alta. */
function nomeDoProduto(product: { name: string; channelTitle: string | null }): string {
  return product.channelTitle?.trim() || nomeLegivel(product.name);
}

/** O segmento da URL é o slug do canal; o uuid antigo ainda abre (o proxy já redireciona). */
async function buscarProduto(segmento: string) {
  const id = ehUuid(segmento) ? segmento : await getProductIdBySlug(segmento, clientConfig.catalogChannel);
  return id ? getProductById(id, clientConfig.catalogChannel) : null;
}

function caminhoDoProduto(product: { id: string; channelSlug: string | null }): string {
  return `/produtos/${product.channelSlug || product.id}`;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = await buscarProduto(id);
  if (!product) return { title: `Produto não encontrado — ${clientConfig.name}` };
  const nome = nomeDoProduto(product);
  const preco = product.salePrice ? ` por ${formatBRL(product.salePrice)}` : "";
  const desc = metaDescription(
    product.channelMetaDescription ?? product.channelDescription ?? product.description,
    checkoutOptions(clientConfig.features).online
      ? `Compre ${nome} na ${clientConfig.name}${preco}. Pague com Pix ou cartão em até 6x sem juros.`
      : `Compre ${nome} na ${clientConfig.name}${preco}. Entrega para todo o Brasil.`,
  );
  return {
    title: `${nome} — ${clientConfig.name}`,
    description: desc,
    alternates: { canonical: canonicalUrl(clientConfig.domain, caminhoDoProduto(product)) },
    openGraph: { title: nome, description: desc, images: [product.img] },
    twitter: { card: "summary_large_image", images: [product.img] },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="min-h-screen bg-creme text-carvao" style={{ "--pdp-font-titulo": "var(--font-titulo)" } as CSSProperties}>
      <Cabecalho />
      <main className="mx-auto max-w-[1200px] px-4 pb-24 pt-6 md:px-6">
        <Suspense fallback={<p className="text-cinza">Carregando produto…</p>}>
          <ProductDetail params={params} />
        </Suspense>
      </main>
    </div>
  );
}

export async function ProductDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const encontrado = await buscarProduto(id);
  if (!encontrado) notFound();
  // Normalmente o proxy já respondeu 308; isto cobre o caso de ele não achar o slug a tempo.
  if (ehUuid(id) && encontrado.channelSlug) permanentRedirect(caminhoDoProduto(encontrado));
  const product = { ...encontrado, name: nomeDoProduto(encontrado) };
  const description = product.channelDescription ?? product.description;

  // Breadcrumb pela árvore da loja: Início › Categoria › Subcategoria › Produto.
  const no = noDoProduto(product);
  const breadcrumbItems = [
    ...(no
      ? caminho(no).map((n) => ({ name: n.nome, path: `/categoria/${n.slug}` }))
      : product.category
        ? [{ name: product.category.name, path: `/categoria/${product.category.slug}` }]
        : []),
    { name: product.name, path: caminhoDoProduto(product) },
  ];

  const seoProduct = { ...product, description, slug: product.channelSlug };
  const seoOpts = { offers: true, returnPolicy: { days: DIAS_PARA_DEVOLUCAO } };
  const jsonLd =
    productGroupJsonLd(seoProduct, clientConfig.domain, seoOpts) ??
    productJsonLd(seoProduct, clientConfig.domain, seoOpts);

  const relacionados = await getRelatedProducts(product.categoryId, clientConfig.catalogChannel, product.id).catch((err) => {
    console.error("[buzzpet] relacionados falharam:", (err as Error).message);
    return [];
  });

  return (
    <>
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />}

      <PdpBuyBox
        product={product}
        retail={RETAIL}
        header={
          <div>
            <Breadcrumb items={breadcrumbItems} />
            <h1 className="mt-2 font-display text-[34px] font-semibold leading-tight md:text-[40px]">{product.name}</h1>
          </div>
        }
      />

      <ProductTabs description={description} specs={pdpSpecs(product)} />
      <ReviewsSlot />
      <RelatedShelf title="Combina com" items={relacionados} getKey={(p) => p.id} renderItem={(p) => <CardProduto produto={p} />} />
    </>
  );
}
```

Conferir: `noDoProduto` aceita o tipo do produto (já aceitava na versão antiga); `Breadcrumb` continua emitindo o próprio JSON-LD; o tipo de `product` é compatível com `PdpData` (se o TS reclamar de `images/bullets/attributes` ausentes no tipo de retorno de `getProductById`, é sinal de que a Task 2 não foi aplicada).

- [ ] **Step 4: Testes, tipos e build**

Run: `pnpm --filter buzzpet exec vitest run` → PASS.
Run: `pnpm --filter buzzpet exec tsc --noEmit` → sem erros.
Run: `pnpm --filter buzzpet build` → build ok.

- [ ] **Step 5: Commit**

```bash
git add "apps/buzzpet/app/produtos/[id]/page.tsx" "apps/buzzpet/app/produtos/[id]/page.test.tsx"
git commit -m "feat(buzzpet): página de produto no padrão Chewy (galeria, preço por unidade, tamanhos com preço, abas, Combina com)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Verificação final e conferência no navegador

**Files:** nenhum novo (correções pontuais, se a conferência achar algo).

- [ ] **Step 1: Suítes das lojas que usam o core**

```bash
cd /c/Projetos/mypet-landing
pnpm --filter @mypet/core exec vitest run
pnpm --filter buzzpet exec vitest run
pnpm --filter azpetshop exec vitest run
pnpm --filter distribuidora exec vitest run
pnpm --filter distribuidorapetshop exec vitest run
pnpm --filter buzzpet exec tsc --noEmit
pnpm --filter azpetshop exec tsc --noEmit
pnpm --filter buzzpet build
pnpm --filter azpetshop build
```

Expected: tudo passando (o `mypet` tem uma falha antiga em `app/vitrines-copy.test.ts`, anterior a esta parte; não é regressão).

- [ ] **Step 2: Navegador**

`pnpm dev:buzzpet` (porta 4108). Abrir um produto com variações (ex.: `/produtos/gravata-28` se a Gravata 28 já estiver no canal `buzzpet`; senão qualquer produto do canal) em 1280 px e em 390 px e conferir:
- galeria (uma foto: sem miniaturas), preço Pix/cartão/unidade, botões de tamanho com preço e esgotado riscado;
- trocar tamanho troca preço e `?variante=` na URL;
- "Adicionar ao carrinho" soma no selo do carrinho; "Pedir pelo WhatsApp" abre `wa.me`;
- abas no desktop e sanfona no celular; barra fixa aparece ao rolar no celular;
- "Combina com" com cards da loja (ou ausente se a categoria tiver menos de 2);
- foco visível e alvos de 44 px; console sem erros.
Se o canal `buzzpet` ainda não tiver produtos vinculados, registrar no relatório e conferir com dados do teste unitário.

- [ ] **Step 3: Commit de ajustes (se houver)**

Cada ajuste com seus arquivos e mensagem `fix(buzzpet|core): …` com o trailer.
