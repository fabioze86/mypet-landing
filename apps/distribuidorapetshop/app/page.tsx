import type { Metadata } from "next";
import { canonicalUrl } from "@mypet/core/seo";
import { clientConfig } from "@/client.config";
import { getArvoreLoja } from "@/lib/categorias-server";
import { PRATELEIRAS } from "@/lib/config-loja";
import { cardsDeDepartamento, hrefDaPrateleira, itensDaPrateleira, marcasEmDestaque } from "@/lib/home";
import { getVitrine } from "@/lib/vitrine-server";
import { BannerDuplo, BannerPrincipal, BannersVitrine } from "./_componentes/banners-home";
import { Departamentos } from "./_componentes/departamentos";
import { FaixaBeneficios } from "./_componentes/faixa-beneficios";
import { Marcas } from "./_componentes/marcas";
import { Prateleira } from "./_componentes/prateleira";

export const metadata: Metadata = {
  alternates: { canonical: canonicalUrl(clientConfig.domain, "/") },
};

export default async function Home() {
  const [itens, arvore] = await Promise.all([getVitrine(), getArvoreLoja()]);
  const prateleiras = PRATELEIRAS.map((p) => ({ p, itens: itensDaPrateleira(p, itens, arvore) })).filter((x) => x.itens.length > 0);
  const renderizar = (lista: typeof prateleiras) =>
    lista.map(({ p, itens: doBloco }) => (
      <Prateleira key={p.titulo} sobretitulo={p.sobretitulo} titulo={p.titulo} itens={doBloco} href={hrefDaPrateleira(p)} />
    ));

  return (
    <main>
      <h1 className="sr-only">Distribuidora Pet Shop — produtos para revenda em pet shops</h1>
      <BannersVitrine />
      <FaixaBeneficios />
      <BannerPrincipal />
      <Departamentos cards={cardsDeDepartamento(arvore, itens)} />
      {renderizar(prateleiras.slice(0, 2))}
      <BannerDuplo />
      {renderizar(prateleiras.slice(2))}
      <Marcas marcas={marcasEmDestaque(itens)} />
    </main>
  );
}
