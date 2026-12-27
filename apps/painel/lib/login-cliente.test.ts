import { describe, expect, it } from "vitest";
import { mensagemDeErro } from "./login-cliente";

describe("mensagemDeErro", () => {
  it.each([
    [{ status: 429 }, "Muitas tentativas. Aguarde alguns minutos."],
    [{ status: 429, code: "DESCONHECIDO" }, "Muitas tentativas. Aguarde alguns minutos."],
    [{ status: 429, code: "ACCOUNT_TEMPORARILY_LOCKED" }, "Muitas tentativas erradas. Sua conta está bloqueada por 15 minutos."],
    [{ status: 400, code: "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE" }, "Muitas tentativas. Volte e entre de novo com sua senha."],
    [{ status: 401, code: "INVALID_TWO_FACTOR_COOKIE" }, "Esta entrada expirou. Volte e entre de novo com sua senha."],
    [{ status: 401, code: "INVALID_BACKUP_CODE" }, "Código incorreto. Confira e tente de novo."],
    [{ status: 401, code: "INVALID_CODE" }, "Código incorreto. Confira e tente de novo."],
    [{ status: 500 }, "Não foi possível concluir. Tente de novo."],
  ])("%j", (erro, esperado) => expect(mensagemDeErro(erro)).toBe(esperado));
});
