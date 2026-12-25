"use client";

import { useState } from "react";
import { useClientConfig } from "../../theme";

/** Galeria: miniaturas + foto grande com zoom (desktop); carrossel deslizável (celular). */
export function ProductGallery({ images, alt }: { images: string[]; alt: string }) {
  const { palette } = useClientConfig();
  const [ativa, setAtiva] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const varias = images.length > 1;
  // A lista pode encolher ao trocar de variação.
  const indice = Math.min(ativa, images.length - 1);
  const atual = images[indice];

  return (
    <div className="pdp-gallery">
      <style>{`
        .pdp-gallery { display: grid; grid-template-columns: ${varias ? "72px 1fr" : "1fr"}; gap: 12px; }
        .pdp-g-thumbs { display: flex; flex-direction: column; gap: 8px; }
        .pdp-g-thumb { width: 72px; height: 72px; padding: 0; border-radius: 8px; overflow: hidden; cursor: pointer; background: ${palette.white}; }
        .pdp-g-main { position: relative; aspect-ratio: 1 / 1; overflow: hidden; border-radius: 12px; background: ${palette.white}; cursor: zoom-in; }
        .pdp-g-main img { width: 100%; height: 100%; object-fit: contain; transition: transform .15s; }
        .pdp-g-track { display: none; }
        @media (max-width: 768px) {
          .pdp-gallery { display: block; }
          .pdp-g-thumbs, .pdp-g-main { display: none; }
          .pdp-g-track { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; gap: 0; border-radius: 12px; background: ${palette.white}; }
          .pdp-g-track img { flex: 0 0 100%; aspect-ratio: 1 / 1; object-fit: contain; scroll-snap-align: center; }
          .pdp-g-dots { display: flex; justify-content: center; gap: 6px; margin-top: 8px; }
        }
        @media (min-width: 769px) { .pdp-g-dots { display: none; } }
      `}</style>

      {varias && (
        <div className="pdp-g-thumbs">
          {images.map((src, i) => (
            <button
              key={src + i}
              type="button"
              className="pdp-g-thumb"
              aria-label={`Ver foto ${i + 1} de ${images.length}`}
              aria-current={i === indice ? "true" : undefined}
              onClick={() => setAtiva(i)}
              style={{ border: `2px solid ${i === indice ? palette.navy : palette.gray200}` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- imagens do Storage do hub, host variável */}
              <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </button>
          ))}
        </div>
      )}

      <div
        className="pdp-g-main"
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse") return;
          const r = e.currentTarget.getBoundingClientRect();
          setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
        }}
        onPointerLeave={() => setZoom(null)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- imagens do Storage do hub, host variável */}
        <img
          src={atual}
          alt={alt}
          style={zoom ? { transform: "scale(2)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
        />
      </div>

      <div
        className="pdp-g-track"
        role="group"
        aria-label="Fotos do produto"
        tabIndex={0}
        onScroll={(e) => {
          const { scrollLeft, clientWidth } = e.currentTarget;
          if (clientWidth) setAtiva(Math.round(scrollLeft / clientWidth));
        }}
      >
        {images.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element -- imagens do Storage do hub, host variável
          <img key={src + i} src={src} alt={i === 0 ? alt : `${alt}, foto ${i + 1}`} loading={i === 0 ? "eager" : "lazy"} />
        ))}
      </div>
      {varias && (
        <div className="pdp-g-dots" aria-hidden="true">
          {images.map((src, i) => (
            <span
              key={src + i}
              data-ativo={i === indice ? "true" : undefined}
              style={{ width: 6, height: 6, borderRadius: 3, background: i === indice ? palette.navy : palette.gray400 }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
