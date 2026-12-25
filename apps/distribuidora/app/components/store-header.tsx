import { Suspense } from "react";
import Link from "next/link";
import { CatalogSearchBox } from "@mypet/core/components/catalog-search-box";
import { CartBadge } from "@mypet/core/components/cart-badge";
import { topLevelCategories, type CategoryNode } from "@mypet/core/catalog-utils";
import { clientConfig } from "@/client.config";

const { palette: PALETTE } = clientConfig;

/** Categoria de topo a que o slug pertence (o próprio slug, se já for de topo). */
function topLevelSlugOf(categories: CategoryNode[], slug?: string): string | undefined {
  if (!slug) return undefined;
  const byId = new Map(categories.map((c) => [c.id, c]));
  let node = categories.find((c) => c.slug === slug);
  while (node && node.parentId !== null) node = byId.get(node.parentId);
  return node?.slug;
}

// Cabeçalho azul fixo: marca, busca e carrinho numa linha; categorias em pílulas
// logo abaixo. Substitui SiteNav + busca + chips do core só neste app.
export function StoreHeader({
  categories,
  initialQuery,
  brand,
  activeSlug,
}: {
  categories: CategoryNode[];
  initialQuery?: string;
  brand?: string;
  /** Slug da categoria aberta; sem ele, "Todas" fica marcada. */
  activeSlug?: string;
}) {
  const topLevel = topLevelCategories(categories);
  const activeTop = topLevelSlugOf(categories, activeSlug);

  return (
    <header className="store-header">
      <div className="store-header-inner">
        <div className="store-header-row">
          <Link href="/" className="store-header-brand" aria-label={`${clientConfig.name} — início`}>
            <span className="store-header-brand-name">
              {clientConfig.logo.emoji} DISTRIBUIDORA
            </span>
            <span className="store-header-brand-tagline">{clientConfig.name}</span>
          </Link>
          <div className="store-header-search">
            {/* A busca lê a URL (usePathname): sem Suspense próprio, o cabeçalho usado como
                fallback de rota dinâmica quebra o prerender. */}
            <Suspense fallback={null}>
              <CatalogSearchBox appearance="header" targetPath="/" initialQuery={initialQuery} brand={brand} />
            </Suspense>
          </div>
          <CartBadge />
        </div>
        {topLevel.length > 0 && (
          <nav className="store-header-cats" aria-label="Categorias">
            <Link href="/" className={activeTop ? "store-cat" : "store-cat active"} aria-current={activeTop ? undefined : "page"}>
              Todas
            </Link>
            {topLevel.map((c) => (
              <Link
                key={c.id}
                href={`/categoria/${c.slug}`}
                className={c.slug === activeTop ? "store-cat active" : "store-cat"}
                aria-current={c.slug === activeTop ? "page" : undefined}
              >
                {c.name}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}

/** Estilos do cabeçalho e dos cards compactos; inclua uma vez por página. */
export function StoreStyles() {
  return (
    <style>{`
      .dp-store {
        background: #f4f5f8;
        min-height: 100vh;
        color: ${PALETTE.gray800};
        font-family: var(--font-store);
      }

      /* CABEÇALHO */
      .store-header {
        position: sticky; top: 0; z-index: 100;
        background: ${PALETTE.navy};
        box-shadow: 0 2px 14px rgba(15,31,69,0.3);
      }
      .store-header-inner { max-width: 1200px; margin: 0 auto; padding: 11px 14px 10px; }
      .store-header-row { display: flex; align-items: center; gap: 10px; margin-bottom: 9px; }
      .store-header-brand { flex-shrink: 0; display: flex; flex-direction: column; text-decoration: none; }
      .store-header-brand-name { color: ${PALETTE.pink}; font-weight: 900; font-size: 13px; line-height: 1.1; }
      .store-header-brand-tagline { color: rgba(255,255,255,0.55); font-size: 9px; letter-spacing: 0.12em; text-transform: uppercase; }
      .store-header-search { flex: 1; min-width: 0; }
      .catalog-search-input--header::placeholder { color: rgba(255,255,255,0.45); }
      .catalog-search-input--header:focus { border-color: rgba(255,255,255,0.5) !important; }
      .store-header-cats {
        display: flex; gap: 8px; overflow-x: auto; padding-bottom: 2px;
        scrollbar-width: none; -webkit-overflow-scrolling: touch;
      }
      .store-header-cats::-webkit-scrollbar { display: none; }
      .store-cat {
        flex-shrink: 0; padding: 5px 12px; border-radius: 20px;
        background: rgba(255,255,255,0.12); color: #fff;
        font-size: 12px; font-weight: 500; text-decoration: none; white-space: nowrap;
        transition: background 0.15s;
      }
      .store-cat:hover { background: rgba(255,255,255,0.2); }
      .store-cat.active { background: ${PALETTE.pink}; color: #fff; font-weight: 700; }

      /* TÍTULOS DE SEÇÃO */
      .section-h { font-size: 15px; font-weight: 700; color: ${PALETTE.navy}; margin: 0 0 4px; }
      .section-sub { font-size: 12px; color: ${PALETTE.gray400}; margin: 0 0 12px; }

      /* GRADE E CARDS COMPACTOS */
      .dp-store .products-grid {
        grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)) !important;
        gap: 10px !important;
      }
      .dp-store .product-card {
        background: #fff; border: none; border-radius: 14px; overflow: hidden;
        box-shadow: 0 1px 6px rgba(0,0,0,0.08);
        display: flex; flex-direction: column;
        transition: box-shadow 0.2s;
      }
      .dp-store .product-card:hover { transform: none; box-shadow: 0 4px 16px rgba(15,31,69,0.12); }
      .dp-store .product-card > a { flex: 1; }
      .dp-store .product-card-media {
        aspect-ratio: 1 / 1 !important;
        margin: 9px 9px 0; width: auto !important;
        background: ${PALETTE.gray50} !important; border-radius: 10px;
      }
      .dp-store .product-card-body { padding: 8px 9px 0 !important; }
      .dp-store .product-card-sku {
        font-size: 9px !important; font-weight: 400 !important; color: #b0b6c3 !important;
        letter-spacing: 0 !important; text-transform: none !important; margin-bottom: 2px !important;
      }
      .dp-store .product-card-name {
        font-size: 12px !important; font-weight: 600 !important; color: #1a1a1a !important;
        line-height: 1.35 !important; margin-bottom: 6px !important;
      }
      .dp-store .product-card-actions { padding: 0 9px 9px !important; }
      .dp-store .product-card-actions > div:first-child { margin-bottom: 7px !important; }
      .dp-store .product-card-category { display: none !important; }
      .dp-store .product-card-price { font-size: 15px !important; font-weight: 800 !important; color: ${PALETTE.navy} !important; }
      .dp-store .cart-stepper-add,
      .dp-store .cart-stepper-group { height: 32px !important; margin-top: 0 !important; border-radius: 8px !important; }
      .dp-store .cart-stepper-add { background: ${PALETTE.navy} !important; font-family: inherit !important; font-size: 12px !important; font-weight: 700 !important; }
      .dp-store .cart-stepper-group { background: ${PALETTE.navy} !important; }
      .dp-store .cart-stepper-group button { width: 34px !important; height: 32px !important; font-size: 16px !important; }
      .dp-store .cart-stepper-group span { font-size: 13px !important; }

      @media (max-width: 640px) {
        .dp-store .products-grid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
      }
      @media (min-width: 900px) {
        .store-header-inner { padding: 12px 24px 10px; }
        .store-header-brand-name { font-size: 15px; }
        .dp-store .products-grid { grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)) !important; gap: 14px !important; }
      }
    `}</style>
  );
}
