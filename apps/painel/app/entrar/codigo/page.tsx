import { destinoSeguro } from "@/lib/destino";
import { Cartao } from "../../_componentes/ui";
import { FormCodigo } from "./form-codigo";

export default async function Codigo({ searchParams }: PageProps<"/entrar/codigo">) {
  return (
    <Cartao titulo="Verificação em duas etapas">
      <FormCodigo destino={destinoSeguro((await searchParams).destino)} />
    </Cartao>
  );
}
