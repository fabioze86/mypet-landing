"use client";

import { useState, type FormEvent } from "react";
import { loginCliente, mensagemDeErro } from "@/lib/login-cliente";
import { Aviso, Botao, Campo } from "../_componentes/ui";
import { useEnvio } from "../_componentes/use-envio";

export function FormEsqueci() {
  const [enviado, setEnviado] = useState(false);
  const { erro, enviando, enviar } = useEnvio();

  function pedir(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email"));
    enviar(async () => {
      const { error } = await loginCliente.requestPasswordReset({ email, redirectTo: "/redefinir-senha" });
      if (error) return { erro: mensagemDeErro(error) };
      setEnviado(true);
    });
  }

  return (
    <>
      <Aviso tipo="ok">{enviado && "Se houver uma conta com esse e-mail, o link chega em alguns minutos."}</Aviso>
      {!enviado && (
        <form method="post" onSubmit={pedir}>
          <Campo rotulo="E-mail" name="email" type="email" autoComplete="username" required />
          {erro && <Aviso tipo="erro">{erro}</Aviso>}
          <Botao type="submit" disabled={enviando} className="w-full">
            {enviando ? "Enviando…" : "Enviar link"}
          </Botao>
        </form>
      )}
    </>
  );
}
