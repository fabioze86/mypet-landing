import "server-only";
import { criarLogin, type Login } from "@mypet/plataforma/login";
import { enviarRedefinicao, smtpConfigurado } from "./email";

let instancia: Login | undefined;

export function urlDoPainel(): string {
  const url = process.env.PAINEL_URL;
  if (!url) throw new Error("Variável PAINEL_URL ausente.");
  return url.replace(/\/$/, "");
}

/** Criado no primeiro uso, para o build não depender das variáveis de produção. */
export function login(): Login {
  if (!instancia) {
    const secret = process.env.PAINEL_SEGREDO;
    if (!secret || secret.length < 32) throw new Error("PAINEL_SEGREDO precisa de 32 caracteres ou mais.");
    instancia = criarLogin({
      baseURL: urlDoPainel(),
      secret,
      enviarRedefinicao: smtpConfigurado() ? enviarRedefinicao : null,
    });
  }
  return instancia;
}
