"use client";

import { createAuthClient } from "better-auth/react";
import { twoFactorClient } from "better-auth/client/plugins";
import { FALHA } from "./envio";

export const loginCliente = createAuthClient({ plugins: [twoFactorClient()] });

const MENSAGENS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "E-mail ou senha incorretos.",
  INVALID_PASSWORD: "Senha incorreta.",
  INVALID_CODE: "Código incorreto. Confira e tente de novo.",
  INVALID_TOKEN: "Link inválido ou vencido. Peça um novo.",
  PASSWORD_TOO_SHORT: "A senha precisa de pelo menos 12 caracteres.",
  PASSWORD_TOO_LONG: "Senha muito longa. Use no máximo 128 caracteres.",
  INVALID_BACKUP_CODE: "Código incorreto. Confira e tente de novo.",
  ACCOUNT_TEMPORARILY_LOCKED: "Muitas tentativas erradas. Sua conta está bloqueada por 15 minutos.",
  TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: "Muitas tentativas. Volte e entre de novo com sua senha.",
  INVALID_TWO_FACTOR_COOKIE: "Esta entrada expirou. Volte e entre de novo com sua senha.",
};

type Erro = { status?: number; code?: string } | null | undefined;

// Respostas 401 que falam do que foi digitado, não da sessão.
const DIGITADO = ["INVALID_CODE", "INVALID_BACKUP_CODE", "INVALID_EMAIL_OR_PASSWORD"];

export function precisaEntrarDeNovo(erro: Erro): boolean {
  return erro?.status === 401 && !DIGITADO.includes(erro.code ?? "");
}

export function mensagemDeErro(erro: Erro, { naEntrada = false } = {}): string {
  // O código vem antes do status: o bloqueio da conta também responde 429.
  if (erro?.code && MENSAGENS[erro.code]) return MENSAGENS[erro.code];
  if (erro?.status === 429) return "Muitas tentativas. Aguarde alguns minutos.";
  if (erro?.status === 401) return naEntrada ? "E-mail ou senha incorretos." : "Sua sessão venceu. Entre de novo.";
  return FALHA;
}
