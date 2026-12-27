"use client";

import { useRef, useState } from "react";
import { Botao } from "./ui";

/** Link de convite ou de senha: campo selecionável e botão de copiar. */
export function LinkParaCopiar({ link }: { link: string }) {
  const [retorno, setRetorno] = useState("");
  const campo = useRef<HTMLInputElement>(null);

  async function copiar() {
    setRetorno("");
    try {
      // Sem HTTPS ou sem permissão, a área de transferência falha ou nem existe.
      await navigator.clipboard.writeText(link);
      setRetorno("Copiado");
    } catch {
      campo.current?.select();
      setRetorno("Não foi possível copiar. O link está selecionado: copie manualmente.");
    }
  }

  return (
    <div className="mb-4">
      <div className="flex gap-2">
        <input
          ref={campo}
          readOnly
          aria-label="Link para copiar"
          value={link}
          onFocus={(e) => e.currentTarget.select()}
          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
        />
        <Botao type="button" secundario onClick={copiar}>
          Copiar
        </Botao>
      </div>
      <p role="status" className="mt-1 text-sm text-slate-600">
        {retorno}
      </p>
    </div>
  );
}
