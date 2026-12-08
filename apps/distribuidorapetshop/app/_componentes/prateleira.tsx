import Link from "next/link";
import type { ItemVitrine } from "@/lib/vitrine";
import { CardProduto } from "./card-produto";
import { Carrossel } from "./carrossel";

export function TituloSecao({ sobretitulo, titulo, href }: { sobretitulo: string; titulo: string; href?: string }) {
  return (
    <header className="mb-4 flex items-end justify-between gap-4 border-b border-borda pb-2">
      <div>
        <p className="text-sm text-destaque">{sobretitulo}</p>
        <h2 className="text-2xl font-bold text-texto">{titulo}</h2>
      </div>
      {href && (
        <Link href={href} className="shrink-0 text-sm font-semibold text-marca hover:underline">
          Ver todos
        </Link>
      )}
    </header>
  );
}

export function Prateleira({ sobretitulo, titulo, itens, href }: { sobretitulo: string; titulo: string; itens: ItemVitrine[]; href?: string }) {
  if (itens.length === 0) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 py-6">
      <TituloSecao sobretitulo={sobretitulo} titulo={titulo} href={href} />
      <Carrossel rotulo={titulo}>
        {itens.map((i) => (
          <CardProduto key={i.id} item={i} />
        ))}
      </Carrossel>
    </section>
  );
}
