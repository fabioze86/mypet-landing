import Link from "next/link";
import { lerConvite } from "@mypet/plataforma/convites";
import { usuarioAtual } from "@/lib/sessao";
import { FormAcao } from "../../_componentes/form-acao";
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

  if (!convite.jaTemConta) {
    return (
      <Cartao titulo={`Convite para ${convite.loja}`}>
        {resumo}
        <FormAcao acao={aceitarNovo.bind(null, codigo)} botao="Criar acesso">
          <Campo rotulo="Seu nome" name="nome" autoComplete="name" required />
          <Campo rotulo="Crie uma senha" name="senha" type="password" autoComplete="new-password" minLength={12} required dica="Pelo menos 12 caracteres." />
        </FormAcao>
      </Cartao>
    );
  }

  const usuario = await usuarioAtual();
  return (
    <Cartao titulo={`Convite para ${convite.loja}`}>
      {resumo}
      {usuario ? (
        <FormAcao acao={aceitarComConta.bind(null, codigo)} botao="Aceitar convite" />
      ) : (
        <Link href={`/entrar?destino=${encodeURIComponent(`/convite/${codigo}`)}`} className="text-sm underline">
          Entre na sua conta para aceitar
        </Link>
      )}
    </Cartao>
  );
}
