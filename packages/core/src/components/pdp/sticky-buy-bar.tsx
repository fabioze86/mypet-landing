"use client";

import { useEffect, useState, type ReactNode, type RefObject } from "react";
import { useClientConfig } from "../../theme";

/** Barra de compra fixa no rodapé do celular, visível quando o botão principal sai da tela. */
export function StickyBuyBar({ targetRef, children }: { targetRef: RefObject<HTMLElement | null>; children: ReactNode }) {
  const { palette } = useClientConfig();
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    const alvo = targetRef.current;
    if (!alvo || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver((entries) => setVisivel(!entries[entries.length - 1].isIntersecting));
    obs.observe(alvo);
    return () => obs.disconnect();
  }, [targetRef]);

  if (!visivel) return null;
  return (
    <div className="pdp-sticky" role="region" aria-label="Comprar">
      <style>{`
        .pdp-sticky { position: fixed; left: 0; right: 0; bottom: 0; z-index: 40; display: flex; align-items: center;
          justify-content: space-between; gap: 12px; padding: 10px 16px calc(10px + env(safe-area-inset-bottom));
          background: ${palette.white}; border-top: 1px solid ${palette.gray200}; box-shadow: 0 -4px 16px rgba(0,0,0,.06); }
        @media (min-width: 769px) { .pdp-sticky { display: none; } }
        @media (max-width: 768px) { body { padding-bottom: calc(72px + env(safe-area-inset-bottom)); } }
      `}</style>
      {children}
    </div>
  );
}
