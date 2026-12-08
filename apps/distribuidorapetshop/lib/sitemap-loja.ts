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
