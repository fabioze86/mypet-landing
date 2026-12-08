import type { MetadataRoute } from "next";
import { clientConfig } from "@/client.config";
import { getArvoreLoja } from "@/lib/categorias-server";
import { POLITICAS } from "@/lib/politicas";
import { entradasSitemap } from "@/lib/sitemap-loja";
import { getVitrine } from "@/lib/vitrine-server";

// Cesta, checkout, pedido e busca ficam fora (noindex).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [itens, arvore] = await Promise.all([getVitrine(), getArvoreLoja()]);
  return entradasSitemap({ dominio: clientConfig.domain, itens, arvore, politicas: POLITICAS });
}
