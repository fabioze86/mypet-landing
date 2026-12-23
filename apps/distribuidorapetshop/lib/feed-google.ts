// Feed de produtos para o Google Merchant Center (listagens gratuitas e Shopping):
// https://www.distribuidorapetshop.com.br/feeds/google.xml
//
// Este módulo é puro (sem banco): recebe as linhas do catálogo e devolve os itens.
// A consulta fica em feed-google-server.ts; taxonomia, GTIN, texto e XML vêm do core.
//
// Regras que têm de bater com a página do produto (senão o Google reprova o item):
// - preço: o efetivo do canal, com promoção válida (effectivePrice, o mesmo de produto.ts);
//   havendo promoção, o preço cheio vai em g:price e o promocional em g:sale_price;
// - disponibilidade: estoque > 0 (nulo = indisponível, como a vitrine e o JSON-LD);
// - link: /{slug}/p; variação: /{slug do pai}/p?variante=<id>, que a página abre selecionada.

import { effectivePrice } from "@mypet/core/channel-price";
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
  urlAbsoluta,
  type ItemFeed,
} from "@mypet/core/google-feed";
import { marcaPublicavel, nomeLegivel } from "@mypet/core/seo";
import { caminhoAte, type NoLoja } from "./categorias";
import { urlProduto } from "./seo-loja";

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
  promoPrice: number | null;
  channelTitle: string | null;
  channelDescription: string | null;
  channelSlug: string | null;
};

/** Caminho na árvore da loja ("Cães > Coleiras e peitorais"), ou o nome da categoria do hub. */
function tipoDoProduto(arvore: NoLoja[], categoria: LinhaCatalogo["category"]): string | null {
  if (!categoria) return null;
  const caminho = caminhoAte(arvore, categoria.slug);
  return caminho.length > 0 ? caminho.map((n) => n.nome).join(" > ") : categoria.name;
}

/**
 * Itens do feed: produtos simples e variações com preço, com ou sem estoque.
 * O produto-pai não entra (o preço é de cada variação); ele empresta link, marca,
 * descrição, categoria e foto para as variações. Sem slug do canal não há página: fica fora.
 */
export function montarItensDoFeed(linhas: LinhaCatalogo[], p: { dominio: string; arvore: NoLoja[] }): ItemFeed[] {
  const base = `https://${p.dominio}`;
  const porId = new Map(linhas.map((l) => [l.id, l]));
  const idsUsados = new Set<string>();
  const itens: ItemFeed[] = [];

  for (const l of linhas) {
    if (l.productRole === "parent") continue;
    const preco = effectivePrice({ sale_price: l.salePrice, promo_price: l.promoPrice });
    if (!preco) continue;

    const pai = l.productRole === "variant" ? porId.get(l.parentId ?? "") : undefined;
    if (l.productRole === "variant" && !pai) continue;

    const slugPagina = (pai ?? l).channelSlug;
    if (!slugPagina) continue;

    const categoria = l.category ?? pai?.category ?? null;
    if (foraDoFeed(categoria?.slug)) continue;

    const titulo = corta(l.channelTitle?.trim() || nomeLegivel(l.name), LIMITE_TITULO);
    const marca = marcaPublicavel(l.brand) ?? marcaPublicavel(pai?.brand);
    const descricao = corta(
      textoLimpo(l.channelDescription ?? pai?.channelDescription ?? l.description ?? pai?.description) ||
        descricaoPadrao(titulo, marca),
      LIMITE_DESCRICAO,
    );

    const link = `${base}${urlProduto(slugPagina)}${pai ? `?variante=${l.id}` : ""}`;
    const imagens = imagensReais(l.images).length > 0 ? imagensReais(l.images) : imagensReais(pai?.images ?? []);

    let id = l.reference?.trim() || l.id;
    if (idsUsados.has(id)) id = l.id;
    idsUsados.add(id);

    itens.push({
      id,
      title: titulo,
      description: descricao,
      link,
      imageLink: imagens[0] ? urlAbsoluta(base, imagens[0]) : null,
      additionalImageLinks: imagens.slice(1, 11).map((u) => urlAbsoluta(base, u)),
      price: preco.price,
      listPrice: preco.listPrice,
      availability: (l.stockQty ?? 0) > 0 ? "in_stock" : "out_of_stock",
      gtin: gtinValido(l.barcode),
      brand: marca,
      googleProductCategory: categoriaGoogle(categoria?.slug, l.name),
      productType: tipoDoProduto(p.arvore, categoria),
      itemGroupId: pai ? pai.reference?.trim() || pai.id : null,
    });
  }

  return itens;
}
