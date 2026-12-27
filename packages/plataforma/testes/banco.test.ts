import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client, Pool, type PoolClient } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { bancoResponde, comLoja, type Consulta, fecharConexoes } from "../src/conexao";
import { migrar } from "../src/migrar";

const LOJA = "00000000-0000-4000-8000-000000000001";
const OUTRA_LOJA = "00000000-0000-4000-8000-000000000002";

const pidDe = async (c: Consulta) => (await c.query<{ pid: number }>("select pg_backend_pid() as pid")).rows[0].pid;

/** Só o administrador do Postgres pode encerrar a conexão de outro usuário. */
async function encerrarBackend(pid: number): Promise<void> {
  const url = new URL(process.env.PLATAFORMA_MIGRACAO_URL!);
  url.username = url.password = "postgres";
  const admin = new Client({ connectionString: url.href });
  await admin.connect();
  await admin.query("select pg_terminate_backend($1)", [pid]);
  await admin.end();
}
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

  it("queda da conexão não esconde o erro da migration", async () => {
    const pasta = await mkdtemp(join(tmpdir(), "migracao-"));
    await writeFile(join(pasta, "9998_cai.sql"), "select pg_terminate_backend(pg_backend_pid());");
    const cliente = new Client({ connectionString: process.env.PLATAFORMA_MIGRACAO_URL });
    cliente.on("error", () => {});
    await cliente.connect();
    await expect(migrar(cliente, pasta)).rejects.toThrow("9998_cai.sql falhou");
    await cliente.end();
    await rm(pasta, { recursive: true });
  });
});

describe("conexão", () => {
  it("responde e devolve o resultado da função", async () => {
    expect(await bancoResponde()).toBe(true);
    const { rows } = await comLoja(LOJA, (c) => c.query("select public.loja_atual() as loja, current_user as usuario"));
    expect(rows).toEqual([{ loja: LOJA, usuario: "plataforma_app" }]);
  });

  it("não responde num banco sem as migrations", async () => {
    const urls = [process.env.PLATAFORMA_APP_URL!, process.env.PLATAFORMA_AUTH_URL!];
    const admin = new URL(process.env.PLATAFORMA_MIGRACAO_URL!);
    admin.username = admin.password = "postgres";
    const cliente = new Client({ connectionString: admin.href });
    await cliente.connect();
    await cliente.query("create database vazio");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await fecharConexoes();
      [process.env.PLATAFORMA_APP_URL, process.env.PLATAFORMA_AUTH_URL] = urls.map((u) => u.replace(/\/plataforma$/, "/vazio"));
      expect(await bancoResponde()).toBe(false);
    } finally {
      [process.env.PLATAFORMA_APP_URL, process.env.PLATAFORMA_AUTH_URL] = urls;
      await fecharConexoes();
      await cliente.query("drop database vazio");
      await cliente.end();
      log.mockRestore();
    }
  });

  it("recusa loja inválida antes de abrir a transação", async () => {
    await expect(comLoja("' or true --", async () => 1)).rejects.toThrow("Loja inválida.");
  });

  it("db guardado não lê a loja de quem pegou a mesma conexão depois", async () => {
    let guardado!: Consulta;
    const pid = await comLoja(LOJA, async (c) => {
      guardado = c;
      return pidDe(c);
    });
    await comLoja(OUTRA_LOJA, async (c) => {
      expect(await pidDe(c)).toBe(pid);
      await expect(guardado.query("select public.loja_atual() as loja")).rejects.toThrow("fora da transação");
    });
  });

  it("db guardado também é desativado quando fn falha", async () => {
    let guardado!: Consulta;
    const falha = comLoja(LOJA, async (c) => {
      guardado = c;
      throw new Error("falhou de propósito");
    });
    await expect(falha).rejects.toThrow("falhou de propósito");
    await expect(guardado.query("select 1")).rejects.toThrow("fora da transação");
  });

  it("erro de consulta engolido por fn não vira sucesso", async () => {
    const resultado = comLoja(LOJA, async (c) => {
      await c.query("select 1/0").catch(() => {});
      return "ok";
    });
    await expect(resultado).rejects.toThrow("Transação desfeita");
  });

  it("queda da conexão no meio de fn não derruba o processo", async () => {
    let pid = 0;
    const resultado = comLoja(LOJA, async (c) => {
      pid = await pidDe(c);
      await encerrarBackend(pid);
      await new Promise((r) => setTimeout(r, 200));
      return "ok";
    });
    await expect(resultado).rejects.toThrow();
    expect(await comLoja(LOJA, pidDe)).not.toBe(pid);
  });

  it("app.loja_id não sobrevive à transação na conexão reaproveitada", async () => {
    const conectar = vi.spyOn(Pool.prototype, "connect");
    try {
      await comLoja(LOJA, async () => {});
      await comLoja(LOJA, async () => {
        throw new Error("desfazer");
      }).catch(() => {});
      const clientes = await Promise.all(conectar.mock.results.map((r) => r.value as unknown as Promise<PoolClient>));
      expect(clientes).toHaveLength(2);
      expect(clientes[1]).toBe(clientes[0]);
      const { rows } = await clientes[0].query("select public.loja_atual() as loja");
      expect(rows).toEqual([{ loja: null }]);
    } finally {
      conectar.mockRestore();
    }
  });
});
