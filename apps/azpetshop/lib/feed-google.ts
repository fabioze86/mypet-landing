// Feed de produtos para o Google Merchant Center (listagens gratuitas e Shopping).
// Spec: docs/superpowers/specs/2026-11-01-azpetshop-google-shopping-design.md (fase 3).
//
// Este módulo é puro (sem banco): recebe as linhas do catálogo e devolve o XML.
// A consulta fica em feed-google-server.ts.
//
// Regras que têm de bater com a página do produto (senão o Google reprova o item):
// - preço: product_channel_prices.sale_price do canal (hasSellablePrice);
// - disponibilidade: estoque > 0 (inStockFromQty, a mesma regra do JSON-LD);
// - link: /produtos/<slug> (variação: ?variante=<id>, que a página já abre selecionada).

import { hasSellablePrice, inStockFromQty } from "@mypet/core/retail";
import { marcaPublicavel, nomeLegivel } from "@mypet/core/seo";
import {
  categoriaGoogle,
  corta,
  descricaoPadrao,
  foraDoFeed,
  gtinValido,
  imagensReais,
  LIMITE_DESCRICAO,
  LIMITE_TITULO,
  textoLimpo,
  urlAbsoluta as absoluta,
  type ItemFeed,
} from "@mypet/core/google-feed";
import { caminho, noDoProduto } from "./arvore";

// Taxonomia, GTIN, texto e XML moram no core (@mypet/core/google-feed), compartilhados
// com o feed da Distribuidora Pet Shop. Reexportados aqui para quem já importava deste módulo.
export { categoriaGoogle, escapaXml, feedXml, foraDoFeed, gtinValido, textoLimpo } from "@mypet/core/google-feed";
export type { ItemFeed } from "@mypet/core/google-feed";

export type LinhaCatalogo = {
  id: string;
  name: string;
  reference: string | null;
  brand: string | null;
  description: string | null;
  barcode: string | null;
  productRole: "simple" | "parent" | "variant";
  parentId: string | null;
  stockQty: number | null;
  category: { slug: string; name: string } | null;
  /** URLs das imagens, a principal primeiro. */
  images: string[];
  salePrice: number | null;
  channelTitle: string | null;
  channelDescription: string | null;
  channelSlug: string | null;
};

/** Caminho na árvore da loja ("Gatos > Areia"), ou a categoria do hub. */
function tipoDoProduto(nome: string, categoria: LinhaCatalogo["category"]): string | null {
  const no = noDoProduto({ name: nome, category: categoria ? { slug: categoria.slug } : null });
  if (no) return caminho(no).map((n) => n.nome).join(" > ");
  return categoria?.name ?? null;
}

/**
 * Itens do feed: produtos simples e variações com preço de venda, com ou sem
 * estoque. O produto-pai não entra (o preço é de cada variação); ele empresta
 * link, marca, descrição, categoria e foto para as variações.
 */
export function montarItensDoFeed(linhas: LinhaCatalogo[], domain: string): ItemFeed[] {
  const base = `https://${domain}`;
  const porId = new Map(linhas.map((l) => [l.id, l]));
  const idsUsados = new Set<string>();
  const itens: ItemFeed[] = [];

  for (const l of linhas) {
    if (l.productRole === "parent") continue;
    if (!hasSellablePrice(l.salePrice)) continue;

    const pai = l.productRole === "variant" ? porId.get(l.parentId ?? "") : undefined;
    // Variação sem o pai no canal não tem página para onde apontar.
    if (l.productRole === "variant" && !pai) continue;

    const categoria = l.category ?? pai?.category ?? null;
    if (foraDoFeed(categoria?.slug)) continue;

    const titulo = corta(l.channelTitle?.trim() || nomeLegivel(l.name), LIMITE_TITULO);
    const marca = marcaPublicavel(l.brand) ?? marcaPublicavel(pai?.brand);
    const descricao = corta(
      textoLimpo(l.channelDescription ?? pai?.channelDescription ?? l.description ?? pai?.description) ||
        descricaoPadrao(titulo, marca),
      LIMITE_DESCRICAO,
    );

    const pagina = pai ?? l;
    const caminhoPagina = `/produtos/${pagina.channelSlug || pagina.id}`;
    const link = pai ? `${base}${caminhoPagina}?variante=${l.id}` : `${base}${caminhoPagina}`;

    const imagens = imagensReais(l.images).length > 0 ? imagensReais(l.images) : imagensReais(pai?.images ?? []);

    let id = l.reference?.trim() || l.id;
    if (idsUsados.has(id)) id = l.id;
    idsUsados.add(id);

    itens.push({
      id,
      title: titulo,
      description: descricao,
      link,
      imageLink: imagens[0] ? absoluta(base, imagens[0]) : null,
      additionalImageLinks: imagens.slice(1, 11).map((u) => absoluta(base, u)),
      price: l.salePrice as number,
      availability: inStockFromQty(l.stockQty) ? "in_stock" : "out_of_stock",
      gtin: gtinValido(l.barcode),
      brand: marca,
      googleProductCategory: categoriaGoogle(categoria?.slug, l.name),
      productType: tipoDoProduto(l.name, categoria),
      itemGroupId: pai ? pai.reference?.trim() || pai.id : null,
    });
  }

  return itens;
}
