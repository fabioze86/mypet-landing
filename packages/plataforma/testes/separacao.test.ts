import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comAutenticacao, comLoja, fecharConexoes } from "../src/conexao";
import { cenario, comoMigracao } from "./apoio";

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

  it("toda tabela com loja_id tem RLS forçada e a regra por_loja", async () => {
    const { rows } = await comoMigracao((db) =>
      db.query(`select c.relname from pg_class c
          join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
          join pg_attribute a on a.attrelid = c.oid and a.attname = 'loja_id' and not a.attisdropped
         where c.relkind in ('r', 'p')
           and not (c.relrowsecurity and c.relforcerowsecurity
             and exists (select 1 from pg_policy p where p.polrelid = c.oid and p.polname = 'por_loja'))`),
    );
    expect(rows).toEqual([]);
  });
});
