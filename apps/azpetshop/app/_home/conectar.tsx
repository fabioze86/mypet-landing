import { LOJA } from "@/lib/loja-config";
import { IconesRedes } from "../_componentes/icones-redes";

export function Conectar() {
  return (
    <section className="mx-auto max-w-[1240px] px-4 py-12 text-center md:px-6 md:py-16">
      <h2 className="font-display text-[clamp(30px,3.8vw,44px)] text-cobalto-noite">Vamos nos conectar</h2>
      <p className="mx-auto mt-3 max-w-[56ch] text-[17px] text-[#3a3f50]">
        Mostre seu salão: poste a foto do pet com o laço ou a bandana e use <b>{LOJA.hashtag}</b>. A gente reposta as melhores.
      </p>
      <div className="mt-5 flex justify-center text-cobalto-noite"><IconesRedes /></div>
    </section>
  );
}
