"use client";

import { useEffect, useState } from "react";
import { CHAVE_PUBLICO, lerPublico, type Publico } from "@/lib/publico";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

const OPCOES: { valor: Publico; rotulo: string }[] = [
  { valor: "pet", rotulo: "Sou pet shop" },
  { valor: "tutor", rotulo: "Sou tutor" },
];

export function ChavePublico() {
  const [publico, setPublico] = useState<Publico>("pet");

  useEffect(() => {
    setPublico(lerPublico(document.documentElement.dataset.publico));
  }, []);

  const escolher = (valor: Publico) => {
    setPublico(valor);
    document.documentElement.dataset.publico = valor;
    try {
      localStorage.setItem(CHAVE_PUBLICO, valor);
    } catch {
      // Sem storage (modo privado): a troca vale só nesta página.
    }
    window.gtag?.("event", "publico_alterado", { publico: valor });
  };

  return (
    <div role="group" aria-label="Quem está comprando" className="flex overflow-hidden rounded-full border-[1.5px] border-white/60">
      {OPCOES.map((o) => (
        <button
          key={o.valor}
          type="button"
          aria-pressed={publico === o.valor}
          onClick={() => escolher(o.valor)}
          className={`min-h-[34px] px-3 text-[13.5px] font-bold ${publico === o.valor ? "bg-fita text-linha" : "text-white"}`}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}
