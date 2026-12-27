"use client";

import Link from "next/link";
import QRCode from "qrcode";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { loginCliente, mensagemDeErro, precisaEntrarDeNovo } from "@/lib/login-cliente";
import { Aviso, Botao, Campo } from "../_componentes/ui";
import { useEnvio } from "../_componentes/use-envio";

type Dados = { qr: string; segredo: string; reservas: string[] };

export function AtivarDuasEtapas({ destino }: { destino: string }) {
  const [dados, setDados] = useState<Dados | null>(null);
  const [sessaoVencida, setSessaoVencida] = useState(false);
  const { erro, enviando, enviar } = useEnvio();
  const passo2 = useRef<HTMLParagraphElement>(null);

  // O formulário da senha some: o foco vai para o começo do passo seguinte.
  useEffect(() => {
    if (dados) passo2.current?.focus();
  }, [dados]);

  function iniciar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("senha"));
    enviar(async () => {
      const { data, error } = await loginCliente.twoFactor.enable({ password });
      if (error || !data || !("totpURI" in data)) {
        setSessaoVencida(precisaEntrarDeNovo(error));
        return { erro: mensagemDeErro(error) };
      }
      setDados({
        qr: await QRCode.toDataURL(data.totpURI, { width: 220, margin: 1 }),
        segredo: new URL(data.totpURI).searchParams.get("secret") ?? "",
        reservas: data.backupCodes,
      });
    });
  }

  function confirmar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("codigo")).trim();
    enviar(async () => {
      const { error } = await loginCliente.twoFactor.verifyTotp({ code });
      if (error) {
        setSessaoVencida(precisaEntrarDeNovo(error));
        return { erro: mensagemDeErro(error) };
      }
      window.location.assign(destino);
      return { saindo: true };
    });
  }

  const aviso = erro && (
    <>
      <Aviso tipo="erro">{erro}</Aviso>
      {sessaoVencida && (
        <Link href={`/entrar?destino=${encodeURIComponent("/seguranca")}`} className="mb-4 block text-sm underline">
          Entrar de novo
        </Link>
      )}
    </>
  );

  if (!dados) {
    return (
      <form key="senha" method="post" onSubmit={iniciar}>
        <Campo rotulo="Confirme sua senha" name="senha" type="password" autoComplete="current-password" required />
        {aviso}
        <Botao type="submit" disabled={enviando}>
          Continuar
        </Botao>
      </form>
    );
  }
  return (
    <form key="codigo" method="post" onSubmit={confirmar}>
      <p ref={passo2} tabIndex={-1} className="mb-2 text-sm">
        1. Leia o QR Code no aplicativo autenticador.
      </p>
      {/* eslint-disable-next-line @next/next/no-img-element -- imagem gerada no navegador */}
      <img src={dados.qr} alt="QR Code para o aplicativo autenticador" width={220} height={220} className="mb-2" />
      <p className="mb-4 break-all text-xs text-slate-500">Ou digite esta chave: {dados.segredo}</p>
      <p className="mb-2 text-sm">2. Guarde estes códigos de reserva. Eles não aparecem de novo.</p>
      <ul className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-slate-50 p-3 font-mono text-sm">
        {dados.reservas.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <Campo rotulo="3. Digite o código que aparece no aplicativo" name="codigo" inputMode="numeric" autoComplete="one-time-code" required />
      {aviso}
      <Botao type="submit" disabled={enviando}>
        Ligar
      </Botao>
    </form>
  );
}
