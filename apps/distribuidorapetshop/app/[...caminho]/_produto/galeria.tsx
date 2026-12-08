"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { useSelectedVariant } from "@mypet/core/components/variant-selector";
import { galeria, variantesDaCompra, type ProdutoCompra } from "@/lib/produto";

const CONSULTA_DESKTOP = "(min-width: 768px)";
const assinarLayout = (cb: () => void) => {
  const m = window.matchMedia(CONSULTA_DESKTOP);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/** Layout visível agora. No servidor assume mobile (só uma imagem recebe prioridade em cada layout). */
function useDesktop() {
  return useSyncExternalStore(assinarLayout, () => window.matchMedia(CONSULTA_DESKTOP).matches, () => false);
}

// Mesmo `sizes` nos dois layouts: se as duas imagens forem pedidas, a URL é a mesma e o navegador reaproveita.
const SIZES = "(max-width: 767px) 100vw, 520px";
/** Só a imagem do layout visível é candidata a LCP: eager + prioridade alta; a outra fica lazy. */
const atributosLcp = (visivel: boolean) =>
  visivel ? { loading: "eager" as const, fetchPriority: "high" as const } : { loading: "lazy" as const };

export function Galeria({ produto, nome }: { produto: ProdutoCompra; nome: string }) {
  const imagens = galeria(produto);
  const { selected } = useSelectedVariant(variantesDaCompra(produto));
  const desktop = useDesktop();
  const temVarianteNaUrl = Boolean(useSearchParams().get("variante"));
  const idInicial = useRef(selected.id);
  const [atual, setAtual] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const trilho = useRef<HTMLDivElement>(null);

  const irPara = (i: number) => {
    setAtual(i);
    const el = trilho.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };

  // Escolher uma variação mostra a foto dela (no desktop e no carrossel do mobile).
  // Na carga sem ?variante= a foto não muda: só age após uma troca ou com ?variante= na URL.
  useEffect(() => {
    if (selected.id === idInicial.current && !temVarianteNaUrl) return;
    const idx = imagens.indexOf(selected.img);
    if (idx >= 0) irPara(idx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected.id]);

  const src = imagens[atual] ?? imagens[0];
  return (
    <>
      {/* Mobile: troca de foto deslizando, com bolinhas. */}
      <div className="md:hidden">
        <div
          ref={trilho}
          onScroll={(e) => {
            const el = e.currentTarget;
            const i = Math.round(el.scrollLeft / el.clientWidth);
            if (i !== atual) setAtual(i);
          }}
          className="sem-barra flex snap-x snap-mandatory overflow-x-auto rounded-lg bg-white"
        >
          {imagens.map((img, i) => (
            <div key={img} className="relative aspect-square w-full shrink-0 snap-center">
              <Image src={img} alt={i === 0 ? nome : ""} fill {...(i === 0 ? atributosLcp(!desktop) : { loading: "lazy" as const })} sizes={SIZES} className="object-contain" unoptimized={img.endsWith(".svg")} />
            </div>
          ))}
        </div>
        {imagens.length > 1 && (
          <div className="mt-2 flex justify-center gap-2">
            {imagens.map((img, i) => (
              <button
                key={img}
                type="button"
                onClick={() => irPara(i)}
                aria-label={`Ver foto ${i + 1} de ${imagens.length}`}
                aria-current={i === atual}
                className={`h-2.5 w-2.5 rounded-full ${i === atual ? "bg-marca" : "bg-borda"}`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Desktop: miniaturas verticais e zoom no hover. */}
      <div className="hidden gap-3 md:flex">
        {imagens.length > 1 && (
          <ul aria-label="Fotos do produto" className="sem-barra flex max-h-[480px] flex-col gap-2 overflow-y-auto">
            {imagens.map((img, i) => (
              <li key={img} className="shrink-0">
                <button
                  type="button"
                  onClick={() => setAtual(i)}
                  aria-label={`Miniatura ${i + 1} de ${imagens.length}`}
                  aria-current={i === atual}
                  className={`block h-16 w-16 overflow-hidden rounded border-2 bg-white ${i === atual ? "border-marca" : "border-borda"}`}
                >
                  <Image src={img} alt="" width={64} height={64} className="h-full w-full object-contain" unoptimized={img.endsWith(".svg")} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div
          className="relative aspect-square flex-1 cursor-zoom-in overflow-hidden rounded-lg bg-white"
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
          }}
          onMouseLeave={() => setZoom(null)}
        >
          <Image
            src={src}
            alt={nome}
            fill
            {...atributosLcp(desktop)}
            sizes={SIZES}
            className="object-contain transition-transform duration-150"
            style={zoom ? { transform: "scale(2)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
            unoptimized={src.endsWith(".svg")}
          />
        </div>
      </div>
    </>
  );
}
