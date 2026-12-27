import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comAutenticacao, comLoja, fecharConexoes } from "../src/conexao";
import { cenario, comoMigracao } from "./apoio";

/** Fora da exigência de loja_id obrigatório: a própria loja, e a auditoria, que guarda também ações sem loja. */
const SEM_LOJA_OBRIGATORIA = ["public.lojas", "public.auditoria"];

/** Parte de tudo a que o app tem acesso, e não só do que já se declara de loja. */
async function problemasDeSeparacao(db: Client): Promise<string[]> {
  const relacoes = await db.query<{ nome: string; tipo: string; rls: boolean; invocador: boolean; lojaObrigatoria: boolean }>(
    `select n.nspname || '.' || c.relname as nome, c.relkind as tipo,
            c.relrowsecurity and c.relforcerowsecurity as rls,
            coalesce(c.reloptions && array['security_invoker=true', 'security_invoker=on', 'security_invoker=1'], false) as invocador,
            exists (select 1 from pg_attribute a
                     where a.attrelid = c.oid and a.attname = 'loja_id' and a.attnotnull and not a.attisdropped) as "lojaObrigatoria"
       from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname <> 'information_schema' and n.nspname !~ '^pg_' and c.relkind in ('r', 'p', 'v', 'm', 'f')
        and (has_table_privilege('plataforma_app', c.oid, 'select, insert, update, delete, truncate, references, trigger')
          or has_any_column_privilege('plataforma_app', c.oid, 'select, insert, update, references'))
      order by 1`,
  );
  const { rows: regras } = await db.query<{ nome: string; regra: string }>(
    `select schemaname || '.' || tablename as nome,
            concat_ws(' | ', policyname, permissive, cmd, roles::text, qual, with_check) as regra
       from pg_policies where roles && array['plataforma_app', 'public']::name[]`,
  );
  const problemas: string[] = [];
  for (const r of relacoes.rows) {
    const problema = (texto: string) => problemas.push(`${r.nome}: ${texto}`);
    if (r.tipo === "v") {
      if (!r.invocador) problema("visão sem security_invoker");
      continue;
    }
    if (!r.lojaObrigatoria && !SEM_LOJA_OBRIGATORIA.includes(r.nome)) problema("sem loja_id obrigatório");
    if (!r.rls) problema("sem RLS ligada e forçada");
    const condicao = `(${r.nome === "public.lojas" ? "id" : "loja_id"} = loja_atual())`;
    const esperada = `por_loja | PERMISSIVE | ALL | {plataforma_app} | ${condicao} | ${condicao}`;
    const doApp = regras.filter((x) => x.nome === r.nome).map((x) => x.regra);
    if (doApp.length !== 1 || doApp[0] !== esperada) problema("regra diferente da esperada");
  }
  // Sem loja_id na chave, uma linha de uma loja poderia apontar para a de outra: a chave ignora a RLS.
  const { rows: chaves } = await db.query<{ problema: string }>(
    `select n.nspname || '.' || c.relname || ': chave estrangeira ' || k.conname || ' sem loja_id' as problema
       from pg_constraint k
       join pg_class c on c.oid = k.conrelid
       join pg_namespace n on n.oid = c.relnamespace
       join pg_attribute origem on origem.attrelid = k.conrelid and origem.attname = 'loja_id'
       join pg_attribute destino on destino.attrelid = k.confrelid and destino.attname = 'loja_id'
      where k.contype = 'f' and not exists (
        select 1 from generate_subscripts(k.conkey, 1) i where k.conkey[i] = origem.attnum and k.confkey[i] = destino.attnum)`,
  );
  problemas.push(...chaves.map((k) => k.problema));
  return problemas.sort((x, y) => x.split(":")[0].localeCompare(y.split(":")[0]));
}

let a: Awaited<ReturnType<typeof cenario>>;
let b: Awaited<ReturnType<typeof cenario>>;

beforeAll(async () => {
  a = await cenario();
  b = await cenario();
  // Tabela igual às que as próximas etapas vão criar.
  await comoMigracao(async (db) => {
    await db.query(`create table public.teste_itens (
      id int generated always as identity primary key,
      loja_id uuid not null references public.lojas (id), nome text not null)`);
    await db.query("select public.proteger_tabela_de_loja('public.teste_itens')");
    await db.query("grant select, insert, update, delete on public.teste_itens to plataforma_app");
  });
  for (const c of [a, b]) {
    await comLoja(c.loja.id, (db) => db.query("insert into public.teste_itens (loja_id, nome) values ($1, 'original')", [c.loja.id]));
  }
});
afterAll(async () => {
  await fecharConexoes();
  await comoMigracao((db) => db.query("drop table public.teste_itens"));
});

