import { Suspense } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { formatBRL } from "@mypet/core/catalog-utils";
import { getProductById, getProductIdBySlug, getRelatedProducts } from "@mypet/core/catalog";
import { PdpBuyBox } from "@mypet/core/components/pdp/pdp-buy-box";
import { ProductTabs } from "@mypet/core/components/pdp/product-tabs";
import { RelatedShelf } from "@mypet/core/components/pdp/related-shelf";
import { ReviewsSlot } from "@mypet/core/components/pdp/rating-slots";
import { pdpSpecs } from "@mypet/core/components/pdp/specs";
import type { PdpData } from "@mypet/core/components/pdp/types";
import { precosVarejo } from "@mypet/core/retail-pricing";
import { productJsonLd, productGroupJsonLd, jsonLdScript, nomeLegivel } from "@mypet/core/seo";
import { caminho, noDoProduto, precoPorUnidade } from "@/lib/arvore";
import { ehUuid } from "@/lib/produto-url";
import { RETAIL } from "@/lib/empresa";
import { clientConfig } from "@/client.config";
import { CardProduto } from "@/app/_componentes/card-produto";
import { Breadcrumb } from "../../breadcrumb";

// Prazo de arrependimento da política de trocas (lib/politicas.ts), publicado no schema.
const DIAS_PARA_DEVOLUCAO = 7;

/** Título escrito para o canal; sem ele, o nome do cadastro sem caixa alta. */
export function nomeDoProduto(product: { name: string; channelTitle: string | null }): string {
  return product.channelTitle?.trim() || nomeLegivel(product.name);
}

/** O segmento da URL é o slug do canal; o uuid antigo ainda abre (o proxy já redireciona). */
export async function buscarProduto(segmento: string) {
  const id = ehUuid(segmento) ? segmento : await getProductIdBySlug(segmento, clientConfig.catalogChannel);
  return id ? getProductById(id, clientConfig.catalogChannel) : null;
}

export function caminhoDoProduto(product: { id: string; channelSlug: string | null }): string {
  return `/produtos/${product.channelSlug || product.id}`;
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

  // Só os campos que a caixa de compra usa vão para o cliente; descrição e campos do canal não são serializados de novo.
  const pdpData: PdpData = {
    id: product.id,
    name: product.name,
    sku: product.sku,
    brand: product.brand,
    barcode: product.barcode,
    img: product.img,
    images: product.images,
    salePrice: product.salePrice,
    stockQty: product.stockQty,
    unidadesPorKit: product.unidadesPorKit,
    bullets: product.bullets,
    attributes: product.attributes,
    variants: product.variants,
    weight_kg: product.weight_kg,
    width_cm: product.width_cm,
    height_cm: product.height_cm,
    length_cm: product.length_cm,
  };

  return (
    <>
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />}

      <PdpBuyBox
        product={pdpData}
        retail={RETAIL}
        // Com variações o peso muda por tamanho; a linha só vale para o produto simples.
        afterPrice={no?.unidade === "kg" && product.variants.length === 0 ? <PrecoPorKg nome={product.name} preco={product.salePrice} /> : null}
        header={
          <div>
            <Breadcrumb items={breadcrumbItems} />
            <h1 className="mt-2 font-display text-[34px] font-semibold leading-tight md:text-[40px]">{product.name}</h1>
          </div>
        }
      />

      <ProductTabs description={description} specs={pdpSpecs(product)} />
      <ReviewsSlot />
      <Suspense fallback={null}>
        <Relacionados categoryId={product.categoryId} productId={product.id} />
      </Suspense>
    </>
  );
}

/** Areia: o tutor compara o preço do quilo. O tamanho do pacote vem do nome ("4KG"); sem ele, nada aparece. */
function PrecoPorKg({ nome, preco }: { nome: string; preco: number | null }) {
  const calc = precoPorUnidade(nome, precosVarejo(preco, RETAIL, null)?.pix ?? null, "kg");
  if (!calc) return null;
  return (
    <p className="m-0 text-[14px] font-semibold">
      {`${formatBRL(calc.valor)} o kg no Pix · pacote de ${calc.tamanho.toLocaleString("pt-BR")} kg`}
    </p>
  );
}

/** Fora do caminho da caixa de compra: a prateleira chega depois e, se falhar, só não aparece. */
export async function Relacionados({ categoryId, productId }: { categoryId: Parameters<typeof getRelatedProducts>[0]; productId: string }) {
  const relacionados = await getRelatedProducts(categoryId, clientConfig.catalogChannel, productId).catch((err) => {
    console.error("[buzzpet] relacionados falharam:", (err as Error).message);
    return [];
  });
  return <RelatedShelf title="Combina com" items={relacionados} getKey={(p) => p.id} renderItem={(p) => <CardProduto produto={p} />} />;
}
