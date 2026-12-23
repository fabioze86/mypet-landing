import type { ProductVariant } from "./catalog-utils";
import type { ClientConfig } from "./theme";
import { hasSellablePrice } from "./retail";
import { gtinValido } from "./google-feed";

export type PdpProductForSeo = {
  id: string;
  name: string;
  brand: string | null;
  description: string | null;
  img: string;
  productRole: "simple" | "parent" | "variant";
  variants: ProductVariant[];
  sku?: string;
  barcode?: string | null;
  salePrice?: number | null;
  stockQty?: number | null;
  /** Slug da URL (só quem usa features.productUrl "slug" preenche); ausente = /produtos/<id>. */
  slug?: string | null;
};

export function canonicalUrl(domain: string, path: string): string {
  return `https://${domain}${path}`;
}

function absoluteImageUrl(domain: string, img: string): string {
  return img.startsWith("http") ? img : canonicalUrl(domain, img);
}

/** Política de devolução da loja, publicada em cada oferta (Google Merchant pede). */
export type ReturnPolicy = { days: number };

export type ProductJsonLdOpts = {
  offers?: boolean;
  returnPolicy?: ReturnPolicy;
  /** Caminho da página do produto (ex.: "/peitoral-seda/p"). Ausente = /produtos/<slug ou id>. */
  path?: string;
};

function returnPolicyLd(policy: ReturnPolicy | undefined) {
  if (!policy) return {};
  return {
    hasMerchantReturnPolicy: {
      "@type": "MerchantReturnPolicy",
      applicableCountry: "BR",
      returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
      merchantReturnDays: policy.days,
      returnMethod: "https://schema.org/ReturnByMail",
      returnFees: "https://schema.org/FreeReturn",
    },
  };
}

// Valores do cadastro que não são marca: publicar como Brand confunde Google e IA.
const MARCAS_GENERICAS = new Set(["marca propria", "sem marca", "generico", "generica", "diversos", "outros"]);

/** A marca do cadastro, ou null quando vazia ou gen\u00e9rica ("Marca pr\u00f3pria", "Diversos"...). Mesma regra no JSON-LD e no feed. */
export function marcaPublicavel(brand: string | null | undefined): string | null {
  const nome = brand?.trim();
  if (!nome) return null;
  const chave = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return MARCAS_GENERICAS.has(chave) ? null : nome;
}

/** `gtin` (aceita EAN-8, EAN-13 e GTIN-14) só com dígito verificador certo: código inválido reprova o item no Merchant Center. */
function gtinLd(barcode: string | null | undefined) {
  const gtin = gtinValido(barcode);
  return gtin ? { gtin } : {};
}

function brandLd(brand: string | null) {
  const nome = marcaPublicavel(brand);
  return nome ? { brand: { "@type": "Brand", name: nome } } : {};
}

function offerLd(
  price: number,
  stockQty: number | null | undefined,
  url: string,
  returnPolicy: ReturnPolicy | undefined,
) {
  return {
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "BRL",
      price: price.toFixed(2),
      availability:
        (stockQty ?? 0) > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      ...returnPolicyLd(returnPolicy),
    },
  };
}

function variantOffer(v: ProductVariant, url: string, returnPolicy?: ReturnPolicy) {
  if (!hasSellablePrice(v.salePrice)) return {};
  return offerLd(v.salePrice as number, v.stockQty, url, returnPolicy);
}

/** `offers: true` (opt-in, só loja de varejo) põe preço e estoque em cada variação. */
export function productGroupJsonLd(
  product: PdpProductForSeo,
  domain: string,
  opts?: ProductJsonLdOpts,
) {
  if (product.productRole !== "parent" || product.variants.length === 0) return null;

  const variesBy = [...new Set(product.variants.flatMap((v) => v.axis.map((a) => a.eixo)))];
  const productUrl = canonicalUrl(domain, opts?.path ?? `/produtos/${product.slug || product.id}`);

  return {
    "@context": "https://schema.org",
    "@type": "ProductGroup",
    name: product.name,
    ...(product.description ? { description: product.description } : {}),
    ...brandLd(product.brand),
    productGroupID: product.id,
    variesBy,
    url: productUrl,
    image: absoluteImageUrl(domain, product.img),
    hasVariant: product.variants.map((v) => ({
      "@type": "Product",
      name: v.name,
      ...(v.sku ? { sku: v.sku } : {}),
      ...gtinLd(v.barcode),
      image: absoluteImageUrl(domain, v.img),
      url: `${productUrl}?variante=${v.id}`,
      ...(opts?.offers ? variantOffer(v, `${productUrl}?variante=${v.id}`, opts.returnPolicy) : {}),
    })),
  };
}