describe("separação entre lojas", () => {
  it("lê só as linhas da própria loja, mesmo sem filtro na consulta", async () => {
    const { rows } = await comLoja(a.loja.id, (db) => db.query("select loja_id from public.teste_itens"));
    expect(rows).toEqual([{ loja_id: a.loja.id }]);
    const lojas = await comLoja(a.loja.id, (db) => db.query("select id from public.lojas"));
    expect(lojas.rows).toEqual([{ id: a.loja.id }]);
  });

  it("não insere na outra loja", async () => {
    await expect(
      comLoja(a.loja.id, (db) => db.query("insert into public.teste_itens (loja_id, nome) values ($1, 'x')", [b.loja.id])),
    ).rejects.toThrow(/row-level security/);
  });

  it("não altera, não apaga e não transfere linha para a outra loja", async () => {
    const alterar = await comLoja(a.loja.id, (db) => db.query("update public.teste_itens set nome = 'x' where loja_id = $1", [b.loja.id]));
    const apagar = await comLoja(a.loja.id, (db) => db.query("delete from public.teste_itens where loja_id = $1", [b.loja.id]));
    expect([alterar.rowCount, apagar.rowCount]).toEqual([0, 0]);
    await expect(
      comLoja(a.loja.id, (db) => db.query("update public.teste_itens set loja_id = $1", [b.loja.id])),
    ).rejects.toThrow(/row-level security/);
    const { rows } = await comLoja(b.loja.id, (db) => db.query("select nome from public.teste_itens"));
    expect(rows).toEqual([{ nome: "original" }]);
  });

  it("sem loja definida não retorna nada, e a loja não sobra na conexão", async () => {
    const { Client } = await import("pg");
    const db = new Client({ connectionString: process.env.PLATAFORMA_APP_URL });
    await db.connect();
    const contar = async () => (await db.query("select count(*)::int as n from public.teste_itens")).rows[0].n;
    expect(await contar()).toBe(0);
    await db.query("begin");
    await db.query("select set_config('app.loja_id', $1, true)", [a.loja.id]);
    expect(await contar()).toBe(1);
    await db.query("commit");
    expect(await contar()).toBe(0);
    await db.end();
  });

  it("recusa identificador de loja inválido", async () => {
    await expect(comLoja("' or true --", async () => 1)).rejects.toThrow("Loja inválida.");
  });

  it("o usuário da loja não lê login, vínculos nem convites", async () => {
    for (const tabela of ['autenticacao."user"', 'autenticacao."session"', "public.membros", "public.convites"]) {
      await expect(comLoja(a.loja.id, (db) => db.query(`select 1 from ${tabela}`))).rejects.toThrow(/permission denied/);
    }
  });

  it("o usuário do login não lê tabelas de operação", async () => {
    await expect(comAutenticacao((db) => db.query("select 1 from public.teste_itens"))).rejects.toThrow(/permission denied/);
  });

  it("nenhum usuário do app ignora a RLS", async () => {
    const { rows } = await comoMigracao((db) =>
      db.query("select rolname from pg_roles where rolname like 'plataforma_%' and (rolsuper or rolbypassrls)"),
    );
    expect(rows).toEqual([]);
  });

  it("tudo a que o app tem acesso é separado por loja", async () => {
    expect(await comoMigracao(problemasDeSeparacao)).toEqual([]);
  });

  it("a conferência pega o que escaparia da separação", async () => {
    const achados = await comoMigracao(async (db) => {
      // Tudo dentro de uma transação desfeita: o catálogo enxerga, o banco não fica com nada.
      await db.query("begin");
      await db.query(`
        create table public.ruim_filha (id int, item_id int references public.teste_itens (id));
        grant select on public.ruim_filha to plataforma_app;

        create table public.ruim_nulo (loja_id uuid);
        select public.proteger_tabela_de_loja('public.ruim_nulo');
        grant insert on public.ruim_nulo to plataforma_app;

        create table public.ruim_sem_forcar (loja_id uuid not null);
        select public.proteger_tabela_de_loja('public.ruim_sem_forcar');
        alter table public.ruim_sem_forcar no force row level security;
        grant select on public.ruim_sem_forcar to plataforma_app;

        create table public.ruim_regra_a_mais (loja_id uuid not null);
        select public.proteger_tabela_de_loja('public.ruim_regra_a_mais');
        create policy tudo on public.ruim_regra_a_mais for select using (true);
        grant select on public.ruim_regra_a_mais to plataforma_app;

        create table public.ruim_expressao (loja_id uuid not null);
        alter table public.ruim_expressao enable row level security;
        alter table public.ruim_expressao force row level security;
        create policy por_loja on public.ruim_expressao for all to plataforma_app using (true) with check (true);
        grant update (loja_id) on public.ruim_expressao to plataforma_app;

        create view public.ruim_visao as select * from public.teste_itens;
        grant select on public.ruim_visao to plataforma_app;
        create view public.boa_visao with (security_invoker = true) as select * from public.teste_itens;
        grant select on public.boa_visao to plataforma_app;

        create table public.ruim_chave (loja_id uuid not null, item_id int references public.teste_itens (id));
        select public.proteger_tabela_de_loja('public.ruim_chave');
        grant select on public.ruim_chave to plataforma_app;

        create unique index on public.teste_itens (loja_id, id);
        create table public.boa_chave (loja_id uuid not null, item_id int,
          foreign key (loja_id, item_id) references public.teste_itens (loja_id, id));
        select public.proteger_tabela_de_loja('public.boa_chave');
        grant select on public.boa_chave to plataforma_app;
      `);
      const problemas = await problemasDeSeparacao(db);
      await db.query("rollback");
      return problemas;
    });
    expect(achados).toEqual([
      "public.ruim_chave: chave estrangeira ruim_chave_item_id_fkey sem loja_id",
      "public.ruim_expressao: regra diferente da esperada",
      "public.ruim_filha: sem loja_id obrigatório",
      "public.ruim_filha: sem RLS ligada e forçada",
      "public.ruim_filha: regra diferente da esperada",
      "public.ruim_nulo: sem loja_id obrigatório",
      "public.ruim_regra_a_mais: regra diferente da esperada",
      "public.ruim_sem_forcar: sem RLS ligada e forçada",
      "public.ruim_visao: visão sem security_invoker",
    ]);
  });
});
