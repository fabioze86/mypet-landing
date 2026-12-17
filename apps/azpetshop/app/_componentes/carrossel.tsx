"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { POR_PAGINA, estadoSetas, passoDaPagina } from "@/lib/carrossel";

function Seta({ direcao, rotulo, ativa, onClick }: { direcao: -1 | 1; rotulo: string; ativa: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      disabled={!ativa}
      onClick={onClick}
      className="grid h-11 w-11 place-items-center rounded-full text-cobalto-noite disabled:cursor-default disabled:opacity-30"
    >
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
        <path d={direcao < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
      </svg>
    </button>
  );
}

/**
 * Prateleira da home: 4 cards inteiros por página (2 no celular), sem barra de rolagem,
 * setas ao lado do título. Com até 4 itens vira grade.
 */
export function Carrossel({
  id,
  titulo,
  href,
  total,
  children,
  className = "",
}: {
  id: string;
  titulo: string;
  href?: string;
  total: number;
  children: ReactNode;
  className?: string;
}) {
  const trilho = useRef<HTMLDivElement>(null);
  const [setas, setSetas] = useState({ voltar: false, avancar: false });
  const pagina = total > POR_PAGINA;

  const medir = useCallback(() => {
    const el = trilho.current;
    if (el) setSetas(estadoSetas(el.scrollLeft, el.clientWidth, el.scrollWidth));
  }, []);

  useEffect(() => {
    if (!pagina) return;
    medir();
    const el = trilho.current;
    el?.addEventListener("scroll", medir, { passive: true });
    window.addEventListener("resize", medir);
    return () => {
      el?.removeEventListener("scroll", medir);
      window.removeEventListener("resize", medir);
    };
  }, [pagina, medir]);

  const andar = (direcao: -1 | 1) => {
    const el = trilho.current;
    if (!el) return;
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cs = getComputedStyle(el);
    const util = el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    el.scrollBy({ left: direcao * passoDaPagina(util, gap), behavior: suave ? "smooth" : "auto" });
  };

  return (
    <section aria-labelledby={`${id}-titulo`} className={`mx-auto max-w-[1240px] px-4 py-10 md:px-6 md:py-16 ${className}`}>
      <div className="flex items-center justify-center gap-3 text-center md:gap-10">
        {pagina && <Seta direcao={-1} rotulo={`Voltar ${titulo}`} ativa={setas.voltar} onClick={() => andar(-1)} />}
        <h2 id={`${id}-titulo`} className="font-display text-[clamp(26px,3.4vw,40px)] text-cobalto-noite">
          {titulo}
        </h2>
        {pagina && <Seta direcao={1} rotulo={`Avançar ${titulo}`} ativa={setas.avancar} onClick={() => andar(1)} />}
      </div>
      {href && (
        <Link
          href={href}
          aria-label={`Ver tudo: ${titulo}`}
          className="mx-auto flex min-h-11 w-max items-center text-sm font-bold text-cobalto"
        >
          <span className="border-b-2 border-fita pb-px">Ver tudo</span>
        </Link>
      )}
      <div
        ref={trilho}
        tabIndex={pagina ? 0 : undefined}
        role={pagina ? "region" : undefined}
        aria-label={pagina ? `Produtos: ${titulo}` : undefined}
        className={
          pagina
            ? "-mx-1 -mb-1 mt-5 grid snap-x snap-mandatory scroll-px-1 auto-cols-[calc((100%-16px)/2)] grid-flow-col gap-4 overflow-x-auto overscroll-x-contain [scrollbar-width:none] lg:auto-cols-[calc((100%-60px)/4)] lg:gap-5 p-1 [&::-webkit-scrollbar]:hidden [&>*]:snap-start"
            : "mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5"
        }
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") { e.preventDefault(); andar(1); }
          if (e.key === "ArrowLeft") { e.preventDefault(); andar(-1); }
        }}
      >
        {children}
      </div>
    </section>
  );
}
