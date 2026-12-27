import { comAutenticacao } from "./conexao";
import type { PapelEfetivo } from "./permissoes";

export type Loja = { id: string; slug: string; nome: string; situacao: "ativa" | "suspensa" };
export type Acesso = { usuarioId: string; papel: PapelEfetivo; loja: Loja };

/** Vínculo do usuário com a loja, lido do banco a cada chamada. Nulo se não houver. */
export async function acessoALoja(usuarioId: string, slug: string): Promise<Acesso | null> {
  return comAutenticacao(async (db) => {
    const { rows } = await db.query<Loja & { papel: PapelEfetivo }>(
      `select l.id, l.slug, l.nome, l.situacao,
              case when u."acessoGeral" then 'geral' else m.papel end as papel
         from public.lojas l
         join autenticacao."user" u on u."id" = $1 and u."situacao" = 'ativo'
         left join public.membros m on m.loja_id = l.id and m.usuario_id = u."id"
        where l.slug = $2 and (u."acessoGeral" or m.papel is not null)`,
      [usuarioId, slug],
    );
    if (!rows[0]) return null;
    const { papel, ...loja } = rows[0];
    return { usuarioId, papel, loja };
  });
}

export async function listarLojas(usuarioId: string): Promise<Loja[]> {
  return comAutenticacao(async (db) => {
    const { rows } = await db.query<Loja>(
      `select l.id, l.slug, l.nome, l.situacao
         from public.lojas l
         join autenticacao."user" u on u."id" = $1 and u."situacao" = 'ativo'
        where u."acessoGeral"
           or exists (select 1 from public.membros m where m.loja_id = l.id and m.usuario_id = u."id")
        order by l.nome`,
      [usuarioId],
    );
    return rows;
  });
}
