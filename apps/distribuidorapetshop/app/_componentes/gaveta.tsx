"use client";

import { useState, type ReactNode } from "react";

/** Botão que abre um painel por baixo (mobile): usado para "Filtrar". */
export function Gaveta({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  const [aberta, setAberta] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAberta(true)} className="h-10 flex-1 rounded-full border border-marca text-sm font-semibold text-marca lg:hidden">
        {rotulo}
      </button>
      {aberta && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden" role="dialog" aria-modal="true" aria-label={rotulo}>
          <button type="button" aria-label="Fechar" onClick={() => setAberta(false)} className="flex-1 bg-black/40" />
          <div className="max-h-[80vh] overflow-y-auto rounded-t-2xl bg-white p-4" onClick={(e) => (e.target as HTMLElement).closest("a") && setAberta(false)}>
            <div className="mb-2 flex items-center justify-between">
              <span className="font-bold text-texto">{rotulo}</span>
              <button type="button" onClick={() => setAberta(false)} aria-label="Fechar" className="h-10 w-10 text-2xl leading-none">×</button>
            </div>
            {children}
          </div>
        </div>
      )}
    </>
  );
}
