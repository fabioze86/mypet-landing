import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bancoResponde, comLoja, fecharConexoes } from "../src/conexao";
import { migrar } from "../src/migrar";

const LOJA = "00000000-0000-4000-8000-000000000001";
let db: Client;
beforeAll(async () => {
  db = new Client({ connectionString: process.env.PLATAFORMA_MIGRACAO_URL });
  await db.connect();
});
afterAll(async () => {
  await db.end();
  await fecharConexoes();
});

describe("migrations", () => {
  it("rodar de novo não faz nada", async () => {
    expect(await migrar(db)).toEqual([]);
  });

  it("migration com erro não deixa nada pela metade", async () => {
    const pasta = await mkdtemp(join(tmpdir(), "migracao-"));
    await writeFile(join(pasta, "9999_quebrada.sql"), "create table public.pela_metade (id int); select 1/0;");
    await expect(migrar(db, pasta)).rejects.toThrow("9999_quebrada.sql falhou");
    await rm(pasta, { recursive: true });
    const { rows } = await db.query("select to_regclass('public.pela_metade') as t, (select count(*)::int from public.migracoes where nome like '9999%') as n");
    expect(rows).toEqual([{ t: null, n: 0 }]);
  });
});

describe("conexão", () => {
  it("responde e devolve o resultado da função", async () => {
    expect(await bancoResponde()).toBe(true);
    const { rows } = await comLoja(LOJA, (c) => c.query("select public.loja_atual() as loja, current_user as usuario"));
    expect(rows).toEqual([{ loja: LOJA, usuario: "plataforma_app" }]);
  });

  it("recusa loja inválida antes de abrir a transação", async () => {
    await expect(comLoja("' or true --", async () => 1)).rejects.toThrow("Loja inválida.");
  });
});
