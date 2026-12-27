"use server";

import { criarLoja } from "@mypet/plataforma/lojas";
import { executar, texto, type Resultado } from "@/lib/acao";
import { enviarConvite } from "@/lib/email";
import { urlDoPainel } from "@/lib/login";
import { exigirAcessoGeral } from "@/lib/sessao";

export async function criar(_: Resultado, dados: FormData): Promise<Resultado> {
  return executar(async () => {
    const usuario = await exigirAcessoGeral();
    const email = texto(dados, "email");
    const { loja, codigoConvite } = await criarLoja(usuario.id, {
      nome: texto(dados, "nome"),
      slug: texto(dados, "slug"),
      dominio: texto(dados, "dominio"),
      emailDono: email,
    });
    const link = `${urlDoPainel()}/convite/${codigoConvite}`;
    const enviado = await enviarConvite(email, loja.nome, link);
    return { ok: enviado ? "Loja criada e convite enviado ao dono." : "Loja criada. Copie o convite e mande ao dono.", link };
  });
}