export function productJsonLd(
  product: PdpProductForSeo,
  domain: string,
  opts?: ProductJsonLdOpts,
) {
  if (product.productRole === "parent") return null;
  const url = canonicalUrl(domain, opts?.path ?? `/produtos/${product.slug || product.id}`);
  const price = hasSellablePrice(product.salePrice) ? product.salePrice : null;
  const offers = opts?.offers && price !== null
    ? offerLd(price, product.stockQty, url, opts.returnPolicy)
    : {};
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.sku || product.id,
    ...gtinLd(product.barcode),
    ...brandLd(product.brand),
    ...(product.description ? { description: product.description } : {}),
    image: absoluteImageUrl(domain, product.img),
    url,
    ...offers,
  };
}

export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function breadcrumbJsonLd(
  items: { name: string; path: string }[],
  domain: string,
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: canonicalUrl(domain, item.path),
    })),
  };
}

/** FAQPage: perguntas e respostas visíveis na página (o texto tem que ser o mesmo). */
export function faqPageJsonLd(perguntas: { pergunta: string; resposta: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: perguntas.map((q) => ({
      "@type": "Question",
      name: q.pergunta,
      acceptedAnswer: { "@type": "Answer", text: q.resposta },
    })),
  };
}

export type OrganizationLegal = {
  legalName: string;
  taxID: string;
  email: string;
  telephone: string;
  address: { streetAddress: string; addressLocality: string; addressRegion: string; postalCode: string };
};

export function organizationJsonLd(config: ClientConfig, legal?: OrganizationLegal) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: config.name,
    url: canonicalUrl(config.domain, ""),
    logo: canonicalUrl(config.domain, "/opengraph-image"),
    ...(legal
      ? {
          legalName: legal.legalName,
          taxID: legal.taxID,
          email: legal.email,
          telephone: legal.telephone,
          address: { "@type": "PostalAddress", addressCountry: "BR", ...legal.address },
        }
      : {}),
  };
}

/** Normaliza uma descrição (remove HTML, colapsa espaços) e trunca para meta description. */
export function metaDescription(
  raw: string | null | undefined,
  fallback: string,
  maxLen = 155,
): string {
  const text = (raw ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  if (!text) return fallback;
  if (text.length <= maxLen) return text;
  const truncated = text.slice(0, maxLen);
  const lastSpace = truncated.lastIndexOf(" ");
  const base = lastSpace > 40 ? truncated.slice(0, lastSpace) : truncated;
  return `${base.trim()}…`;
}

const CONECTIVOS = new Set(["a", "o", "e", "de", "da", "do", "das", "dos", "em", "com", "sem", "para", "por", "p/", "c/"]);
const TAMANHOS = new Set(["PP", "P", "M", "G", "GG", "XG", "XGG", "EG"]);
const UNIDADE = /^(\d+(?:[.,]\d+)?)(KG|G|MG|ML|L|CM|MM|M)$/i;

/**
 * Nome do cadastro em caixa alta ("AREIA WISECAT FINA 2KG") para leitura
 * ("Areia Wisecat Fina 2 kg"). Só age quando o nome não tem letra minúscula.
 * Abreviações do ERP (COMED, HIG) continuam abreviadas: o ideal é o title do canal.
 */
export function nomeLegivel(nome: string): string {
  if (/\p{Ll}/u.test(nome)) return nome;
  return nome
    .trim()
    .split(/\s+/)
    .map((palavra, i) => {
      const u = UNIDADE.exec(palavra);
      if (u) {
        const unidade = u[2].toUpperCase() === "L" ? "L" : u[2].toLowerCase();
        return `${u[1]} ${unidade}`;
      }
      if (/^\d+X\d+$/i.test(palavra)) return palavra.toLowerCase();
      if (/\d/.test(palavra) || /^\(.*\)$/.test(palavra) || TAMANHOS.has(palavra)) return palavra;
      const minuscula = palavra.toLocaleLowerCase("pt-BR");
      if (i > 0 && CONECTIVOS.has(minuscula)) return minuscula;
      return minuscula.charAt(0).toLocaleUpperCase("pt-BR") + minuscula.slice(1);
    })
    .join(" ");
}
