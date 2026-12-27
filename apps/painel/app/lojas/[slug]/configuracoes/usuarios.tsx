"use client";

import { createContext, useContext, useState, type ComponentProps, type ReactNode } from "react";
import { FormAcao } from "../../../_componentes/form-acao";
import { Aviso } from "../../../_componentes/ui";

const Avisar = createContext<(mensagem: string) => void>(() => {});

/** Guarda a confirmação fora da lista: a linha removida some junto com o formulário. */
export function ComAvisoDeRemocao({ children }: { children: ReactNode }) {
  const [mensagem, setMensagem] = useState("");
  return (
    <Avisar value={setMensagem}>
      <Aviso tipo="ok">{mensagem}</Aviso>
      {children}
    </Avisar>
  );
}

type Remocao = Pick<ComponentProps<typeof FormAcao>, "acao" | "confirmar" | "botao"> & { mensagem: string };

/** Botão que tira a própria linha da lista; a mensagem aparece no ComAvisoDeRemocao em volta. */
export function Remover({ acao, mensagem, ...props }: Remocao) {
  const avisar = useContext(Avisar);
  return (
    <FormAcao
      {...props}
      acao={async (anterior, dados) => {
        avisar("");
        const resposta = await acao(anterior, dados);
        if (resposta?.ok) avisar(mensagem);
        return resposta;
      }}
      secundario
      avisoAbaixo
    />
  );
}
