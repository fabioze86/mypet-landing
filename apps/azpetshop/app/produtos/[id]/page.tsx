import { Suspense } from "react";
import { getProductById, getProductIdBySlug } from "@mypet/core/catalog";
import { formatBRL } from "@mypet/core/catalog-utils";
import { getMenuCategorias } from "@/lib/arvore-server";
import { caminho, noDoProduto, precoPorUnidade, type Unidade } from "@/lib/arvore";
import { Breadcrumb } from "../../breadcrumb";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ehUuid } from "@/lib/produto-url";
import { SiteNav } from "@mypet/core/components/site-nav";
import { BLOG_HREF } from "@/lib/blog-origin";
import { SearchBar } from "@mypet/core/components/search-bar";
import { inStockFromQty } from "@mypet/core/retail";
import { checkoutOptions } from "@mypet/core/features";
import { ProductVariantPanel } from "@mypet/core/components/product-variant-panel";
import { ehProgramavel } from "@/lib/programada";
import {
  canonicalUrl,
  metaDescription,
  productJsonLd,
  productGroupJsonLd,
  jsonLdScript,
  nomeLegivel,
} from "@mypet/core/seo";
import { clientConfig } from "@/client.config";

const { palette: PALETTE } = clientConfig;

// Prazo de arrependimento da política de trocas (lib/politicas.ts), publicado no schema.
const DIAS_PARA_DEVOLUCAO = 7;

/** Título escrito para o canal; sem ele, o nome do cadastro sem caixa alta. */
function nomeDoProduto(product: { name: string; channelTitle: string | null }): string {
  return product.channelTitle?.trim() || nomeLegivel(product.name);
}

/** O segmento da URL é o slug do canal; o uuid antigo ainda abre (o proxy já redireciona). */
async function buscarProduto(segmento: string) {
  const id = ehUuid(segmento) ? segmento : await getProductIdBySlug(segmento, clientConfig.catalogChannel);
  return id ? getProductById(id, clientConfig.catalogChannel) : null;
}

function caminhoDoProduto(product: { id: string; channelSlug: string | null }): string {
  return `/produtos/${product.channelSlug || product.id}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const product = await buscarProduto(id);
  if (!product) return { title: `Produto não encontrado — ${clientConfig.name}` };
  const nome = nomeDoProduto(product);
  const preco = product.salePrice ? ` por ${formatBRL(product.salePrice)}` : "";
  const desc = metaDescription(
    product.channelMetaDescription ?? product.channelDescription ?? product.description,
    checkoutOptions(clientConfig.features).online
      ? `Compre ${nome} na ${clientConfig.name}${preco}. Pague com Pix ou cartão em até 6x sem juros.`
      : `Compre ${nome} na ${clientConfig.name}${preco}. Entrega para todo o Brasil.`,
  );
  return {
    title: `${nome} — ${clientConfig.name}`,
    description: desc,
    alternates: { canonical: canonicalUrl(clientConfig.domain, caminhoDoProduto(product)) },
    openGraph: { title: nome, description: desc, images: [product.img] },
    twitter: { card: "summary_large_image", images: [product.img] },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const categories = await getMenuCategorias();

  return (
    <div style={{ background: PALETTE.gray50, minHeight: "100vh", color: PALETTE.gray800 }}>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { margin: 0; }
        h1 { font-family: var(--font-baloo), sans-serif; font-weight: 800 !important; }
        .back-link {
          display: inline-flex; align-items: center; gap: 8px; color: ${PALETTE.navy};
          background: ${PALETTE.white}; border: 2px solid ${PALETTE.navy}; border-radius: 100px;
          padding: 9px 18px; font-family: var(--font-nunito), sans-serif;
          font-size: 14px; font-weight: 800; text-decoration: none; margin-bottom: 24px;
          transition: background 0.15s, color 0.15s;
        }
        .back-link:hover { background: ${PALETTE.navy}; color: ${PALETTE.gray50}; }
        .info-table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        .info-table td { padding: 10px 0; border-bottom: 1px solid ${PALETTE.gray100}; font-size: 14px; }
        .info-table td.label { color: ${PALETTE.gray600}; font-weight: 600; width: 35%; }
        .info-table td.value { color: ${PALETTE.navyDark}; font-weight: 700; }
      `}</style>
      <SiteNav categories={categories} audienceLabel={null} blogHref={BLOG_HREF} />
      <SearchBar action="/busca" />
      <div style={{ maxWidth: 1000, margin: "0 auto", padding: "24px" }}>
        <Suspense fallback={<p style={{ color: PALETTE.gray600 }}>Carregando produto…</p>}>
          <ProductDetail params={params} />
        </Suspense>
      </div>
    </div>
  );
}

