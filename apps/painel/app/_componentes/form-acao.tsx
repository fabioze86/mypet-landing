"use client";

import { useActionState, type ReactNode } from "react";
import type { Resultado } from "@/lib/acao";
import { Aviso, Botao } from "./ui";

export function FormAcao({
  acao,
  botao,
  secundario,
  confirmar,
  children,
}: {
  acao: (anterior: Resultado, dados: FormData) => Promise<Resultado>;
  botao: string;
  secundario?: boolean;
  confirmar?: string;
  children?: ReactNode;
}) {
  const [estado, enviar, enviando] = useActionState(acao, undefined);
  return (
    <form
      action={enviar}
      onSubmit={(e) => {
        if (confirmar && !window.confirm(confirmar)) e.preventDefault();
      }}
    >
      {children}
      {estado?.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      {estado?.ok && <Aviso tipo="ok">{estado.ok}</Aviso>}
      {estado?.link && (
        <input
          readOnly
          aria-label="Link para copiar"
          value={estado.link}
          onFocus={(e) => e.currentTarget.select()}
          className="mb-4 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
        />
      )}
      <Botao type="submit" secundario={secundario} disabled={enviando}>
        {enviando ? "Aguarde…" : botao}
      </Botao>
    </form>
  );
}
