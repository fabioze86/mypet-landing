"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { loginCliente, mensagemDeErro } from "@/lib/login-cliente";
import { Aviso, Botao, Campo } from "../_componentes/ui";

export function FormRedefinir({ token }: { token: string }) {
  const [estado, setEstado] = useState<{ erro?: string; pronto?: boolean }>({});
  const [enviando, setEnviando] = useState(false);

  async function redefinir(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const newPassword = String(new FormData(e.currentTarget).get("senha"));
    setEnviando(true);
    const { error } = await loginCliente.resetPassword({ newPassword, token });
    setEstado(error ? { erro: mensagemDeErro(error) } : { pronto: true });
    setEnviando(false);
  }

  if (estado.pronto) {
    return (
      <>
        <Aviso tipo="ok">Senha alterada.</Aviso>
        <Link href="/entrar" className="text-sm underline">
          Entrar no painel
        </Link>
      </>
    );
  }
  return (
    <form method="post" onSubmit={redefinir}>
      <Campo rotulo="Senha nova" name="senha" type="password" autoComplete="new-password" minLength={12} required dica="Pelo menos 12 caracteres." />
      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <Botao type="submit" disabled={enviando} className="w-full">
        {enviando ? "Salvando…" : "Salvar senha"}
      </Botao>
    </form>
  );
}
