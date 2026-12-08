import type { Metadata } from "next";
import { Suspense } from "react";
import { buscar, lerFiltros, type ParamsBusca } from "@/lib/listagem";
import { getVitrine } from "@/lib/vitrine-server";
import { Listagem } from "../_componentes/listagem";

type Props = { searchParams: Promise<ParamsBusca> };

export const metadata: Metadata = { title: "Busca", robots: { index: false, follow: true } };

export default function PaginaBusca(props: Props) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-6xl px-4 py-10 text-texto-suave">Buscando…</p>}>
      <Resultado {...props} />
    </Suspense>
  );
}

async function Resultado({ searchParams }: Props) {
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim() ?? "";
  const filtros = lerFiltros(sp);
  const itens = buscar(await getVitrine(), q);
  const titulo = q ? `Resultados para "${q}"` : filtros.oferta ? "Ofertas" : "Todos os produtos";
  return (
    <Listagem
      titulo={titulo}
      base="/busca"
      extra={q ? { q } : undefined}
      itensBase={itens}
      filtros={filtros}
      caminho={[{ nome: titulo, href: q ? `/busca?q=${encodeURIComponent(q)}` : "/busca" }]}
    />
  );
}
