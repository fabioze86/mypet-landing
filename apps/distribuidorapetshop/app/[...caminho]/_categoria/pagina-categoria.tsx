import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getBanners } from "@mypet/core/banners";
import type { Channel } from "@mypet/core/channels";
import { canonicalUrl, faqPageJsonLd, jsonLdScript } from "@mypet/core/seo";
import { clientConfig } from "@/client.config";
import { caminhoAte, idsDaSubarvore, noPorSlug } from "@/lib/categorias";
import { getArvoreLoja } from "@/lib/categorias-server";
import { aplicarFiltros, ordenar, paginar, type Filtros } from "@/lib/listagem";
import { canonicalDaListagem, robotsDaListagem, urlCategoria } from "@/lib/seo-loja";
import { TEXTOS_CATEGORIAS } from "@/lib/textos-categorias";
import { getVitrine } from "@/lib/vitrine-server";
import { Listagem } from "../../_componentes/listagem";

const intro = (nome: string, qtd: number) =>
  `${qtd} ${qtd === 1 ? "produto" : "produtos"} de ${nome.toLowerCase()} para revenda no seu pet shop, com até 3x sem juros e entrega para todo o Brasil.`;

/** Banner é opcional: falha do hub nunca derruba a página. */
async function bannerDaCategoria(categoriaId: string) {
  try {
    const [banner] = await getBanners(clientConfig.catalogChannel as Channel, "categoria", categoriaId);
    return banner ?? null;
  } catch (e) {
    console.error("[categoria] falha ao carregar banner", e);
    return null;
  }
}

export async function metadataCategoria(slug: string, f: Filtros): Promise<Metadata> {
  const [itens, arvore] = await Promise.all([getVitrine(), getArvoreLoja()]);
  const no = noPorSlug(arvore, slug);
  if (!no) notFound();
  const ids = new Set(idsDaSubarvore(no));
  const base = itens.filter((i) => i.categoriaId !== null && ids.has(i.categoriaId));
  // Página fora do intervalo: o canonical aponta para a última página real.
  const { pagina } = paginar(ordenar(aplicarFiltros(base, f), f.ordem), f.pagina);
  return {
    title: `${no.nome} para revenda`,
    description: intro(no.nome, no.qtd),
    alternates: { canonical: canonicalUrl(clientConfig.domain, canonicalDaListagem(urlCategoria(slug), { ...f, pagina })) },
    robots: robotsDaListagem(f),
  };
}

export async function PaginaCategoria({ slug, filtros }: { slug: string; filtros: Filtros }) {
  const [itens, arvore] = await Promise.all([getVitrine(), getArvoreLoja()]);
  const no = noPorSlug(arvore, slug);
  if (!no) notFound();
  const ids = new Set(idsDaSubarvore(no));
  const itensBase = itens.filter((i) => i.categoriaId !== null && ids.has(i.categoriaId));
  const banner = await bannerDaCategoria(no.id);
  const textos = TEXTOS_CATEGORIAS[slug];

  return (
    <Listagem
      titulo={no.nome}
      intro={intro(no.nome, no.qtd)}
      base={urlCategoria(slug)}
      itensBase={itensBase}
      filtros={filtros}
      caminho={caminhoAte(arvore, slug).map((n) => ({ nome: n.nome, href: urlCategoria(n.slug) }))}
      subcategorias={no.filhos}
      banner={banner}
      rodape={
        textos && (
          <div className="mt-10 rounded-lg bg-white p-6 text-sm leading-6 text-texto-suave">
            <p className="whitespace-pre-line">{textos.texto}</p>
            {textos.perguntas.length > 0 && (
              <>
                <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(faqPageJsonLd(textos.perguntas)) }} />
                <h2 className="mt-6 text-lg font-bold text-texto">Perguntas frequentes</h2>
                {textos.perguntas.map((q) => (
                  <details key={q.pergunta} className="border-b border-borda py-3">
                    <summary className="cursor-pointer font-semibold text-texto">{q.pergunta}</summary>
                    <p className="mt-2">{q.resposta}</p>
                  </details>
                ))}
              </>
            )}
          </div>
        )
      }
    />
  );
}
