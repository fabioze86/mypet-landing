import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import type { Client } from "pg";

const PASTA = fileURLToPath(new URL("../migrations", import.meta.url));
const TRAVA = 727_201;

/** Aplica, em ordem, as migrations que faltam. Devolve os nomes aplicados. */
export async function migrar(cliente: Client, pasta: string = PASTA): Promise<string[]> {
  await cliente.query("select pg_advisory_lock($1)", [TRAVA]);
  try {
    await cliente.query(
      "create table if not exists public.migracoes (nome text primary key, aplicada_em timestamptz not null default now())",
    );
    const { rows } = await cliente.query<{ nome: string }>("select nome from public.migracoes");
    const feitas = new Set(rows.map((r) => r.nome));
    const pendentes = (await readdir(pasta)).filter((n) => n.endsWith(".sql") && !feitas.has(n)).sort();
    for (const nome of pendentes) {
      const sql = await readFile(join(pasta, nome), "utf8");
      await cliente.query("begin");
      try {
        await cliente.query(sql);
        await cliente.query("insert into public.migracoes (nome) values ($1)", [nome]);
        await cliente.query("commit");
      } catch (erro) {
        await cliente.query("rollback");
        throw new Error(`Migration ${nome} falhou: ${(erro as Error).message}`, { cause: erro });
      }
    }
    return pendentes;
  } finally {
    await cliente.query("select pg_advisory_unlock($1)", [TRAVA]);
  }
}
