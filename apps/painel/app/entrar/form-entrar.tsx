"use client";

import Link from "next/link";
import type { FormEvent } from "react";
import { loginCliente, mensagemDeErro } from "@/lib/login-cliente";
import { Aviso, Botao, Campo } from "../_componentes/ui";
import { useEnvio } from "../_componentes/use-envio";

export function FormEntrar({ destino }: { destino: string }) {
  const { erro, enviando, enviar } = useEnvio();

  function entrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const dados = new FormData(e.currentTarget);
    enviar(async () => {
      const { data, error } = await loginCliente.signIn.email({
        email: String(dados.get("email")),
        password: String(dados.get("senha")),
      });
      if (error) return { erro: mensagemDeErro(error, { naEntrada: true }) };
      const pedeCodigo = "twoFactorRedirect" in data && data.twoFactorRedirect;
      window.location.assign(pedeCodigo ? `/entrar/codigo?destino=${encodeURIComponent(destino)}` : destino);
      return { saindo: true };
    });
  }

  return (
    <form method="post" onSubmit={entrar}>
      <Campo rotulo="E-mail" name="email" type="email" autoComplete="username" required />
      <Campo rotulo="Senha" name="senha" type="password" autoComplete="current-password" required />
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <Botao type="submit" disabled={enviando} className="w-full">
        {enviando ? "Entrando…" : "Entrar"}
      </Botao>
      <Link href="/esqueci-senha" className="mt-4 block text-center text-sm underline">
        Esqueci minha senha
      </Link>
    </form>
  );
}
