import { bancoResponde } from "@mypet/plataforma/conexao";
import { lerSegredo, lerUrlDoPainel } from "./configuracao";

/** O painel só está de pé com o login configurado e o banco migrado. O motivo vai só para o log. */
export async function painelSaudavel(env: Record<string, string | undefined> = process.env): Promise<boolean> {
  try {
    lerUrlDoPainel(env);
    lerSegredo(env);
  } catch (erro) {
    console.error("[painel] saúde:", (erro as Error).message);
    return false;
  }
  return bancoResponde();
}
