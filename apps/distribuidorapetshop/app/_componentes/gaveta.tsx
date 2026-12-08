"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { useDialogo } from "./use-dialogo";

/** Botão que abre um painel por baixo (mobile): usado para "Filtrar". */
export function Gaveta({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  const [aberta, setAberta] = useState(false);
  const id = useId();
  const botaoAbrir = useRef<HTMLButtonElement>(null);
  const botaoFechar = useRef<HTMLButtonElement>(null);
  const painel = useRef<HTMLDivElement>(null);
  const fechar = () => setAberta(false);
  const aoTeclar = useDialogo({ aberto: aberta, fechar, abridor: botaoAbrir, inicial: botaoFechar, raiz: painel });

  return (
    <>
      <button type="button" ref={botaoAbrir} onClick={() => setAberta(true)} aria-expanded={aberta} aria-controls={id} className="h-10 flex-1 rounded-full border border-marca text-sm font-semibold text-marca lg:hidden">
        {rotulo}
      </button>
      {aberta && (
        <div id={id} className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden" role="dialog" aria-modal="true" aria-label={rotulo} onKeyDown={aoTeclar}>
          <button type="button" tabIndex={-1} aria-label="Fechar" onClick={fechar} className="flex-1 bg-black/40" />
          <div ref={painel} className="max-h-[80vh] overflow-y-auto rounded-t-2xl bg-white p-4" onClick={(e) => (e.target as HTMLElement).closest("a") && fechar()}>
            <div className="mb-2 flex items-center justify-between">
              <span className="font-bold text-texto">{rotulo}</span>
              <button type="button" ref={botaoFechar} onClick={fechar} aria-label="Fechar" className="h-10 w-10 text-2xl leading-none">×</button>
            </div>
            {children}
          </div>
        </div>
      )}
    </>
  );
}
