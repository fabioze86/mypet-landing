import Link from "next/link";
import { exigirUsuario } from "@/lib/sessao";
import { Cartao } from "../_componentes/ui";

export default async function LojaSuspensa() {
  await exigirUsuario();
  return (
    <Cartao titulo="Loja suspensa">
      <p className="mb-4 text-sm text-slate-600">O acesso a esta loja está suspenso. Fale com o administrador do painel.</p>
      <Link href="/lojas?todas=1" className="text-sm underline">
        Ver minhas lojas
      </Link>
    </Cartao>
  );
}
