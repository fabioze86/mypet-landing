import Link from "next/link";
import { destinoSeguro } from "@/lib/destino";
import { exigirUsuario } from "@/lib/sessao";
import { Sair } from "../_componentes/sair";
import { Aviso, Cartao } from "../_componentes/ui";
import { AtivarDuasEtapas } from "./ativar";

export default async function Seguranca({ searchParams }: PageProps<"/seguranca">) {
  const usuario = await exigirUsuario({ semDuasEtapas: true });
  const destino = destinoSeguro((await searchParams).destino);
  return (
    <Cartao titulo="Verificação em duas etapas">
      {usuario.duasEtapas ? (
        <>
          <Aviso tipo="ok">Está ligada na sua conta.</Aviso>
          <Link href="/lojas" className="text-sm underline">
            Ver minhas lojas
          </Link>
        </>
      ) : (
        <>
          <p className="mb-4 text-sm text-slate-600">
            Além da senha, o painel pede um código de um aplicativo autenticador no celular.
            {usuario.acessoGeral && " Seu acesso alcança todas as lojas, então ela é obrigatória."}
          </p>
          <AtivarDuasEtapas destino={destino} />
        </>
      )}
      <div className="mt-4">
        <Sair />
      </div>
    </Cartao>
  );
}
