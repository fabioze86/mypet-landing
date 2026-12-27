"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cancelarConvite, criarConvite } from "@mypet/plataforma/convites";
import { alterarSituacao, definirDominios, renomearLoja } from "@mypet/plataforma/lojas";
import { alterarPapel, removerMembro } from "@mypet/plataforma/membros";
import type { Papel } from "@mypet/plataforma/permissoes";
import { criarRedefinicaoDeSenha, definirSituacaoDoUsuario } from "@mypet/plataforma/usuarios";
import { executar, texto, type Resultado } from "@/lib/acao";
import { enviarConvite } from "@/lib/email";
import { urlDoPainel } from "@/lib/login";
import { exigirAcesso } from "@/lib/sessao";

// Os argumentos vêm do navegador: o acesso é conferido aqui e a permissão, dentro de cada função.
function atualizar() {
  revalidatePath("/lojas/[slug]", "layout");
}

export async function renomear(slug: string, _: Resultado, dados: FormData): Promise<Resultado> {
  return executar(async () => {
    await renomearLoja(await exigirAcesso(slug), texto(dados, "nome"));
    atualizar();
    return { ok: "Nome salvo." };
  });
}

export async function convidar(slug: string, _: Resultado, dados: FormData): Promise<Resultado> {
  return executar(async () => {
    const acesso = await exigirAcesso(slug);
    const email = texto(dados, "email");
    const codigo = await criarConvite(acesso, { email, papel: texto(dados, "papel") });
    const link = `${urlDoPainel()}/convite/${codigo}`;
    const enviado = await enviarConvite(email, acesso.loja.nome, link);
    atualizar();
    return { ok: enviado ? "Convite enviado." : "Convite criado. Copie o link e mande para a pessoa.", link };
  });
}

export async function cancelarConviteDaLoja(slug: string, conviteId: string): Promise<Resultado> {
  return executar(async () => {
    await cancelarConvite(await exigirAcesso(slug), conviteId);
    atualizar();
    return { ok: "Convite cancelado." };
  });
}

export async function mudarPapel(slug: string, usuarioId: string, papel: Papel): Promise<Resultado> {
  return executar(async () => {
    const acesso = await exigirAcesso(slug);
    await alterarPapel(acesso, usuarioId, papel);
    atualizar();
    // Quem deixa de ser dono perde esta página: sem o desvio, veria "Página não encontrada".
    if (usuarioId === acesso.usuarioId && papel === "operador" && acesso.papel !== "geral") redirect(`/lojas/${slug}`);
    return { ok: "Perfil alterado." };
  });
}

export async function remover(slug: string, usuarioId: string): Promise<Resultado> {
  return executar(async () => {
    const acesso = await exigirAcesso(slug);
    await removerMembro(acesso, usuarioId);
    atualizar();
    if (usuarioId === acesso.usuarioId && acesso.papel !== "geral") redirect("/lojas?todas=1");
    return { ok: "Acesso removido." };
  });
}

export async function mudarUsuario(slug: string, usuarioId: string, situacao: "ativo" | "inativo"): Promise<Resultado> {
  return executar(async () => {
    await definirSituacaoDoUsuario(await exigirAcesso(slug), usuarioId, situacao === "ativo" ? "ativo" : "inativo");
    atualizar();
    return { ok: situacao === "ativo" ? "Usuário reativado." : "Usuário desativado." };
  });
}

export async function novaSenha(slug: string, usuarioId: string): Promise<Resultado> {
  return executar(async () => {
    const token = await criarRedefinicaoDeSenha(await exigirAcesso(slug), usuarioId);
    return { ok: "Copie o link. Ele vale por 1 hora.", link: `${urlDoPainel()}/redefinir-senha?token=${token}` };
  });
}

export async function salvarDominios(slug: string, _: Resultado, dados: FormData): Promise<Resultado> {
  return executar(async () => {
    const acesso = await exigirAcesso(slug);
    const lista = texto(dados, "dominios").split(/\s+/).filter(Boolean);
    await definirDominios(acesso, lista);
    atualizar();
    return { ok: "Domínios salvos." };
  });
}

export async function mudarSituacaoDaLoja(slug: string, situacao: "ativa" | "suspensa"): Promise<Resultado> {
  return executar(async () => {
    await alterarSituacao(await exigirAcesso(slug), situacao === "ativa" ? "ativa" : "suspensa");
    atualizar();
    return { ok: situacao === "ativa" ? "Loja reativada." : "Loja suspensa." };
  });
}
