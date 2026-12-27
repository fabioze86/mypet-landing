"use client";

import { createContext, useActionState, type ReactNode } from "react";
import type { Resultado } from "@/lib/acao";
import { LinkParaCopiar } from "./link-para-copiar";
import { Aviso, Botao } from "./ui";

/** Última resposta do formulário, para os campos mostrarem o que foi gravado. */
export const RespostaDoFormulario = createContext<Resultado>(undefined);

export function FormAcao({
  acao,
  botao,
  secundario,
  confirmar,
  avisoAbaixo,
  children,
}: {
  acao: (anterior: Resultado, dados: FormData) => Promise<Resultado>;
  botao: string;
  secundario?: boolean;
  confirmar?: string;
  /** Para botões lado a lado: avisos e link vêm depois do botão. */
  avisoAbaixo?: boolean;
  children?: ReactNode;
}) {
  const [estado, enviar, enviando] = useActionState(acao, undefined);
  const envio = (
    <Botao type="submit" secundario={secundario} disabled={enviando}>
      {enviando ? "Aguarde…" : botao}
    </Botao>
  );
  return (
    <form
      action={enviar}
      onSubmit={(e) => {
        if (confirmar && !window.confirm(confirmar)) e.preventDefault();
      }}
    >
      <RespostaDoFormulario value={estado}>{children}</RespostaDoFormulario>
      {avisoAbaixo && envio}
      {estado?.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <Aviso tipo="ok">{estado?.ok}</Aviso>
      {estado?.link && <LinkParaCopiar key={estado.link} link={estado.link} />}
      {!avisoAbaixo && envio}
    </form>
  );
}
