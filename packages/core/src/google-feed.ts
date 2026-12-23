// Peças comuns do feed de produtos do Google Merchant Center (listagens gratuitas e Shopping).
// Cada loja monta os próprios itens (link, preço e categoria têm de bater com a página dela)
// e usa daqui: taxonomia do Google, validação de GTIN, limpeza de texto e o XML.
// Nasceu no feed da AZ Pet Shop (spec 2026-11-01-azpetshop-google-shopping-design.md, fase 3).

import { PLACEHOLDER_IMAGE } from "./catalog-utils";

export type ItemFeed = {
  id: string;
  title: string;
  description: string;
  link: string;
  imageLink: string | null;
  additionalImageLinks: string[];
  /** Preço cobrado (com promoção, se houver). */
  price: number;
  /** Preço cheio quando há promoção: vira g:price, e `price` vira g:sale_price. */
  listPrice?: number | null;
  availability: "in_stock" | "out_of_stock";
  gtin: string | null;
  brand: string | null;
  googleProductCategory: number;
  productType: string | null;
  itemGroupId: string | null;
};

// ---------------------------------------------------------------------------
// Categorias: categoria do hub (+ nome do produto) → taxonomia do Google.
// IDs conferidos em https://www.google.com/basepages/producttype/taxonomy-with-ids.pt-BR.txt (2026-12-12).

/**
 * Categorias que não vão para o Google. Medicamento veterinário, vermífugo e
 * antiparasitário caem na política de medicamentos do Merchant Center, que pode
 * suspender a conta inteira. Ficam fora até decisão do dono.
 */
const FORA_DO_FEED = [/^veterinaria-(?!colar-elizabetano)/];

export function foraDoFeed(slugHub: string | null | undefined): boolean {
  return Boolean(slugHub && FORA_DO_FEED.some((r) => r.test(slugHub)));
}

type Regra = { slug: RegExp; nome?: RegExp; id: number };

// Primeira regra que casa vence: as mais específicas (por nome) vêm antes.
const REGRAS: Regra[] = [
  { slug: /^/, nome: /FRALDA|CALCINHA/, id: 499900 }, // Fraldas para cachorros (qualquer categoria)
  { slug: /^caes-higiene-tapete-higienico$/, id: 6846 }, // Tapetes de adestramento
  { slug: /^caes-higiene-sanitario-canino$/, id: 505304 }, // Suportes para tapete de adestramento
  { slug: /^caes-higiene-educadores-sanitarios$/, id: 505311 }, // Sprays e soluções de adestramento
  { slug: /^caes-higiene-coleta-de-fezes/, id: 8070 }, // Sacos para fezes
  { slug: /^caes-higiene-lenco-umedecido$/, id: 499917 }, // Lenços umedecidos
  { slug: /^caes-higiene-higiene-bucal$/, id: 7144 }, // Higiene bucal
  { slug: /^caes-higiene-colonias-e-perfumes$/, id: 503733 }, // Perfumes e desodorantes
  { slug: /shampoo|sabonete|pre-banho|tratamento-e-hidratacao/, id: 6406 }, // Xampu e condicionador
  { slug: /escovas-pentes/, id: 6385 }, // Pentes e escovas
  { slug: /^banho-tosa-|^caes-higiene-/, id: 6383 }, // Suprimentos de higiene e beleza
  { slug: /^gatos-(banheiros-e-areias|higiene)$/, nome: /AREIA|GRANULADO|SILICA|SÍLICA/, id: 4999 }, // Areia
  { slug: /^gatos-(banheiros-e-areias|higiene)$/, id: 5000 }, // Caixas de areia
  { slug: /^gatos-arranhadores$/, id: 4997 }, // Móveis para gatos
  { slug: /^gatos-brinquedos$/, id: 5001 },
  { slug: /^caes-brinquedos$/, id: 5010 },
  { slug: /^gatos-petiscos/, id: 5002 },
  { slug: /^caes-petiscos/, id: 5011 },
  { slug: /comedouros-e-bebedouros/, id: 6252 }, // Tigelas, alimentadores e bebedouros
  { slug: /^gatos-moda-e-conforto-camas/, id: 4433 },
  { slug: /^caes-moda-e-conforto-camas/, id: 4434 },
  { slug: /^gatos-moda-e-conforto/, id: 5082 }, // Vestuário para gatos
  { slug: /^caes-moda-e-conforto/, id: 5004 }, // Vestuário para cães
  { slug: /focinheira/, id: 5144 },
  { slug: /coleiras-e-peitorais|^caes-acessorios$/, nome: /GUIA/, id: 6249 }, // Guias
  { slug: /coleiras-e-peitorais|^caes-acessorios$/, id: 6250 }, // Coleiras e peitorais
  { slug: /^veterinaria-colar-elizabetano$/, id: 5145 }, // Colares médicos
  { slug: /^roedores-/, id: 5013 },
  { slug: /^aquarismo-.*filtragem/, id: 5020 },
  { slug: /^aquarismo-/, id: 6 },
  { slug: /^gatos-/, id: 4 },
  { slug: /^caes-/, id: 5 },
];

