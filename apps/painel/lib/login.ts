import "server-only";
import { criarLogin, type Login } from "@mypet/plataforma/login";
import { lerSegredo, lerUrlDoPainel } from "./configuracao";
import { enviarRedefinicao, smtpConfigurado } from "./email";

let instancia: Login | undefined;

export function urlDoPainel(): string {
  return lerUrlDoPainel();
}

/** Criado no primeiro uso, para o build não depender das variáveis de produção. */
export function login(): Login {
  if (!instancia) {
    instancia = criarLogin({
      baseURL: urlDoPainel(),
      secret: lerSegredo(),
      enviarRedefinicao: smtpConfigurado() ? enviarRedefinicao : null,
    });
  }
  return instancia;
}
