"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { loginCliente, mensagemDeErro } from "@/lib/login-cliente";
import { Aviso, Botao, Campo } from "../_componentes/ui";
import { useEnvio } from "../_componentes/use-envio";
import { PedirLinkNovo } from "./link-novo";

export function FormRedefinir({ token }: { token: string }) {
  const [pronto, setPronto] = useState(false);
  const [vencido, setVencido] = useState(false);
  const { erro, enviando, enviar } = useEnvio();

  function redefinir(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const newPassword = String(new FormData(e.currentTarget).get("senha"));
    enviar(async () => {
      const { error } = await loginCliente.resetPassword({ newPassword, token });
      if (error) {
        setVencido(error.code === "INVALID_TOKEN");
        return { erro: mensagemDeErro(error) };
      }
      setPronto(true);
    });
  }

  return (
    <>
      <Aviso tipo="ok">{pronto && "Senha alterada."}</Aviso>
      {pronto ? (
        <Link href="/entrar" className="text-sm underline">
          Entrar no painel
        </Link>
      ) : (
        <form method="post" onSubmit={redefinir}>
          <Campo rotulo="Senha nova" name="senha" type="password" autoComplete="new-password" minLength={12} required dica="Pelo menos 12 caracteres." />
          {erro && <Aviso tipo="erro">{erro}</Aviso>}
          {erro && vencido && <PedirLinkNovo />}
          <Botao type="submit" disabled={enviando} className="w-full">
            {enviando ? "Salvando…" : "Salvar senha"}
          </Botao>
        </form>
      )}
    </>
  );
}
