import { Aviso, Cartao } from "../_componentes/ui";
import { FormRedefinir } from "./form-redefinir";

export default async function RedefinirSenha({ searchParams }: PageProps<"/redefinir-senha">) {
  const { token } = await searchParams;
  return (
    <Cartao titulo="Criar senha nova">
      {typeof token === "string" ? (
        <FormRedefinir token={token} />
      ) : (
        <Aviso tipo="erro">Link inválido ou vencido. Peça um novo.</Aviso>
      )}
    </Cartao>
  );
}
