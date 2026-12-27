"use client";

import { createContext, useContext, useState, type ComponentProps, type ReactNode } from "react";
import { FormAcao } from "../../../_componentes/form-acao";
import { Aviso } from "../../../_componentes/ui";

const Avisar = createContext<(mensagem: string) => void>(() => {});

/** Guarda a confirmação fora da lista: a linha de quem foi removido some junto com o formulário. */
export function ComAvisoDeRemocao({ children }: { children: ReactNode }) {
  const [mensagem, setMensagem] = useState("");
  return (
    <Avisar value={setMensagem}>
      <Aviso tipo="ok">{mensagem}</Aviso>
      {children}
    </Avisar>
  );
}

export function RemoverMembro({ acao, confirmar }: Pick<ComponentProps<typeof FormAcao>, "acao" | "confirmar">) {
  const avisar = useContext(Avisar);
  return (
    <FormAcao
      acao={async (anterior, dados) => {
        avisar("");
        const resposta = await acao(anterior, dados);
        if (resposta?.ok) avisar(resposta.ok);
        return resposta;
      }}
      botao="Remover da loja"
      secundario
      avisoAbaixo
      confirmar={confirmar}
    />
  );
}
