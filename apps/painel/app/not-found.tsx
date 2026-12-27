import Link from "next/link";
import { Cartao } from "./_componentes/ui";

export default function NaoEncontrada() {
  return (
    <Cartao titulo="Página não encontrada">
      <Link href="/lojas" className="text-sm underline">
        Ver minhas lojas
      </Link>
    </Cartao>
  );
}
