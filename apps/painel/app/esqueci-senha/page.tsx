import { smtpConfigurado } from "@/lib/email";
import { Cartao } from "../_componentes/ui";
import { FormEsqueci } from "./form-esqueci";

export const dynamic = "force-dynamic";

export default function EsqueciSenha() {
  return (
    <Cartao titulo="Esqueci minha senha">
      {smtpConfigurado() ? (
        <FormEsqueci />
      ) : (
        <p className="text-sm text-slate-600">Peça ao administrador do painel um link para criar uma senha nova.</p>
      )}
    </Cartao>
  );
}
