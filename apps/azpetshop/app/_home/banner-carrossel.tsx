"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { IlustracaoLacos } from "./ilustracao";

export type Slide = {
  chave: string; titulo: string; texto: string; botao: string; href: string;
  fundo: "fita" | "cobalto" | "rosa"; publico: "pet" | "tutor" | "ambos"; imagem?: string;
};

const FUNDO = { fita: "bg-fita text-linha", cobalto: "bg-cobalto text-white", rosa: "bg-[#ff8fa3] text-linha" } as const;
// Halo atrás do texto: a ilustração some sob o título, sobretudo no celular.
const HALO = {
  fita: "before:bg-[radial-gradient(closest-side,#ffd23ff2,#ffd23fcc_60%,transparent)]",
  cobalto: "before:bg-[radial-gradient(closest-side,#142c9ee6,#142c9e99_60%,transparent)]",
  rosa: "before:bg-[radial-gradient(closest-side,#ff8fa3f2,#ff8fa3cc_60%,transparent)]",
} as const;
// Pontos: branco só sobre cobalto; sobre amarelo e rosa, linha escura.
const PONTO = { fita: "before:border-linha", cobalto: "before:border-white", rosa: "before:border-linha" } as const;
const PONTO_ATIVO = { fita: "before:bg-linha", cobalto: "before:bg-white", rosa: "before:bg-linha" } as const;
const PUBLICO = { pet: "so-pet", tutor: "so-tutor", ambos: "" } as const;

export function BannerCarrossel({ slides }: { slides: Slide[] }) {
  const trilho = useRef<HTMLDivElement>(null);
  const [atual, setAtual] = useState(0);

  // Slides de outro público ficam display:none: o ativo inicial é o primeiro visível,
  // e recalcula quando a chave de público (data-publico no <html>) muda.
  useEffect(() => {
    const el = trilho.current;
    if (!el) return;
    const primeiro = () => {
      const v = [...el.children].find((c) => (c as HTMLElement).offsetParent !== null) as HTMLElement | undefined;
      const i = slides.findIndex((s) => s.chave === v?.dataset.chave);
      if (i >= 0) setAtual(i);
    };
    primeiro();
    const mo = new MutationObserver(primeiro);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-publico"] });
    return () => mo.disconnect();
  }, [slides]);

  useEffect(() => {
    const el = trilho.current;
    if (!el) return;
    const medir = () => {
      const visiveis = [...el.children].filter((c) => (c as HTMLElement).offsetParent !== null) as HTMLElement[];
      const i = visiveis.findIndex((c) => Math.abs(c.offsetLeft - el.scrollLeft) < c.clientWidth / 2);
      if (i >= 0) setAtual(slides.indexOf(slides.find((s) => s.chave === visiveis[i].dataset.chave)!));
    };
    el.addEventListener("scroll", medir, { passive: true });
    return () => el.removeEventListener("scroll", medir);
  }, [slides]);

  const ir = (i: number) => {
    setAtual(i);
    const alvo = trilho.current?.querySelector<HTMLElement>(`[data-chave="${slides[i].chave}"]`);
    alvo?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest", inline: "start" });
  };

  return (
    <section aria-roledescription="carrossel" aria-label="Destaques" className="relative">
      <div ref={trilho} className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {slides.map((s, i) => {
          // h2: o h1 da página fica fixo em page.tsx (o banner pode vir do admin sem título).
          const Titulo = "h2";
          return (
            <div key={s.chave} data-chave={s.chave} role="group" aria-roledescription="slide" aria-label={`${i + 1} de ${slides.length}`}
              className={`relative grid min-h-[clamp(380px,44vw,560px)] flex-[0_0_100%] snap-start items-center overflow-hidden ${FUNDO[s.fundo]} ${PUBLICO[s.publico]}`}>
              {s.imagem ? (
                // eslint-disable-next-line @next/next/no-img-element -- banner do admin, host variável
                <img src={s.imagem} alt="" className="absolute inset-0 h-full w-full object-cover" fetchPriority={i === 0 ? "high" : "auto"} />
              ) : (
                <IlustracaoLacos className="absolute inset-0 h-full w-full" />
              )}
              <div className={`relative z-[1] max-w-[760px] px-[max(16px,5vw)] py-8 before:absolute before:-inset-x-10 before:-inset-y-8 before:-z-[1] before:content-[''] ${s.imagem ? "" : HALO[s.fundo]}`}>
                {s.titulo && <Titulo className="font-display text-[clamp(34px,5vw,60px)] leading-[1.02]">{s.titulo}</Titulo>}
                {s.texto && <p className="mb-6 mt-3 max-w-[40ch] text-[clamp(17px,1.6vw,20px)] font-medium">{s.texto}</p>}
                <Link href={s.href} className={`inline-flex min-h-11 items-center rounded-full px-6 font-bold ${s.fundo === "cobalto" ? "bg-fita text-linha" : "bg-cobalto text-white"}`}>
                  {s.botao}
                </Link>
              </div>
            </div>
          );
        })}
      </div>
      {slides.length > 1 && (
        <div className="absolute inset-x-0 bottom-3.5 flex justify-center gap-1">
          {slides.map((s, i) => (
            <button key={s.chave} type="button" aria-label={`Destaque ${i + 1}`} aria-current={i === atual} onClick={() => ir(i)}
              className={`grid h-11 w-11 place-items-center before:h-3 before:w-3 before:rounded-full before:border-2 before:content-[''] ${PONTO[s.fundo]} ${i === atual ? PONTO_ATIVO[s.fundo] : ""} ${PUBLICO[s.publico]}`} />
          ))}
        </div>
      )}
    </section>
  );
}
