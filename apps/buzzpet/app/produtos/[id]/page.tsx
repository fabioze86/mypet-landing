import { Suspense, type CSSProperties } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { formatBRL } from "@mypet/core/catalog-utils";
import { getProductById, getProductIdBySlug, getRelatedProducts } from "@mypet/core/catalog";
import { checkoutOptions } from "@mypet/core/features";
import { PdpBuyBox } from "@mypet/core/components/pdp/pdp-buy-box";
import { ProductTabs } from "@mypet/core/components/pdp/product-tabs";
import { RelatedShelf } from "@mypet/core/components/pdp/related-shelf";
import { ReviewsSlot } from "@mypet/core/components/pdp/rating-slots";
import { pdpSpecs } from "@mypet/core/components/pdp/specs";
import {
  canonicalUrl,
  metaDescription,
  productJsonLd,
  productGroupJsonLd,
  jsonLdScript,
  nomeLegivel,
} from "@mypet/core/seo";
import { caminho, noDoProduto } from "@/lib/arvore";
import { ehUuid } from "@/lib/produto-url";
import { RETAIL } from "@/lib/empresa";
import { clientConfig } from "@/client.config";
import { Cabecalho } from "@/app/_componentes/cabecalho";
import { CardProduto } from "@/app/_componentes/card-produto";
import { Breadcrumb } from "../../breadcrumb";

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

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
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

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="min-h-screen bg-creme text-carvao" style={{ "--pdp-font-titulo": "var(--font-titulo)" } as CSSProperties}>
      <Cabecalho />
      <main className="mx-auto max-w-[1200px] px-4 pb-24 pt-6 md:px-6">
        <Suspense fallback={<p className="text-cinza">Carregando produto…</p>}>
          <ProductDetail params={params} />
        </Suspense>
      </main>
    </div>
  );
}

export async function ProductDetail({ params }: { params: Promise<{ id: string }> }) {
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

  const seoProduct = { ...product, description, slug: product.channelSlug };
  const seoOpts = { offers: true, returnPolicy: { days: DIAS_PARA_DEVOLUCAO } };
  const jsonLd =
    productGroupJsonLd(seoProduct, clientConfig.domain, seoOpts) ??
    productJsonLd(seoProduct, clientConfig.domain, seoOpts);

  const relacionados = await getRelatedProducts(product.categoryId, clientConfig.catalogChannel, product.id).catch((err) => {
    console.error("[buzzpet] relacionados falharam:", (err as Error).message);
    return [];
  });

  return (
    <>
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />}

      <PdpBuyBox
        product={product}
        retail={RETAIL}
        header={
          <div>
            <Breadcrumb items={breadcrumbItems} />
            <h1 className="mt-2 font-display text-[34px] font-semibold leading-tight md:text-[40px]">{product.name}</h1>
          </div>
        }
      />

      <ProductTabs description={description} specs={pdpSpecs(product)} />
      <ReviewsSlot />
      <RelatedShelf title="Combina com" items={relacionados} getKey={(p) => p.id} renderItem={(p) => <CardProduto produto={p} />} />
    </>
  );
}
