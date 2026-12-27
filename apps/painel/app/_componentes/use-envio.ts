"use client";

import { useState } from "react";
import { executarEnvio, type Resposta } from "@/lib/envio";

/** Erro e botão travado dos formulários que falam com o login. */
export function useEnvio() {
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(tarefa: () => Promise<Resposta | void>) {
    setErro("");
    setEnviando(true);
    const resposta = await executarEnvio(tarefa);
    setErro(resposta.erro ?? "");
    if (!resposta.saindo) setEnviando(false);
  }

  return { erro, enviando, enviar, limparErro: () => setErro("") };
}
