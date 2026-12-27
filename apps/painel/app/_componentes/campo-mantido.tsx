"use client";

import { useContext, useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { RespostaDoFormulario } from "./form-acao";
import { Campo } from "./ui";

/** Guarda o que foi digitado; depois de um envio aceito, volta a mostrar o que está gravado. */
function useMantido(defaultValue: ComponentProps<"input">["defaultValue"]) {
  const resposta = useContext(RespostaDoFormulario);
  const gravado = String(defaultValue ?? "");
  const [valor, setValor] = useState(gravado);
  const [visto, setVisto] = useState({ resposta, gravado });
  if (visto.resposta !== resposta || visto.gravado !== gravado) {
    setVisto({ resposta, gravado });
    if (resposta?.ok) setValor(gravado);
  }
  return [valor, setValor] as const;
}

/** O React limpa o formulário depois da ação; este campo guarda o que foi digitado. */
export function CampoMantido({ defaultValue, ...props }: ComponentProps<typeof Campo>) {
  const [valor, setValor] = useMantido(defaultValue);
  return <Campo {...props} value={valor} onChange={(e) => setValor(e.target.value)} />;
}

/** O mesmo para um texto de várias linhas. */
export function AreaMantida({ defaultValue, ...props }: ComponentProps<"textarea">) {
  const [valor, setValor] = useMantido(defaultValue);
  return <textarea {...props} value={valor} onChange={(e) => setValor(e.target.value)} />;
}

/** O mesmo para uma lista de opções. */
export function SelecaoMantida({ defaultValue, ...props }: ComponentProps<"select">) {
  const [valor, setValor] = useMantido(defaultValue as string);
  const lista = useRef<HTMLSelectElement>(null);
  // A limpeza do formulário volta à opção marcada como padrão, que o React não atualiza num select.
  useLayoutEffect(() => {
    for (const opcao of lista.current?.options ?? []) opcao.defaultSelected = opcao.selected = opcao.value === valor;
  });
  return <select {...props} ref={lista} value={valor} onChange={(e) => setValor(e.target.value)} />;
}