async function ProductDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const encontrado = await buscarProduto(id);
  if (!encontrado) notFound();
  // Normalmente o proxy já respondeu 308; isto cobre o caso de ele não achar o slug a tempo.
  if (ehUuid(id) && encontrado.channelSlug) permanentRedirect(caminhoDoProduto(encontrado));
  const product = { ...encontrado, name: nomeDoProduto(encontrado) };
  const description = product.channelDescription ?? product.description;

  // Breadcrumb pela árvore da loja: Início › Categoria › Subcategoria › Produto.
  const no = noDoProduto(product);
  const breadcrumbItems = [
    ...(no
      ? caminho(no).map((n) => ({ name: n.nome, path: `/categoria/${n.slug}` }))
      : product.category
        ? [{ name: product.category.name, path: `/categoria/${product.category.slug}` }]
        : []),
    { name: product.name, path: caminhoDoProduto(product) },
  ];
  const voltar = no ? { href: `/categoria/${no.slug}`, label: `← ${no.nome}` } : { href: "/", label: "← Voltar" };

  const seoProduct = { ...product, description, slug: product.channelSlug };
  const seoOpts = { offers: true, returnPolicy: { days: DIAS_PARA_DEVOLUCAO } };
  const jsonLd =
    productGroupJsonLd(seoProduct, clientConfig.domain, seoOpts) ??
    productJsonLd(seoProduct, clientConfig.domain, seoOpts);

  // Produto com variações não leva selo no servidor: o painel mostra "Esgotado" por variação selecionada.
  const inStock = inStockFromQty(product.stockQty) !== false;

  return (
    <>
      <Link href={voltar.href} className="back-link">{voltar.label}</Link>
      <Breadcrumb items={breadcrumbItems} />
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }}
        />
      )}

      {product.variants.length === 0 && (
      <div style={{ marginBottom: 16 }}>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: 13,
            fontWeight: 800,
            padding: "4px 12px",
            borderRadius: 100,
            background: inStock ? PALETTE.green : PALETTE.gray200,
            color: inStock ? PALETTE.white : PALETTE.gray600,
          }}
        >
          {inStock ? "Em estoque" : "Esgotado"}
        </span>
      </div>
      )}

      <ProductVariantPanel product={product} programavel={ehProgramavel(product)} />

      {no?.unidade && <TamanhoDoPacote nome={product.name} preco={product.salePrice} unidade={no.unidade} />}

      <div style={{ marginTop: 48, display: "flex", flexDirection: "column", gap: 24 }}>
        {/* Sem descrição, a seção some: "não cadastrada" é texto fraco para cliente e buscador. */}
        {description && (
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 800, color: PALETTE.navy, marginBottom: 10 }}>
              Descrição do Produto
            </h2>
            <div
              style={{ fontSize: 15, color: PALETTE.gray600, lineHeight: 1.6, whiteSpace: "pre-line" }}
            >
              {description}
            </div>
          </div>
        )}

        {(product.weight_kg || product.width_cm || product.height_cm || product.length_cm) && (
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 800, color: PALETTE.navy, marginBottom: 8 }}>
              Especificações Físicas
            </h2>
            <table className="info-table">
              <tbody>
                {product.weight_kg && (
                  <tr>
                    <td className="label">Peso</td>
                    <td className="value">{product.weight_kg} kg</td>
                  </tr>
                )}
                {product.width_cm && (
                  <tr>
                    <td className="label">Largura</td>
                    <td className="value">{product.width_cm} cm</td>
                  </tr>
                )}
                {product.height_cm && (
                  <tr>
                    <td className="label">Altura</td>
                    <td className="value">{product.height_cm} cm</td>
                  </tr>
                )}
                {product.length_cm && (
                  <tr>
                    <td className="label">Comprimento</td>
                    <td className="value">{product.length_cm} cm</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

/** Tapete, fralda e areia: o tutor compara o preço por tapete ou por kg. */
function TamanhoDoPacote({ nome, preco, unidade }: { nome: string; preco: number | null; unidade: Unidade }) {
  const calc = precoPorUnidade(nome, preco, unidade);
  if (!calc) return null;
  const tamanho = unidade === "kg"
    ? `${calc.tamanho.toLocaleString("pt-BR")} kg`
    : `${calc.tamanho} unidades`;
  return (
    <div
      style={{
        marginTop: 16,
        display: "flex",
        flexWrap: "wrap",
        gap: 10,
        alignItems: "center",
        background: PALETTE.white,
        border: `2px dashed ${PALETTE.gray200}`,
        borderRadius: 14,
        padding: "12px 16px",
        fontSize: 15,
      }}
    >
      <span style={{ color: PALETTE.gray600, fontWeight: 600 }}>Pacote com <b style={{ color: PALETTE.navy }}>{tamanho}</b></span>
      <span aria-hidden="true" style={{ color: PALETTE.gray400 }}>·</span>
      <span style={{ color: PALETTE.navy, fontWeight: 800 }}>
        {formatBRL(calc.valor)} {calc.rotulo}
      </span>
    </div>
  );
}
