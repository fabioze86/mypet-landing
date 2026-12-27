"use client";

import { useState, type FormEvent } from "react";
import { loginCliente, mensagemDeErro } from "@/lib/login-cliente";
import { Aviso, Botao, Campo } from "../_componentes/ui";

export function FormEsqueci() {
  const [estado, setEstado] = useState<{ erro?: string; enviado?: boolean }>({});
  const [enviando, setEnviando] = useState(false);

  async function pedir(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email"));
    setEnviando(true);
    const { error } = await loginCliente.requestPasswordReset({ email, redirectTo: "/redefinir-senha" });
    setEstado(error ? { erro: mensagemDeErro(error) } : { enviado: true });
    setEnviando(false);
  }

  if (estado.enviado) {
    return <Aviso tipo="ok">Se houver uma conta com esse e-mail, o link chega em alguns minutos.</Aviso>;
  }
  return (
    <form method="post" onSubmit={pedir}>
      <Campo rotulo="E-mail" name="email" type="email" autoComplete="username" required />
      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <Botao type="submit" disabled={enviando} className="w-full">
        {enviando ? "Enviando…" : "Enviar link"}
      </Botao>
    </form>
  );
}
