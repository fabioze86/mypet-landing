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
// Estoque nulo (não controlado) conta como disponível; só 0 ou negativo é indisponível.
const disponivel = (qty: number | null) => qty === null || inStockFromQty(qty) === true;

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
