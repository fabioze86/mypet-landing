import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { acessoALoja, type Acesso } from "@mypet/plataforma/acesso";
import { login } from "./login";

export type Usuario = { id: string; nome: string; email: string; acessoGeral: boolean; duasEtapas: boolean };

export const usuarioAtual = cache(async (): Promise<Usuario | null> => {
  // Lido antes de login(): marca a página como dinâmica e evita criar o login durante o build.
  const cabecalhos = await headers();
  const sessao = await login().api.getSession({ headers: cabecalhos });
  if (!sessao || sessao.user.situacao !== "ativo") return null;
  const u = sessao.user;
  return { id: u.id, nome: u.name, email: u.email, acessoGeral: u.acessoGeral, duasEtapas: Boolean(u.twoFactorEnabled) };
});

/** Exige login. Acesso geral sem verificação em duas etapas só consegue abrir /seguranca. */
export async function exigirUsuario(opcoes: { semDuasEtapas?: boolean; voltarPara?: string } = {}): Promise<Usuario> {
  const usuario = await usuarioAtual();
  if (!usuario) redirect("/entrar");
  if (usuario.acessoGeral && !usuario.duasEtapas && !opcoes.semDuasEtapas) {
    redirect(opcoes.voltarPara ? `/seguranca?destino=${encodeURIComponent(opcoes.voltarPara)}` : "/seguranca");
  }
  return usuario;
}

export async function exigirAcessoGeral(): Promise<Usuario> {
  const usuario = await exigirUsuario();
  if (!usuario.acessoGeral) notFound();
  return usuario;
}

const buscarAcesso = cache(acessoALoja);

/** Toda página e toda ação de loja começa por aqui. Loja sem vínculo responde como inexistente. */
export async function exigirAcesso(slug: string): Promise<Acesso> {
  const usuario = await exigirUsuario();
  const acesso = await buscarAcesso(usuario.id, slug);
  if (!acesso) notFound();
  if (acesso.loja.situacao === "suspensa" && acesso.papel !== "geral") redirect("/loja-suspensa");
  return acesso;
}
