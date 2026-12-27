import Link from "next/link";
import { exigirAcessoGeral } from "@/lib/sessao";
import { CampoMantido } from "../../_componentes/campo-mantido";
import { FormAcao } from "../../_componentes/form-acao";
import { Cartao } from "../../_componentes/ui";
import { criar } from "./actions";

export default async function NovaLoja() {
  await exigirAcessoGeral();
  return (
    <Cartao titulo="Nova loja">
      <FormAcao acao={criar} botao="Criar loja">
        <CampoMantido rotulo="Nome" name="nome" required maxLength={80} />
        <CampoMantido rotulo="Identificador" name="slug" required maxLength={40} dica="Letras minúsculas, números e hífen. Não muda depois." />
        <CampoMantido rotulo="Domínio" name="dominio" required dica="Sem https://. Exemplo: www.loja.com.br" />
        <CampoMantido rotulo="E-mail do dono" name="email" type="email" required />
      </FormAcao>
      <Link href="/lojas?todas=1" className="mt-4 flex min-h-11 items-center text-sm underline">
        Voltar para as lojas
      </Link>
    </Cartao>
  );
}
