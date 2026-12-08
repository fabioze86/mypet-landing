import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { canonicalUrl } from "@mypet/core/seo";
import { clientConfig } from "@/client.config";
import { POLITICAS, getPolitica } from "@/lib/politicas";
import { Breadcrumb } from "../../_componentes/breadcrumb";

export function generateStaticParams() {
  return POLITICAS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const politica = getPolitica((await params).slug);
  if (!politica) return { title: "Página não encontrada" };
  return {
    title: politica.titulo,
    description: politica.resumo,
    alternates: { canonical: canonicalUrl(clientConfig.domain, `/politicas/${politica.slug}`) },
  };
}

export default async function PaginaPolitica({ params }: { params: Promise<{ slug: string }> }) {
  const politica = getPolitica((await params).slug);
  if (!politica) notFound();
  return (
    <main className="mx-auto max-w-3xl px-4 pb-12">
      <Breadcrumb itens={[{ nome: politica.titulo, href: `/politicas/${politica.slug}` }]} />
      <h1 className="text-3xl font-bold text-texto">{politica.titulo}</h1>
      <p className="mt-2 text-texto-suave">{politica.resumo}</p>
      {politica.secoes.map((s) => (
        <section key={s.titulo} className="mt-6">
          <h2 className="text-lg font-bold text-texto">{s.titulo}</h2>
          {s.paragrafos.map((p) => (
            <p key={p} className="mt-2 leading-7 text-texto-suave">{p}</p>
          ))}
        </section>
      ))}
    </main>
  );
}
