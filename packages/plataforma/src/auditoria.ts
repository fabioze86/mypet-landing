import type { Consulta } from "./conexao";

export async function registrar(
  db: Consulta,
  item: { lojaId: string | null; usuarioId: string | null; acao: string; alvo?: string },
): Promise<void> {
  await db.query("insert into public.auditoria (loja_id, usuario_id, acao, alvo) values ($1, $2, $3, $4)", [
    item.lojaId,
    item.usuarioId,
    item.acao,
    item.alvo ?? null,
  ]);
}
