"use client";

import { destinoSeguro } from "@/lib/destino";
import { mensagemDeErro, loginCliente } from "@/lib/login-cliente";
import { Aviso } from "./ui";
import { useEnvio } from "./use-envio";

/** voltarPara: caminho interno aberto depois de sair. */
export function Sair({ voltarPara, rotulo = "Sair" }: { voltarPara?: string; rotulo?: string }) {
  const { erro, enviando, enviar } = useEnvio();

  function sair() {
    enviar(async () => {
      const { error } = await loginCliente.signOut();
      if (error) return { erro: mensagemDeErro(error) };
      window.location.assign(voltarPara ? destinoSeguro(voltarPara) : "/entrar");
      return { saindo: true };
    });
  }

  return (
    <>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <button type="button" className="min-h-11 text-sm underline disabled:opacity-60" disabled={enviando} onClick={sair}>
        {rotulo}
      </button>
    </>
  );
}
