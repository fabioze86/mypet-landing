import { redirect } from "next/navigation";
import { destinoSeguro } from "@/lib/destino";
import { usuarioAtual } from "@/lib/sessao";
import { Cartao } from "../_componentes/ui";
import { FormEntrar } from "./form-entrar";

export default async function Entrar({ searchParams }: PageProps<"/entrar">) {
  const destino = destinoSeguro((await searchParams).destino);
  if (await usuarioAtual()) redirect(destino);
  return (
    <Cartao titulo="Entrar no painel">
      <FormEntrar destino={destino} />
    </Cartao>
  );
}
