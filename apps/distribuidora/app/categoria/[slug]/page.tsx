import { Suspense } from "react";
import { getChannelCategories } from "@mypet/core/catalog";
import { CategoryListing } from "@mypet/core/components/category-listing";
import type { CategoryNode } from "@mypet/core/catalog-utils";
import type { Palette } from "@mypet/core/theme";
import { clientConfig } from "@/client.config";
import { canonicalUrl } from "@mypet/core/seo";
import { StoreHeader, StoreStyles } from "../../components/store-header";

const { palette: PALETTE } = clientConfig;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const categories = await getChannelCategories(clientConfig.catalogChannel);
  const node = categories.find((c) => c.slug === slug);
  if (!node) return { title: `Categoria não encontrada — ${clientConfig.name}` };

  return {
    title: `${node.name} — ${clientConfig.name} Atacado`,
    description: `Confira os produtos de ${node.name} no atacado B2B da ${clientConfig.name}. Preços sob consulta para lojistas.`,
    alternates: { canonical: canonicalUrl(clientConfig.domain, `/categoria/${slug}`) },
    openGraph: {
      title: node.name,
      description: `Confira os produtos de ${node.name} no atacado B2B da ${clientConfig.name}.`,
    },
  };
}

export default async function CategoriaPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const categories = await getChannelCategories(clientConfig.catalogChannel);

  return (
    <div className="dp-store">
      <StoreStyles />
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        html { scroll-behavior: smooth; }
        body { margin: 0; }

        .cat-btn {
          padding: 8px 18px;
          border-radius: 100px;
          border: 1.5px solid ${PALETTE.gray200};
          background: ${PALETTE.white};
          color: ${PALETTE.gray600};
          font-family: var(--font-nunito), sans-serif;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
          white-space: nowrap;
        }
        .cat-btn:hover { border-color: ${PALETTE.pink}; color: ${PALETTE.pink}; }

        .product-card {
          background: ${PALETTE.white};
          border-radius: 16px;
          border: 1px solid ${PALETTE.gray200};
          overflow: hidden;
          transition: transform 0.2s, box-shadow 0.2s;
          cursor: pointer;
          display: flex;
          flex-direction: column;
        }
        .product-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 12px 32px rgba(26,52,114,0.12);
        }

        .unlock-btn {
          width: 100%;
          padding: 11px 0;
          background: ${PALETTE.navy};
          color: ${PALETTE.white};
          border: none;
          border-radius: 10px;
          font-family: var(--font-nunito), sans-serif;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: background 0.2s;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          letter-spacing: 0.01em;
        }
        .unlock-btn:hover { background: ${PALETTE.navyDark}; }
        .unlock-btn.revealed { background: ${PALETTE.green}; cursor: default; }

        .cta-primary {
          background: ${PALETTE.pink};
          color: ${PALETTE.white};
          border: none;
          border-radius: 100px;
          padding: 10px 22px;
          font-family: var(--font-nunito), sans-serif;
          font-size: 14px;
          font-weight: 800;
          cursor: pointer;
          transition: background 0.2s;
        }
        .cta-primary:hover { background: ${PALETTE.pinkDark}; }

        .modal-overlay {
          position: fixed; inset: 0;
          background: rgba(15,31,69,0.55);
          display: flex; align-items: center; justify-content: center;
          z-index: 999;
          padding: 16px;
        }
        .modal {
          background: ${PALETTE.white};
          border-radius: 20px;
          padding: 40px 36px;
          width: 100%;
          max-width: 440px;
        }
        .form-input {
          width: 100%;
          padding: 12px 16px;
          border: 1.5px solid ${PALETTE.gray200};
          border-radius: 10px;
          font-family: var(--font-nunito-sans), sans-serif;
          font-size: 15px;
          color: ${PALETTE.gray800};
          outline: none;
          transition: border-color 0.2s;
          margin-bottom: 12px;
        }
        .form-input:focus { border-color: ${PALETTE.pink}; }
        .form-submit {
          width: 100%;
          padding: 14px;
          background: ${PALETTE.pink};
          color: white;
          border: none;
          border-radius: 10px;
          font-family: var(--font-nunito), sans-serif;
          font-size: 16px;
          font-weight: 800;
          cursor: pointer;
          margin-top: 4px;
          transition: background 0.2s;
        }
        .form-submit:hover { background: ${PALETTE.pinkDark}; }

        @media (max-width: 640px) {
          .products-grid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; gap: 14px !important; }
          .product-card-media { aspect-ratio: 1 / 1.08 !important; }
          .modal { padding: 28px 20px; }
        }
      `}</style>

      <Suspense fallback={<StoreHeader categories={categories} />}>
        <CategoryHeader params={params} categories={categories} />
      </Suspense>

      <main style={{ maxWidth: 1200, margin: "0 auto", padding: "20px 14px 90px" }}>
        <Suspense fallback={<p style={{ color: PALETTE.gray600 }}>Carregando categoria…</p>}>
          <CategoryListingResolved
            params={params}
            searchParams={searchParams}
            channel={clientConfig.catalogChannel}
            palette={PALETTE}
            useChannelCategories
          />
        </Suspense>
      </main>

      <footer style={{ background: PALETTE.navyDark, padding: "32px 24px" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 20 }}>{clientConfig.logo.emoji}</span>
            <span style={{ color: "rgba(255,255,255,0.85)", fontWeight: 700, fontSize: 14 }}>{clientConfig.name} — {clientConfig.tagline}</span>
          </div>
          <a href="https://www.mypetbrasil.com" target="_blank" rel="noopener" style={{ color: "rgba(255,255,255,0.85)", fontSize: 13, fontWeight: 700, textDecoration: "underline" }}>Conheça o site oficial: www.mypetbrasil.com</a>
          <span style={{ color: "rgba(255,255,255,0.4)", fontSize: 13 }}>© 2026 {clientConfig.name}. Todos os direitos reservados.</span>
        </div>
      </footer>
    </div>
  );
}

async function CategoryListingResolved({
  params,
  searchParams,
  channel,
  palette,
  useChannelCategories,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
  channel: string;
  palette: Palette;
  useChannelCategories?: boolean;
}) {
  const { slug } = await params;
  const { page } = await searchParams;
  return (
    <CategoryListing
      slug={slug}
      page={page}
      channel={channel}
      palette={palette}
      domain={clientConfig.domain}
      useChannelCategories={useChannelCategories}
      addControl="stepper"
    />
  );
}

async function CategoryHeader({
  params,
  categories,
}: {
  params: Promise<{ slug: string }>;
  categories: CategoryNode[];
}) {
  const { slug } = await params;
  return <StoreHeader categories={categories} activeSlug={slug} />;
}
