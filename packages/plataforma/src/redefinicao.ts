import { randomBytes } from "node:crypto";
import type { Consulta } from "./conexao";

/**
 * Grava o token que abre /redefinir-senha?token=, válido por 1 hora, e apaga os links anteriores da conta.
 * Não confere permissão: fica fora de `exports`, só para uso dentro do pacote.
 */
export async function gravarRedefinicao(db: Consulta, usuarioId: string): Promise<string> {
  const token = randomBytes(24).toString("base64url");
  await db.query(
    `delete from autenticacao."verification" where "identifier" like 'reset-password:%' and "value" = $1`,
    [usuarioId],
  );
  await db.query(
    `insert into autenticacao."verification" ("identifier", "value", "expiresAt")
     values ($1, $2, now() + interval '1 hour')`,
    [`reset-password:${token}`, usuarioId],
  );
  return token;
}
