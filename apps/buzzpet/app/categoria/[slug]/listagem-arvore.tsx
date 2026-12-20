import Link from "next/link";
import { PAGE_SIZE, parsePage, totalPages } from "@mypet/core/catalog-utils";
import { clientConfig } from "@/client.config";
import { aplicaFaceta, caminho, filhos, noPorSlug, produtosDoNo } from "@/lib/arvore";
import { getSlugsVisiveis, getProdutosLoja } from "@/lib/arvore-server";
import { textoCategoria } from "@/lib/textos-categorias";
import { Breadcrumb } from "../../breadcrumb";
import { CardProduto } from "../../_componentes/card-produto";
import { faqPageJsonLd, jsonLdScript } from "@mypet/core/seo";

const { palette: PALETTE } = clientConfig;

function href(slug: string, tipo?: string, page?: number) {
  const qs = new URLSearchParams();
  if (tipo) qs.set("tipo", tipo);
  if (page && page > 1) qs.set("page", String(page));
  const s = qs.toString();
  return `/categoria/${slug}${s ? `?${s}` : ""}`;
}

export async function ListagemArvore({ slug, tipo, page: pageRaw }: { slug: string; tipo?: string; page?: string }) {
  const no = noPorSlug(slug);
  if (!no) return null;
  const [produtos, visiveis] = await Promise.all([getProdutosLoja(), getSlugsVisiveis()]);
  const doNo = produtosDoNo(no, produtos);
  const facetaAtiva = no.facetas?.find((f) => f.slug === tipo);
  const filtrados = aplicaFaceta(no, facetaAtiva?.slug, doNo);
  const page = parsePage(pageRaw);
  const paginas = totalPages(filtrados.length);
  const itens = filtrados.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const subcategorias = filhos(no.slug).filter((f) => visiveis.includes(f.slug));
  const facetas = (no.facetas ?? []).filter((f) => aplicaFaceta(no, f.slug, doNo).length > 0);
  const texto = textoCategoria(no);

  return (
    <>
      <Breadcrumb items={caminho(no).map((n) => ({ name: n.nome, path: `/categoria/${n.slug}` }))} />

      <h1 style={{ fontSize: 28, fontWeight: 900, color: PALETTE.navy, marginBottom: 10 }}>{no.nome}</h1>
      {texto.intro && (
        <p style={{ fontSize: 15, lineHeight: 1.6, color: PALETTE.gray600, maxWidth: "75ch", marginBottom: 18 }}>{texto.intro}</p>
      )}

      {subcategorias.length > 0 && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
          {subcategorias.map((s) => (
            <Link key={s.slug} href={`/categoria/${s.slug}`} className="cat-btn">{s.nome}</Link>
          ))}
        </div>
      )}

      {facetas.length > 0 && (
        <div role="group" aria-label="Filtrar" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
          <Link
            href={href(no.slug)}
            className="cat-btn"
            aria-current={!facetaAtiva ? "true" : undefined}
            style={!facetaAtiva ? { background: PALETTE.navy, color: PALETTE.gray50 } : undefined}
          >
            Todos
          </Link>
          {facetas.map((f) => {
            const ativa = facetaAtiva?.slug === f.slug;
            return (
              <Link
                key={f.slug}
                href={href(no.slug, f.slug)}
                className="cat-btn"
                aria-current={ativa ? "true" : undefined}
                style={ativa ? { background: PALETTE.navy, color: PALETTE.gray50 } : undefined}
              >
                {f.nome}
              </Link>
            );
          })}
        </div>
      )}

      <p style={{ fontSize: 14, color: PALETTE.gray600, margin: "6px 0 20px" }}>
        {filtrados.length} {filtrados.length === 1 ? "produto" : "produtos"}
      </p>

      {itens.length === 0 ? (
        <div style={{ background: PALETTE.white, border: `1px solid ${PALETTE.gray200}`, borderRadius: 16, padding: "40px 24px", textAlign: "center" }}>
          <p style={{ fontSize: 16, fontWeight: 800, color: PALETTE.navy }}>Em breve por aqui.</p>
          <p style={{ fontSize: 14, color: PALETTE.gray600, marginTop: 6 }}>
            Estamos preparando esta seção. Enquanto isso, fale com a gente pelo WhatsApp que ajudamos a encontrar.
          </p>
          <Link href="/" className="cat-btn" style={{ display: "inline-block", marginTop: 16 }}>Ver a loja</Link>
        </div>
      ) : (
        // Colunas fixas: o card tem o mesmo tamanho com 2 ou 40 produtos (auto-fit esticava os poucos até a largura toda).
        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-5">
          {itens.map((p) => (
            <li key={p.id}>
              <CardProduto produto={p} />
            </li>
          ))}
        </ul>
      )}

      {paginas > 1 && (
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 16, marginTop: 36 }}>
          {page > 1 ? (
            <Link href={href(no.slug, facetaAtiva?.slug, page - 1)} className="cat-btn">← Anterior</Link>
          ) : (
            <span className="cat-btn" style={{ opacity: 0.4, pointerEvents: "none" }} aria-disabled="true">← Anterior</span>
          )}
          <span style={{ fontSize: 14, color: PALETTE.gray600 }}>Página {page} de {paginas}</span>
          {page < paginas ? (
            <Link href={href(no.slug, facetaAtiva?.slug, page + 1)} className="cat-btn">Próxima →</Link>
          ) : (
            <span className="cat-btn" style={{ opacity: 0.4, pointerEvents: "none" }} aria-disabled="true">Próxima →</span>
          )}
        </div>
      )}

      {/* Só na primeira página sem filtro: é a versão canônica da categoria. */}
      {texto.perguntas && texto.perguntas.length > 0 && page === 1 && !facetaAtiva && (
        <section aria-labelledby="perguntas-frequentes" style={{ marginTop: 48, maxWidth: "75ch" }}>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(faqPageJsonLd(texto.perguntas)) }} />
          <h2 id="perguntas-frequentes" style={{ fontSize: 20, fontWeight: 900, color: PALETTE.navy, marginBottom: 16 }}>
            Perguntas frequentes sobre {no.nome.toLowerCase()}
          </h2>
          {texto.perguntas.map((q) => (
            <div key={q.pergunta} style={{ marginBottom: 18 }}>
              <h3 style={{ fontSize: 16, fontWeight: 800, color: PALETTE.navy, marginBottom: 6 }}>{q.pergunta}</h3>
              <p style={{ fontSize: 15, lineHeight: 1.6, color: PALETTE.gray600 }}>{q.resposta}</p>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
