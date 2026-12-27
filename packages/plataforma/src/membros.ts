import type { Acesso } from "./acesso";
import { registrar } from "./auditoria";
import { comAutenticacao, type Consulta } from "./conexao";
import { ErroDeUso, exigir, type Papel } from "./permissoes";

export type Membro = { usuarioId: string; nome: string; email: string; papel: Papel; situacao: "ativo" | "inativo" };

export async function listarMembros(acesso: Acesso): Promise<Membro[]> {
  exigir(acesso.papel, "loja.usuarios");
  return comAutenticacao(async (db) => {
    const { rows } = await db.query<Membro>(
      `select u."id" as "usuarioId", u."name" as nome, u."email" as email, m.papel, u."situacao" as situacao
         from public.membros m join autenticacao."user" u on u."id" = m.usuario_id
        where m.loja_id = $1 order by m.papel, u."name"`,
      [acesso.loja.id],
    );
    return rows;
  });
}

/** Trava a loja para que duas remoções ao mesmo tempo não a deixem sem dono. */
async function papelAtual(db: Consulta, lojaId: string, usuarioId: string): Promise<{ papel: Papel; ultimoDono: boolean }> {
  await db.query("select 1 from public.lojas where id = $1 for update", [lojaId]);
  // Dono inativo não entra na loja: só conta como "outro dono" quem está ativo.
  const { rows } = await db.query<{ papel: Papel; outroDono: boolean }>(
    `select papel,
            exists (select 1 from public.membros o join autenticacao."user" u on u."id" = o.usuario_id
                     where o.loja_id = $1 and o.usuario_id <> $2 and o.papel = 'dono' and u."situacao" = 'ativo') as "outroDono"
       from public.membros where loja_id = $1 and usuario_id = $2`,
    [lojaId, usuarioId],
  );
  if (!rows[0]) throw new ErroDeUso("Essa pessoa não tem acesso a esta loja.");
  return { papel: rows[0].papel, ultimoDono: rows[0].papel === "dono" && !rows[0].outroDono };
}

const SEM_DONO = "A loja precisa ter pelo menos um dono. Defina outro antes.";

export async function alterarPapel(acesso: Acesso, usuarioId: string, papel: Papel): Promise<void> {
  exigir(acesso.papel, "loja.usuarios");
  if (papel !== "dono" && papel !== "operador") throw new ErroDeUso("Perfil inválido.");
  await comAutenticacao(async (db) => {
    const atual = await papelAtual(db, acesso.loja.id, usuarioId);
    if (atual.ultimoDono && papel !== "dono") throw new ErroDeUso(SEM_DONO);
    await db.query("update public.membros set papel = $3 where loja_id = $1 and usuario_id = $2", [acesso.loja.id, usuarioId, papel]);
    await registrar(db, { lojaId: acesso.loja.id, usuarioId: acesso.usuarioId, acao: `membro.${papel}`, alvo: usuarioId });
  });
}

export async function removerMembro(acesso: Acesso, usuarioId: string): Promise<void> {
  exigir(acesso.papel, "loja.usuarios");
  await comAutenticacao(async (db) => {
    const atual = await papelAtual(db, acesso.loja.id, usuarioId);
    if (atual.ultimoDono) throw new ErroDeUso(SEM_DONO);
    await db.query("delete from public.membros where loja_id = $1 and usuario_id = $2", [acesso.loja.id, usuarioId]);
    await registrar(db, { lojaId: acesso.loja.id, usuarioId: acesso.usuarioId, acao: "membro.removido", alvo: usuarioId });
  });
}
