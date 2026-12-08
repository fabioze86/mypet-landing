import Link from "next/link";
import { jsonLdScript } from "@mypet/core/seo";
import { clientConfig } from "@/client.config";
import type { NoLoja } from "@/lib/categorias";
import { FAIXAS, ORDENS, aplicarFiltros, hrefListagem, ordenar, paginar, temFiltro, type Filtros as TFiltros } from "@/lib/listagem";
import { itemListJsonLd } from "@/lib/seo-loja";
import type { ItemVitrine } from "@/lib/vitrine";
import { Breadcrumb } from "./breadcrumb";
import { CardProduto } from "./card-produto";
import { Filtros } from "./filtros";
import { Gaveta } from "./gaveta";

export type ListagemProps = {
  titulo: string;
  intro?: string;
  base: string;
  extra?: Record<string, string>;
  itensBase: ItemVitrine[];
  filtros: TFiltros;
  caminho: { nome: string; href: string }[];
  subcategorias?: NoLoja[];
  banner?: { imageUrl: string; title: string | null; linkUrl: string | null } | null;
  rodape?: React.ReactNode;
};

function paginasVisiveis(atual: number, total: number): number[] {
  const ini = Math.max(1, Math.min(atual - 2, total - 4));
  return Array.from({ length: Math.min(5, total) }, (_, i) => ini + i);
}

export function Listagem({ titulo, intro, base, extra, itensBase, filtros: f, caminho, subcategorias, banner, rodape }: ListagemProps) {
  const filtrados = ordenar(aplicarFiltros(itensBase, f), f.ordem);
  const pag = paginar(filtrados, f.pagina);
  const h = (mudar: Partial<TFiltros>) => hrefListagem(base, f, mudar, extra);
  const ordemAtual = ORDENS.find((o) => o.id === f.ordem)!;

  const chips = [
    ...f.marcas.map((m) => ({ rotulo: m, href: h({ marcas: f.marcas.filter((x) => x !== m) }) })),
    ...(f.faixa ? [{ rotulo: FAIXAS.find((x) => x.id === f.faixa)!.rotulo, href: h({ faixa: null }) }] : []),
    ...(f.oferta ? [{ rotulo: "Em oferta", href: h({ oferta: false }) }] : []),
    ...(f.estoque ? [{ rotulo: "Em estoque", href: h({ estoque: false }) }] : []),
  ];
  const limpar = hrefListagem(base, { ...f, marcas: [], faixa: null, oferta: false, estoque: false }, {}, extra);
  const filtrosUi = <Filtros itensBase={itensBase} filtros={f} base={base} extra={extra} subcategorias={subcategorias} />;

  return (
    <main className="mx-auto max-w-6xl px-4 pb-8">
      <Breadcrumb itens={caminho} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(itemListJsonLd(pag.itens, clientConfig.domain)) }} />
      {banner && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={banner.imageUrl} alt={banner.title ?? ""} className="mb-4 aspect-[16/4] w-full rounded-lg object-cover" />
      )}
      <h1 className="text-2xl font-bold text-texto md:text-3xl">{titulo}</h1>
      {intro && <p className="mt-1 max-w-3xl text-sm text-texto-suave">{intro}</p>}

      <div className="mt-4 grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block" aria-label="Filtros">{filtrosUi}</aside>
        <section>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <p className="text-sm text-texto-suave">{pag.total} {pag.total === 1 ? "produto" : "produtos"}</p>
            <div className="ml-auto flex w-full gap-2 sm:w-auto">
              <Gaveta rotulo="Filtrar">{filtrosUi}</Gaveta>
              <details className="relative flex-1 sm:flex-none">
                <summary className="flex h-10 cursor-pointer list-none items-center justify-center rounded-full border border-marca px-4 text-sm font-semibold text-marca">
                  Ordenar: {ordemAtual.rotulo}
                </summary>
                <ul className="absolute right-0 z-30 mt-1 w-52 rounded-lg bg-white py-1 shadow-lg">
                  {ORDENS.map((o) => (
                    <li key={o.id}>
                      <Link href={h({ ordem: o.id })} rel="nofollow" aria-current={o.id === f.ordem ? "true" : undefined} className={`block px-4 py-2 text-sm hover:bg-fundo ${o.id === f.ordem ? "font-bold text-marca" : "text-texto"}`}>{o.rotulo}</Link>
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          </div>

          {chips.length > 0 && (
            <ul className="mb-4 flex flex-wrap gap-2">
              {chips.map((c) => (
                <li key={c.rotulo}>
                  <Link href={c.href} aria-label={`Remover filtro ${c.rotulo}`} className="inline-flex items-center gap-1 rounded-full bg-marca-claro px-3 py-1 text-xs font-semibold text-marca">{c.rotulo} ×</Link>
                </li>
              ))}
              <li><Link href={limpar} className="px-2 py-1 text-xs font-semibold text-destaque">Limpar tudo</Link></li>
            </ul>
          )}

          {pag.total === 0 ? (
            <div className="rounded-lg bg-white p-8 text-center">
              <p className="text-texto">Nenhum produto encontrado com esses filtros.</p>
              {temFiltro(f) && <Link href={limpar} className="mt-3 inline-block font-semibold text-marca">Limpar filtros</Link>}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {pag.itens.map((i, idx) => <CardProduto key={i.id} item={i} prioridade={idx < 4} />)}
            </div>
          )}

          {pag.totalPaginas > 1 && (
            <nav aria-label="Paginação" className="mt-8 flex items-center justify-center gap-1">
              {pag.pagina > 1 && <Link href={h({ pagina: pag.pagina - 1 })} aria-label="Página anterior" className="flex h-10 w-10 items-center justify-center rounded-full text-marca hover:bg-white">‹</Link>}
              {paginasVisiveis(pag.pagina, pag.totalPaginas).map((n) =>
                n === pag.pagina ? (
                  <span key={n} aria-current="page" className="flex h-10 w-10 items-center justify-center rounded-full bg-marca font-bold text-white">{n}</span>
                ) : (
                  <Link key={n} href={h({ pagina: n })} className="flex h-10 w-10 items-center justify-center rounded-full text-texto hover:bg-white">{n}</Link>
                ),
              )}
              {pag.pagina < pag.totalPaginas && <Link href={h({ pagina: pag.pagina + 1 })} aria-label="Próxima página" className="flex h-10 w-10 items-center justify-center rounded-full text-marca hover:bg-white">›</Link>}
            </nav>
          )}
          {rodape}
        </section>
      </div>
    </main>
  );
}
