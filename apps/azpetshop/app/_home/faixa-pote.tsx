import Link from "next/link";
import { LOJA } from "@/lib/loja-config";
import { IlustracaoPote } from "./ilustracao";

export function FaixaPote() {
  const f = LOJA.faixaPote;
  return (
    <section className="bg-fita">
      <div className="mx-auto grid max-w-[1240px] items-center gap-10 px-4 py-12 md:grid-cols-2 md:px-6 md:py-20">
        <IlustracaoPote className="mx-auto w-full max-w-[460px]" />
        <div>
          <p className="font-bold text-cobalto-noite">{f.sobretitulo}</p>
          <h2 className="font-display mb-4 mt-2 text-[clamp(32px,4.4vw,52px)] text-linha">{f.titulo}</h2>
          <p className="max-w-[44ch] text-[clamp(17px,1.5vw,20px)] leading-relaxed text-[#2b2f3d]">{f.texto}</p>
          <Link href={f.href} className="mt-6 inline-flex min-h-11 items-center rounded-full bg-cobalto px-6 font-bold text-white">{f.botao}</Link>
        </div>
      </div>
    </section>
  );
}
