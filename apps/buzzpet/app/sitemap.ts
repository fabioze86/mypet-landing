import type { MetadataRoute } from "next";
import { getSitemapProducts, getCategoriesWithProducts } from "@mypet/core/catalog";
import { clientConfig } from "@/client.config";
import { productPath } from "@mypet/core/features";
import { POLITICAS } from "@/lib/politicas";
import { ARVORE, noPorSlug, redirecionamentosAntigos } from "@/lib/arvore";
import { getContagem } from "@/lib/arvore-server";

// Carrinho (/cotacao), checkout, pedido e busca ficam fora (noindex).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, hubComProduto, contagem] = await Promise.all([
    getSitemapProducts(clientConfig.catalogChannel),
    getCategoriesWithProducts(clientConfig.catalogChannel),
    getContagem(),
  ]);

  const base = `https://${clientConfig.domain}`;

  // Árvore da loja: toda categoria com produto, mesmo fora da temporada no menu
  // (Roupas fica no ar o ano todo).
  const daLoja = ARVORE.filter((n) => (contagem.get(n.slug) ?? 0) > 0).map((n) => n.slug);

  // Categorias do hub fora da árvore (ex.: petiscos) continuam no ar e com produto;
  // as que viraram 301 não entram.
  const redirecionadas = new Set(redirecionamentosAntigos().map((r) => r.de));
  const antigas = hubComProduto
    .map((c) => c.slug)
    .filter((slug) => !noPorSlug(slug) && !redirecionadas.has(slug));

  return [
    { url: base, changeFrequency: "daily", priority: 1 },
    ...daLoja.map((slug) => ({
      url: `${base}/categoria/${slug}`,
      changeFrequency: "daily" as const,
      priority: noPorSlug(slug)?.pai ? 0.8 : 0.9,
    })),
    ...antigas.map((slug) => ({
      url: `${base}/categoria/${slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.5,
    })),
    ...products.map((p) => ({
      url: `${base}${productPath(p, clientConfig.features)}`,
      lastModified: p.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...POLITICAS.map((p) => ({
      url: `${base}/politicas/${p.slug}`,
      changeFrequency: "yearly" as const,
      priority: 0.2,
    })),
  ];
}
