import { Suspense } from "react";
import { getCategories } from "@mypet/core/catalog";
import { getMenuCategorias, getProdutosLoja } from "@/lib/arvore-server";
import { noPorSlug, produtosDoNo } from "@/lib/arvore";
import { textoCategoria } from "@/lib/textos-categorias";
import { ListagemArvore } from "./listagem-arvore";
import { CategoryListing } from "@mypet/core/components/category-listing";
import { SiteNav } from "@mypet/core/components/site-nav";
import { BLOG_HREF } from "@/lib/blog-origin";
import { SearchBar } from "@mypet/core/components/search-bar";
import type { Palette } from "@mypet/core/theme";
import { clientConfig } from "@/client.config";
import { canonicalUrl } from "@mypet/core/seo";

const { palette: PALETTE } = clientConfig;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string; tipo?: string }>;
}) {
  const { slug } = await params;
  const { page, tipo } = await searchParams;
  const canonical = canonicalUrl(clientConfig.domain, `/categoria/${slug}`);

  const no = noPorSlug(slug);
  if (no) {
    const texto = textoCategoria(no);
    const vazio = produtosDoNo(no, await getProdutosLoja()).length === 0;
    const faceta = no.facetas?.find((f) => f.slug === tipo);
    const pagina = Number(page) > 1 ? ` — página ${Number(page)}` : "";
    // Filtro rápido (?tipo=) e páginas seguintes apontam o canônico para a categoria;
    // categoria ainda sem produto fica fora do Google até ter.
    return {
      title: { absolute: `${texto.titulo}${faceta ? ` (${faceta.nome})` : ""}${pagina}` },
      description: texto.descricao,
      alternates: { canonical },
      openGraph: { title: texto.titulo, description: texto.descricao },
      ...(vazio ? { robots: { index: false, follow: true } } : {}),
    };
  }

  const categories = await getCategories();
  const node = categories.find((c) => c.slug === slug);
  if (!node) return { title: `Categoria não encontrada — ${clientConfig.name}` };
  return {
    title: `${node.name} — ${clientConfig.name}`,
    description: `Produtos de ${node.name} na ${clientConfig.name}. Preços à vista e entrega para todo o Brasil.`,
    alternates: { canonical },
    openGraph: { title: node.name, description: `Produtos de ${node.name} na ${clientConfig.name}.` },
  };
}

export default async function CategoriaPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string; tipo?: string }>;
}) {
  const categories = await getMenuCategorias();

  return (
    <div style={{ background: PALETTE.gray50, minHeight: "100vh", color: PALETTE.gray800 }}>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { margin: 0; }
        h1 { font-family: var(--font-baloo), sans-serif; font-weight: 800 !important; }
        .cat-btn {
          padding: 8px 18px; border-radius: 100px; border: 2px solid ${PALETTE.navy};
          background: ${PALETTE.white}; color: ${PALETTE.navy};
          font-family: var(--font-nunito), sans-serif; font-size: 14px; font-weight: 700;
          cursor: pointer; text-decoration: none; transition: background 0.15s, color 0.15s;
        }
        .cat-btn:hover { background: ${PALETTE.navy}; color: ${PALETTE.gray50}; }
        .product-card {
          background: ${PALETTE.white}; border-radius: 16px; border: 1px solid ${PALETTE.gray200};
          overflow: hidden; display: flex; flex-direction: column; cursor: pointer;
          transition: transform 0.2s, box-shadow 0.2s;
        }
        .product-card:hover { transform: translateY(-4px); box-shadow: 0 12px 32px rgba(36,18,51,0.12); }
        @media (max-width: 640px) {
          .products-grid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; gap: 14px !important; }
        }
      `}</style>
      <SiteNav categories={categories} audienceLabel={null} blogHref={BLOG_HREF} />
      <SearchBar action="/busca" />
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "24px" }}>
        <Suspense fallback={<p style={{ color: PALETTE.gray600 }}>Carregando…</p>}>
          <CategoryListingResolved
            params={params}
            searchParams={searchParams}
            channel={clientConfig.catalogChannel}
            palette={PALETTE}
          />
        </Suspense>
      </div>
    </div>
  );
}

async function CategoryListingResolved({
  params,
  searchParams,
  channel,
  palette,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string; tipo?: string }>;
  channel: string;
  palette: Palette;
}) {
  const { slug } = await params;
  const { page, tipo } = await searchParams;
  if (noPorSlug(slug)) return <ListagemArvore slug={slug} tipo={tipo} page={page} />;
  // Categorias do hub fora da árvore da loja (ex.: petiscos, shampoos) continuam no ar.
  return (
    <CategoryListing
      slug={slug}
      page={page}
      channel={channel}
      palette={palette}
      domain={clientConfig.domain}
      features={clientConfig.features}
    />
  );
}
