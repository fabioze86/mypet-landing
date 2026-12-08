import Link from "next/link";
import { TituloSecao } from "./prateleira";

const CORES = ["bg-destaque", "bg-marca", "bg-oferta", "bg-marca-escuro", "bg-destaque-escuro"];

export function Marcas({ marcas }: { marcas: { nome: string; qtd: number }[] }) {
  if (marcas.length === 0) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 py-6">
      <TituloSecao sobretitulo="Conheça" titulo="Nossas marcas" />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {marcas.map((m, i) => (
          <li key={m.nome}>
            <Link href={`/busca?marca=${encodeURIComponent(m.nome)}`} className="block overflow-hidden rounded-lg bg-white shadow-[0_1px_3px_rgba(0,0,0,0.08)]">
              <span className="flex h-20 items-center justify-center px-3 text-center text-base font-bold text-texto">{m.nome}</span>
              <span className={`flex items-center justify-between px-3 py-2 text-xs font-semibold text-white ${CORES[i % CORES.length]}`}>
                {m.qtd} {m.qtd === 1 ? "produto" : "produtos"} <span>Ver mais</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
