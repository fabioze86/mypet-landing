import { Suspense, type CSSProperties } from "react";
import { formatBRL } from "@mypet/core/catalog-utils";
import { checkoutOptions } from "@mypet/core/features";
import { canonicalUrl, metaDescription } from "@mypet/core/seo";
import { clientConfig } from "@/client.config";
import { Cabecalho } from "@/app/_componentes/cabecalho";
import { ProductDetail, buscarProduto, caminhoDoProduto, nomeDoProduto } from "./product-detail";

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
      <main className="mx-auto max-w-[1200px] px-4 pb-12 pt-6 md:px-6">
        <Suspense fallback={<p className="text-cinza">Carregando produto…</p>}>
          <ProductDetail params={params} />
        </Suspense>
      </main>
    </div>
  );
}
