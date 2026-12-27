import type { Client } from "pg";

export type SenhasDosPapeis = { migracao: string; app: string; auth: string };

/** Cria (ou atualiza a senha de) os três usuários de banco. Roda como administrador do Postgres. */
export async function prepararBanco(admin: Client, senhas: SenhasDosPapeis): Promise<void> {
  const papeis = [
    ["plataforma_migracao", senhas.migracao],
    ["plataforma_app", senhas.app],
    ["plataforma_auth", senhas.auth],
  ] as const;
  for (const [papel, senha] of papeis) {
    const { rowCount } = await admin.query("select 1 from pg_roles where rolname = $1", [papel]);
    await admin.query(
      `${rowCount ? "alter" : "create"} role ${papel} login nosuperuser nocreatedb nocreaterole nobypassrls password ${admin.escapeLiteral(senha)}`,
    );
  }
  const { rows } = await admin.query<{ banco: string }>("select current_database() as banco");
  const banco = admin.escapeIdentifier(rows[0].banco);
  await admin.query(`revoke all on database ${banco} from public`);
  await admin.query(`grant connect, create on database ${banco} to plataforma_migracao`);
  await admin.query(`grant connect on database ${banco} to plataforma_app, plataforma_auth`);
  await admin.query("alter schema public owner to plataforma_migracao");
  await admin.query("revoke all on schema public from public");
}
