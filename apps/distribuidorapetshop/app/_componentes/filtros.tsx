import Link from "next/link";
import type { NoLoja } from "@/lib/categorias";
import { facetas, hrefListagem, type Filtros as TFiltros } from "@/lib/listagem";
import { urlCategoria } from "@/lib/seo-loja";
import type { ItemVitrine } from "@/lib/vitrine";

type Props = { itensBase: ItemVitrine[]; filtros: TFiltros; base: string; extra?: Record<string, string>; subcategorias?: NoLoja[] };

function Opcao({ href, ativo, rotulo, qtd }: { href: string; ativo: boolean; rotulo: string; qtd: number }) {
  return (
    <li>
      <Link href={href} rel="nofollow" aria-current={ativo ? "true" : undefined} className="flex items-center gap-2 py-1 text-sm text-texto hover:text-marca">
        <span aria-hidden="true" className={`flex h-4 w-4 items-center justify-center rounded border ${ativo ? "border-marca bg-marca text-[10px] text-white" : "border-borda"}`}>{ativo ? "✓" : ""}</span>
        <span className="flex-1">{rotulo}</span>
        <span className="text-xs text-texto-suave">({qtd})</span>
      </Link>
    </li>
  );
}

export function Filtros({ itensBase, filtros: f, base, extra, subcategorias = [] }: Props) {
  const fc = facetas(itensBase);
  const h = (mudar: Partial<TFiltros>) => hrefListagem(base, f, mudar, extra);
  return (
    <div className="space-y-6">
      {subcategorias.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-bold uppercase text-texto">Categorias</h2>
          <ul>
            {subcategorias.map((s) => (
              <li key={s.id}><Link href={urlCategoria(s.slug)} className="block py-1 text-sm text-texto hover:text-marca">{s.nome} <span className="text-xs text-texto-suave">({s.qtd})</span></Link></li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2 className="mb-2 text-sm font-bold uppercase text-texto">Disponibilidade</h2>
        <ul>
          <Opcao href={h({ oferta: !f.oferta })} ativo={f.oferta} rotulo="Em oferta" qtd={fc.oferta} />
          <Opcao href={h({ estoque: !f.estoque })} ativo={f.estoque} rotulo="Em estoque" qtd={fc.estoque} />
        </ul>
      </section>
      {fc.faixas.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-bold uppercase text-texto">Faixa de preço</h2>
          <ul>
            {fc.faixas.map((x) => (
              <Opcao key={x.id} href={h({ faixa: f.faixa === x.id ? null : x.id })} ativo={f.faixa === x.id} rotulo={x.rotulo} qtd={x.qtd} />
            ))}
          </ul>
        </section>
      )}
      {fc.marcas.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-bold uppercase text-texto">Marca</h2>
          <ul className="max-h-64 overflow-y-auto">
            {fc.marcas.map((m) => {
              const ativo = f.marcas.includes(m.nome);
              const marcas = ativo ? f.marcas.filter((x) => x !== m.nome) : [...f.marcas, m.nome];
              return <Opcao key={m.nome} href={h({ marcas })} ativo={ativo} rotulo={m.nome} qtd={m.qtd} />;
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
