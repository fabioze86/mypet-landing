"use server";

import { redirect } from "next/navigation";
import { aceitarConviteComContaNova, aceitarConviteLogado } from "@mypet/plataforma/convites";
import { executar, texto, type Resultado } from "@/lib/acao";
import { exigirUsuario } from "@/lib/sessao";

export async function aceitarNovo(codigo: string, _: Resultado, dados: FormData): Promise<Resultado> {
  return executar(async () => {
    const slug = await aceitarConviteComContaNova(codigo, { nome: texto(dados, "nome"), senha: texto(dados, "senha") });
    redirect(`/entrar?destino=${encodeURIComponent(`/lojas/${slug}`)}`);
  });
}

export async function aceitarComConta(codigo: string): Promise<Resultado> {
  return executar(async () => {
    const usuario = await exigirUsuario();
    const slug = await aceitarConviteLogado(codigo, usuario.id);
    redirect(`/lojas/${slug}`);
  });
}
