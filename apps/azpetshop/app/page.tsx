import { Suspense } from "react";
import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { canonicalUrl } from "@mypet/core/seo";
import type { CatalogProduct } from "@mypet/core/catalog-utils";
import { clientConfig } from "@/client.config";
import { getProdutosLoja } from "@/lib/arvore-server";
import { PRATELEIRAS, itensDaPrateleira, itensDoDiaADia, prateleiraDaData, type Prateleira } from "@/lib/home";
import { LOJA } from "@/lib/loja-config";
import { Cabecalho } from "./_componentes/cabecalho";
import { CardProduto } from "./_componentes/card-produto";
import { Carrossel } from "./_componentes/carrossel";
import { Banner } from "./_home/banner";
import { Conectar } from "./_home/conectar";
import { FaixaPote } from "./_home/faixa-pote";
import { Galeria } from "./_home/galeria";
import { TextoLoja } from "./_home/texto-loja";
import { BlogHighlights } from "./blog-highlights";
import { RepetirPedido } from "./repetir-pedido";

export const metadata: Metadata = {
  title: { absolute: "AZ Pet Shop: laços e bandanas para banho e tosa e para o seu pet" },
  description:
    "Laços, bandanas e gravatas para pet shops e banho e tosa, com preço por peça, e a bandana da data para o seu pet. Também tapete higiênico, areia e camas, com entrega para todo o Brasil.",
  alternates: { canonical: canonicalUrl(clientConfig.domain, "/") },
};

function Prat({ p, produtos, className }: { p: Prateleira; produtos: CatalogProduct[]; className?: string }) {
  const itens = itensDaPrateleira(p, produtos);
  if (itens.length === 0) return null;
  return (
    <Carrossel id={p.id} titulo={p.titulo} href={`/categoria/${p.no}`} total={itens.length} className={className}>
      {itens.map((x) => <CardProduto key={x.id} produto={x} />)}
    </Carrossel>
  );
}

/** Com Cache Components, `new Date()` solto na página não prerenderiza: a data entra num escopo em cache que se renova de hora em hora. */
async function prateleiraDeHoje(): Promise<Prateleira | null> {
  "use cache";
  cacheLife("hours");
  return prateleiraDaData(new Date());
}

export default async function Home() {
  const produtos = await getProdutosLoja();
  const data = await prateleiraDeHoje();
  const diaADia = itensDoDiaADia(produtos);
  const g = LOJA.galeria;
  return (
    <div className="bg-white text-linha">
      <Cabecalho />
      <h1 className="sr-only">AZ Pet Shop: laços e bandanas para banho e tosa e para o seu pet</h1>
      <Banner data={data} />
      {/* Bloco que a chave de público reordena: no modo tutor, bandanas sobem (classe antes-no-tutor). */}
      <div className="flex flex-col">
        <Prat p={PRATELEIRAS.potes} produtos={produtos} />
        {data && <Prat p={data} produtos={produtos} />}
        <Galeria fotos={g.slice(0, 4)} formato="quatro" />
        <Prat p={PRATELEIRAS.bandanas} produtos={produtos} className="antes-no-tutor" />
      </div>
      <FaixaPote />
      {g.length >= 7 && <div className="py-10"><Galeria fotos={g.slice(4, 7)} formato="mosaico" /></div>}
      <Prat p={PRATELEIRAS.lacos} produtos={produtos} />
      <Galeria fotos={g.slice(7, 11)} formato="quatro" />
      <Prat p={PRATELEIRAS.gravatas} produtos={produtos} />
      <Prat p={PRATELEIRAS.ofertas} produtos={produtos} />
      {diaADia.length > 0 && (
        <Carrossel id="dia-a-dia" titulo="Dia a dia" total={diaADia.length}>
          {diaADia.map((x) => <CardProduto key={x.id} produto={x} />)}
        </Carrossel>
      )}
      <div className="mx-auto max-w-[1240px] px-4 md:px-6"><RepetirPedido /></div>
      <Galeria fotos={g.slice(11, 15)} formato="quatro" />
      <Conectar />
      <TextoLoja />
      <Suspense fallback={null}><BlogHighlights /></Suspense>
    </div>
  );
}
