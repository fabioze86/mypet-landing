"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { aceitarConviteComContaNova, aceitarConviteLogado } from "@mypet/plataforma/convites";
import { executar, texto, type Resultado } from "@/lib/acao";
import { exigirUsuario, usuarioAtual } from "@/lib/sessao";

export async function aceitarNovo(codigo: string, _: Resultado, dados: FormData): Promise<Resultado> {
  return executar(async () => {
    // Com outra sessão aberta, a pessoa cairia na loja com a conta antiga.
    if (await usuarioAtual()) {
      // A sessão foi aberta em outra aba: a página se atualiza para mostrar a conta e o botão de sair.
      refresh();
      return { erro: "Saia da conta atual antes de criar o acesso." };
    }
    const slug = await aceitarConviteComContaNova(codigo, { nome: texto(dados, "nome"), senha: texto(dados, "senha") });
    redirect(`/entrar?destino=${encodeURIComponent(`/lojas/${slug}`)}`);
  });
}

export async function aceitarComConta(codigo: string): Promise<Resultado> {
  return executar(async () => {
    const usuario = await exigirUsuario({ voltarPara: `/convite/${encodeURIComponent(codigo)}` });
    const slug = await aceitarConviteLogado(codigo, usuario.id);
    redirect(`/lojas/${slug}`);
  });
}
