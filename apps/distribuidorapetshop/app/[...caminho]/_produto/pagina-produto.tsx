import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { formatBRL } from "@mypet/core/catalog-utils";
import { checkoutOptions } from "@mypet/core/features";
import { canonicalUrl, jsonLdScript, metaDescription, productGroupJsonLd, productJsonLd } from "@mypet/core/seo";
import { clientConfig } from "@/client.config";
import { caminhoAte } from "@/lib/categorias";
import { getArvoreLoja } from "@/lib/categorias-server";
import { ordenar } from "@/lib/listagem";
import { DIAS_PARA_DEVOLUCAO, nomeDoProduto, precoAPartirDe, type ProdutoCompra } from "@/lib/produto";
import { getProdutoLoja, getSlugDoProduto } from "@/lib/produto-server";
import { urlCategoria, urlProduto } from "@/lib/seo-loja";
import { getVitrine } from "@/lib/vitrine-server";
import { Breadcrumb } from "../../_componentes/breadcrumb";
import { Prateleira } from "../../_componentes/prateleira";
import { BuyBox } from "./buy-box";
import { Galeria } from "./galeria";

export async function metadataProduto(slug: string): Promise<Metadata> {
  const p = await getProdutoLoja(slug);
  if (!p) notFound();
  // Slug de variação: o 308 precisa sair aqui, antes do streaming; na página viraria meta refresh com status 200.
  if (p.productRole === "variant" && p.parentProductId) {
    const slugPai = await getSlugDoProduto(p.parentProductId);
    if (slugPai) permanentRedirect(`${urlProduto(slugPai)}?variante=${p.id}`);
  }
  const nome = nomeDoProduto(p);
  const preco = precoAPartirDe(p);
  const desc = metaDescription(
    p.channelMetaDescription ?? p.channelDescription ?? p.description,
    `Compre ${nome} para revenda na ${clientConfig.name}${preco ? ` a partir de ${formatBRL(preco)}` : ""}. Até 3x sem juros e entrega para todo o Brasil.`,
  );
  return {
    title: nome,
    description: desc,
    alternates: { canonical: canonicalUrl(clientConfig.domain, urlProduto(slug)) },
    openGraph: { title: nome, description: desc, images: [p.img] },
  };
}

export async function PaginaProduto({ slug }: { slug: string }) {
  const p = await getProdutoLoja(slug);
  if (!p) notFound();
  // Slug de uma variação: a página certa é a do produto-pai com a variação marcada.
  if (p.productRole === "variant" && p.parentProductId) {
    const slugPai = await getSlugDoProduto(p.parentProductId);
    if (slugPai) permanentRedirect(`${urlProduto(slugPai)}?variante=${p.id}`);
  }

  const [itens, arvore] = await Promise.all([getVitrine(), getArvoreLoja()]);
  const nome = nomeDoProduto(p);
  const descricao = p.channelDescription ?? p.description;
  const caminho = p.category ? caminhoAte(arvore, p.category.slug) : [];
  const relacionados = ordenar(itens.filter((i) => i.categoriaId === p.categoryId && i.id !== p.id), "relevancia").slice(0, 12);

  const seo = { ...p, name: nome, description: descricao, slug };
  const opts = { offers: true, returnPolicy: { days: DIAS_PARA_DEVOLUCAO }, path: urlProduto(slug) };
  const ld = productGroupJsonLd(seo, clientConfig.domain, opts) ?? productJsonLd(seo, clientConfig.domain, opts);

  const compra: ProdutoCompra = {
    id: p.id, nome, marca: p.brand, sku: p.sku, barcode: p.barcode, img: p.img,
    salePrice: p.salePrice, priceLabel: p.priceLabel, precoDe: p.precoDe, descontoPct: p.descontoPct,
    stockQty: p.stockQty, variants: p.variants,
  };
  const online = checkoutOptions(clientConfig.features).online;
  const dimensoes = [p.width_cm, p.height_cm, p.length_cm].every(Boolean) ? `${p.width_cm} × ${p.height_cm} × ${p.length_cm} cm` : null;
  const specs = [
    ["Marca", p.brand],
    ["Código", p.sku],
    ["EAN", p.barcode],
    ["Peso", p.weight_kg ? `${p.weight_kg} kg` : null],
    ["Dimensões (L × A × C)", dimensoes],
  ].filter((s): s is [string, string] => Boolean(s[1]));

  return (
    <>
      <main className="mx-auto max-w-6xl px-4 pb-8">
        <Breadcrumb itens={[...caminho.map((n) => ({ nome: n.nome, href: urlCategoria(n.slug) })), { nome, href: urlProduto(slug) }]} />
        {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(ld) }} />}
        <div className="grid gap-8 rounded-lg bg-white p-4 md:grid-cols-2 md:p-6">
          <Suspense fallback={<div className="aspect-square rounded-lg bg-fundo" />}>
            <Galeria produto={compra} nome={nome} />
          </Suspense>
          <Suspense fallback={<h1 className="text-2xl font-semibold text-texto">{nome}</h1>}>
            <BuyBox produto={compra} online={online} />
          </Suspense>
        </div>
        <div className="mt-6 grid gap-6 md:grid-cols-[2fr_1fr]">
          {descricao && (
            <section className="rounded-lg bg-white p-6">
              <h2 className="mb-3 text-lg font-bold text-texto">Descrição do produto</h2>
              <div className="whitespace-pre-line text-sm leading-6 text-texto-suave">{descricao}</div>
            </section>
          )}
          {specs.length > 0 && (
            <section className="rounded-lg bg-white p-6">
              <h2 className="mb-3 text-lg font-bold text-texto">Especificações</h2>
              <dl className="divide-y divide-borda text-sm">
                {specs.map(([rotulo, valor]) => (
                  <div key={rotulo} className="flex justify-between gap-4 py-2">
                    <dt className="text-texto-suave">{rotulo}</dt>
                    <dd className="text-right font-semibold text-texto">{valor}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
      </main>
      <Prateleira sobretitulo="Veja também" titulo="Da mesma categoria" itens={relacionados} href={p.category ? urlCategoria(p.category.slug) : undefined} />
    </>
  );
}
