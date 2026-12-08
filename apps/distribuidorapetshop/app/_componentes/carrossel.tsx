"use client";

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";

/** Carrossel por rolagem nativa (scroll-snap): funciona no toque, no teclado e sem JS; setas e pontos são extra. */
export function Carrossel({
  children,
  rotulo,
  itemClassName = "w-[46%] sm:w-[31%] lg:w-[calc((100%-60px)/6)]",
  setas = true,
  pontos = true,
  autoplayMs,
}: {
  children: ReactNode;
  rotulo: string;
  itemClassName?: string;
  setas?: boolean;
  pontos?: boolean;
  autoplayMs?: number;
}) {
  const trilho = useRef<HTMLDivElement>(null);
  const [pagina, setPagina] = useState(0);
  const [paginas, setPaginas] = useState(1);
  const [mouseSobre, setMouseSobre] = useState(false);
  const [focoDentro, setFocoDentro] = useState(false);
  const pausado = mouseSobre || focoDentro;
  const paginaRef = useRef(0);
  paginaRef.current = pagina;

  const medir = useCallback(() => {
    const el = trilho.current;
    if (!el || el.clientWidth === 0) return;
    setPaginas(Math.max(1, Math.ceil(el.scrollWidth / el.clientWidth - 0.01)));
    setPagina(Math.round(el.scrollLeft / el.clientWidth));
  }, []);

  useEffect(() => {
    medir();
    const el = trilho.current;
    if (!el) return;
    el.addEventListener("scroll", medir, { passive: true });
    window.addEventListener("resize", medir);
    return () => {
      el.removeEventListener("scroll", medir);
      window.removeEventListener("resize", medir);
    };
  }, [medir]);

  const ir = useCallback(
    (destino: number) => {
      const el = trilho.current;
      if (!el) return;
      const alvo = ((destino % paginas) + paginas) % paginas;
      el.scrollTo({ left: alvo * el.clientWidth, behavior: "smooth" });
    },
    [paginas],
  );

  useEffect(() => {
    if (!autoplayMs || paginas < 2) return;
    if (pausado) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => ir(paginaRef.current + 1), autoplayMs);
    return () => window.clearInterval(t);
  }, [autoplayMs, paginas, pausado, ir]);

  return (
    <section
      aria-roledescription="carrossel"
      aria-label={rotulo}
      className="relative"
      onMouseEnter={() => setMouseSobre(true)}
      onMouseLeave={() => setMouseSobre(false)}
      onFocus={() => setFocoDentro(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocoDentro(false);
      }}
    >
      <div ref={trilho} className="sem-barra flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth">
        {Children.map(children, (filho) => (
          <div className={`shrink-0 snap-start ${itemClassName}`}>{filho}</div>
        ))}
      </div>
      {setas && paginas > 1 && (
        <>
          <button type="button" onClick={() => ir(pagina - 1)} aria-label="Anterior" className="absolute -left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-marca shadow-md md:flex">
            ←
          </button>
          <button type="button" onClick={() => ir(pagina + 1)} aria-label="Próximo" className="absolute -right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-marca shadow-md md:flex">
            →
          </button>
        </>
      )}
      {pontos && paginas > 1 && (
        <div className="mt-3 flex justify-center gap-1.5">
          {Array.from({ length: paginas }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => ir(i)}
              aria-label={`Ir para o grupo ${i + 1}`}
              aria-current={i === pagina}
              className={`h-2 rounded-full transition-all ${i === pagina ? "w-6 bg-marca" : "w-2 bg-borda"}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
