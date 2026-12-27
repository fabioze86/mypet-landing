"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { loginCliente, mensagemDeErro } from "@/lib/login-cliente";
import { Aviso, Botao, Campo } from "../../_componentes/ui";
import { useEnvio } from "../../_componentes/use-envio";

export function FormCodigo({ destino }: { destino: string }) {
  const [reserva, setReserva] = useState(false);
  const { erro, enviando, enviar, limparErro } = useEnvio();

  function verificar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("codigo")).trim();
    enviar(async () => {
      const { error } = reserva
        ? await loginCliente.twoFactor.verifyBackupCode({ code })
        : await loginCliente.twoFactor.verifyTotp({ code });
      if (error) return { erro: mensagemDeErro(error) };
      window.location.assign(destino);
      return { saindo: true };
    });
  }

  return (
    <form method="post" onSubmit={verificar}>
      <Campo
        key={String(reserva)}
        rotulo={reserva ? "Código de reserva" : "Código do aplicativo autenticador"}
        name="codigo"
        inputMode={reserva ? "text" : "numeric"}
        autoComplete="one-time-code"
        required
        autoFocus
      />
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <Botao type="submit" disabled={enviando} className="w-full">
        {enviando ? "Verificando…" : "Verificar"}
      </Botao>
      <button type="button" onClick={() => {
          limparErro();
          setReserva(!reserva);
        }} className="mt-4 min-h-11 w-full text-sm underline">
        {reserva ? "Usar o aplicativo autenticador" : "Usar um código de reserva"}
      </button>
      <Link href={`/entrar?destino=${encodeURIComponent(destino)}`} className="block text-center text-sm underline">
        Voltar para a entrada
      </Link>
    </form>
  );
}
