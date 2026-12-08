import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { resolverCaminho } from "@/lib/categorias";
import { lerFiltros, type ParamsBusca } from "@/lib/listagem";
import { PaginaCategoria, metadataCategoria } from "./_categoria/pagina-categoria";

type Props = { params: Promise<{ caminho: string[] }>; searchParams: Promise<ParamsBusca> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const rota = resolverCaminho((await params).caminho);
  if (rota.tipo === "categoria") return metadataCategoria(rota.slug, lerFiltros(await searchParams));
  return { title: "Página não encontrada" };
}

export default function Pagina(props: Props) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-6xl px-4 py-10 text-texto-suave">Carregando…</p>}>
      <Conteudo {...props} />
    </Suspense>
  );
}

async function Conteudo({ params, searchParams }: Props) {
  const rota = resolverCaminho((await params).caminho);
  if (rota.tipo === "categoria") return <PaginaCategoria slug={rota.slug} filtros={lerFiltros(await searchParams)} />;
  notFound();
}
