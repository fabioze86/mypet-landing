import Image from "next/image";
import Link from "next/link";
import { Carrossel } from "./carrossel";
import { TituloSecao } from "./prateleira";

export function Departamentos({ cards }: { cards: { nome: string; href: string; img: string }[] }) {
  if (cards.length === 0) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 py-6">
      <TituloSecao sobretitulo="Navegue" titulo="Por departamentos" />
      <Carrossel rotulo="Departamentos" itemClassName="w-[42%] sm:w-[23%] lg:w-[calc((100%-60px)/6)]">
        {cards.map((c) => (
          <Link key={c.href} href={c.href} className="block overflow-hidden rounded-lg bg-white shadow-[0_1px_3px_rgba(0,0,0,0.08)]">
            <div className="aspect-[4/3] bg-white p-3">
              <Image src={c.img} alt="" width={240} height={180} className="h-full w-full object-contain" unoptimized={c.img.endsWith(".svg")} />
            </div>
            <p className="bg-marca px-2 py-2 text-center text-sm font-semibold text-white">{c.nome}</p>
          </Link>
        ))}
      </Carrossel>
    </section>
  );
}
