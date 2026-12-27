import Link from "next/link";
import { lerConvite } from "@mypet/plataforma/convites";
import { usuarioAtual } from "@/lib/sessao";
import { CampoMantido } from "../../_componentes/campo-mantido";
import { FormAcao } from "../../_componentes/form-acao";
import { Sair } from "../../_componentes/sair";
import { Aviso, Campo, Cartao } from "../../_componentes/ui";
import { aceitarComConta, aceitarNovo } from "./actions";

export default async function Convite({ params }: PageProps<"/convite/[codigo]">) {
  const { codigo } = await params;
  const convite = await lerConvite(codigo);
  if (!convite) {
    return (
      <Cartao titulo="Convite">
        <Aviso tipo="erro">Convite inválido ou vencido. Peça um novo.</Aviso>
      </Cartao>
    );
  }
  const papel = convite.papel === "dono" ? "dono" : "operador";
  const resumo = (
    <p className="mb-4 text-sm text-slate-600">
      Acesso de <strong>{papel}</strong> para <strong>{convite.email}</strong>.
    </p>
  );

  const usuario = await usuarioAtual();
  const titulo = `Convite para ${convite.loja}`;
  const aqui = `/convite/${codigo}`;
  const entrarEVoltar = `/entrar?destino=${encodeURIComponent(aqui)}`;
  const contaAtual = usuario && (
    <p className="mb-4 text-sm text-slate-600">
      Você está conectado como <strong>{usuario.email}</strong>.
    </p>
  );

  if (!convite.jaTemConta) {
    return (
      <Cartao titulo={titulo}>
        {resumo}
        {usuario ? (
          <>
            {contaAtual}
            <Sair voltarPara={aqui} rotulo="Sair para criar o acesso" />
          </>
        ) : (
          <FormAcao acao={aceitarNovo.bind(null, codigo)} botao="Criar acesso">
            <CampoMantido rotulo="Seu nome" name="nome" autoComplete="name" required />
            <Campo rotulo="Crie uma senha" name="senha" type="password" autoComplete="new-password" minLength={12} required dica="Pelo menos 12 caracteres." />
          </FormAcao>
        )}
      </Cartao>
    );
  }

  return (
    <Cartao titulo={titulo}>
      {resumo}
      {!usuario ? (
        <Link href={entrarEVoltar} className="text-sm underline">
          Entre na sua conta para aceitar
        </Link>
      ) : (
        <>
          {contaAtual}
          {usuario.email.toLowerCase() === convite.email ? (
            <>
              <FormAcao acao={aceitarComConta.bind(null, codigo)} botao="Aceitar convite" />
              <Sair />
            </>
          ) : (
            <Sair voltarPara={entrarEVoltar} rotulo="Sair e entrar com outra conta" />
          )}
        </>
      )}
    </Cartao>
  );
}