const PET_SUPPLIES = 2;

export function categoriaGoogle(slugHub: string | null | undefined, nome: string): number {
  const n = nome.toUpperCase();
  const s = slugHub ?? "";
  // "GUIA" só conta como guia quando não é um conjunto com coleira/peitoral.
  for (const r of REGRAS) {
    if (!r.slug.test(s)) continue;
    if (r.nome && !r.nome.test(n)) continue;
    if (r.id === 6249 && /COLEIRA|PEITORAL/.test(n)) continue;
    return r.id;
  }
  return PET_SUPPLIES;
}

// ---------------------------------------------------------------------------
// GTIN: só publica código com dígito verificador certo. GTIN inválido reprova o
// item; sem GTIN o item ainda entra (com marca). Vale para o feed e para o JSON-LD.

export function gtinValido(codigo: string | null | undefined): string | null {
  const c = codigo?.trim() ?? "";
  if (!/^(\d{8}|\d{12,14})$/.test(c)) return null;
  if (/^0+$/.test(c)) return null;
  const digitos = c.split("").map(Number);
  const verificador = digitos.pop() as number;
  const soma = digitos
    .reverse()
    .reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (soma % 10)) % 10 === verificador ? c : null;
}

// ---------------------------------------------------------------------------
// Texto

export const LIMITE_TITULO = 150;
export const LIMITE_DESCRICAO = 5000;

export function corta(texto: string, limite: number): string {
  if (texto.length <= limite) return texto;
  const cortado = texto.slice(0, limite - 1);
  const ultimoEspaco = cortado.lastIndexOf(" ");
  return `${(ultimoEspaco > limite * 0.6 ? cortado.slice(0, ultimoEspaco) : cortado).trimEnd()}…`;
}

export function textoLimpo(texto: string | null | undefined): string {
  return (texto ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|li|div|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function descricaoPadrao(titulo: string, marca: string | null): string {
  return marca ? `${titulo}, da marca ${marca}.` : `${titulo}.`;
}

// ---------------------------------------------------------------------------
// Imagens

export function urlAbsoluta(base: string, url: string): string {
  return url.startsWith("http") ? url : `${base}${url}`;
}

export function imagensReais(imagens: string[]): string[] {
  return imagens.filter((u) => u && u !== PLACEHOLDER_IMAGE);
}

// ---------------------------------------------------------------------------
// XML (RSS 2.0 com o namespace g:)

// Caracteres de controle que o XML 1.0 não aceita.
const INVALIDOS_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;

export function escapaXml(texto: string): string {
  return texto
    .replace(INVALIDOS_XML, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function tag(nome: string, valor: string | number | null | undefined): string {
  if (valor === null || valor === undefined || valor === "") return "";
  return `<${nome}>${escapaXml(String(valor))}</${nome}>`;
}

const brl = (v: number) => `${v.toFixed(2)} BRL`;

function itemXml(i: ItemFeed): string {
  const promocao = i.listPrice != null && i.listPrice > i.price;
  return [
    "<item>",
    tag("g:id", i.id),
    tag("g:title", i.title),
    tag("g:description", i.description),
    tag("g:link", i.link),
    tag("g:image_link", i.imageLink),
    ...i.additionalImageLinks.map((u) => tag("g:additional_image_link", u)),
    tag("g:price", brl(promocao ? (i.listPrice as number) : i.price)),
    promocao ? tag("g:sale_price", brl(i.price)) : "",
    tag("g:availability", i.availability),
    tag("g:condition", "new"),
    tag("g:gtin", i.gtin),
    tag("g:brand", i.brand),
    // Sem GTIN e sem marca, o Google exige declarar que não há identificador.
    !i.gtin && !i.brand ? tag("g:identifier_exists", "no") : "",
    tag("g:google_product_category", i.googleProductCategory),
    tag("g:product_type", i.productType),
    tag("g:item_group_id", i.itemGroupId),
    "</item>",
  ].join("");
}

export function feedXml(itens: ItemFeed[], loja: { name: string; domain: string }): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    "<channel>",
    tag("title", loja.name),
    tag("link", `https://${loja.domain}`),
    tag("description", `Produtos da ${loja.name}`),
    ...itens.map(itemXml),
    "</channel>",
    "</rss>",
  ].join("\n");
}
