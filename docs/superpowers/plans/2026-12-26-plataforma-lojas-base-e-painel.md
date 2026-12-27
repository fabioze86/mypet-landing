# Plataforma de lojas: base e painel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar o banco com lojas separadas e o painel com login, convites, permissões e configurações da loja, funcionando no computador e verificado no GitHub Actions.

**Architecture:** `packages/plataforma` é o único lugar que abre conexão com o banco novo: `comLoja` usa um usuário limitado pela RLS e `comAutenticacao` usa outro, para login e vínculos. `apps/painel` (Next.js) contém só telas e chama as funções do pacote, que conferem a permissão antes de gravar.

**Tech Stack:** Postgres 17, `pg`, Better Auth 1.7.32, Next.js 16.3.8, React 19.2.4, Tailwind 4, Vitest 4, `embedded-postgres` (testes sem Docker).

**Spec:** `docs/superpowers/specs/2026-12-26-plataforma-lojas-fundacao-design.md` (etapa 2)

## Escopo

Este plano cobre a **etapa 2** da spec. A **etapa 1** (VPS, túnel, publicação e backup) terá um plano próprio, porque depende dos dados da VPS. A ordem foi invertida de propósito: a base não depende da VPS, e a VPS precisa de algo para publicar.

O código abaixo foi montado e executado num protótipo fora do repositório, em 2026-12-26, com Windows, Node 24 e Postgres 17: 40 testes do pacote, build do painel, lint e o teste de fumaça passaram. No protótipo as pastas eram vizinhas e o instalador era o npm. O que **não** foi exercitado: instalação com pnpm, caminhos dentro do monorepo, GitHub Actions, envio de e-mail e uso das telas em um navegador.

**Ponto de atenção:** em uma das execuções da suíte, um processo do Vitest caiu sem mensagem (`Worker exited unexpectedly`, 37 de 40 testes). As oito execuções seguintes passaram por completo. O computador tinha cerca de 1,3 GB de memória livre, mas a causa não foi confirmada. Se acontecer de novo, anote o arquivo e o último teste concluído e investigue; não aceite "passou na segunda vez" como solução. No GitHub Actions, uma queda bloqueia a entrega.

## Global Constraints

- Leia `node_modules/next/dist/docs/` antes de mudar código Next: esta versão difere do conhecimento comum (`AGENTS.md`).
- `apps/admin`, `apps/buzzpet`, `packages/core` e o Supabase não são alterados.
- Trabalho direto na `main`, sem worktree. Sem push sem autorização do Fábio.
- Há arquivos soltos de outras sessões no repositório: use sempre `git add` com caminhos, nunca `git add .`.
- Toda tabela com `loja_id` usa `proteger_tabela_de_loja`. O usuário do app nunca ignora a RLS.
- Só `packages/plataforma` abre conexão com o banco novo.
- Slug da primeira loja: `buzzpet`. Nome exibido: "Distribuidora Pet Shop".
- Senha com 12 caracteres ou mais. Convite de uso único, válido por 7 dias. Redefinição válida por 1 hora.
- Verificação em duas etapas obrigatória para acesso geral.
- Loja sem vínculo responde 404.
- Textos em português. Nenhuma senha, código ou sessão em log ou no Git.

## Estrutura

| Arquivo | Responsabilidade |
|---|---|
| `packages/plataforma/migrations/0001_fundacao.sql` | Tabelas, RLS e permissões de banco |
| `packages/plataforma/src/preparar.ts`, `migrar.ts` | Criar usuários do banco e aplicar migrations |
| `packages/plataforma/src/conexao.ts` | `comLoja`, `comAutenticacao`, saúde |
| `packages/plataforma/src/permissoes.ts` | Tabela de permissões e `ErroDeUso` |
| `packages/plataforma/src/acesso.ts` | Vínculo do usuário com a loja |
| `packages/plataforma/src/convites.ts`, `lojas.ts`, `membros.ts`, `usuarios.ts` | Regras de cada assunto |
| `packages/plataforma/src/login.ts` | Configuração do Better Auth |
| `apps/painel/lib/` | Sessão, tratamento de erro e e-mail |
| `apps/painel/app/` | Telas |

---

### Task 1: Banco, migrations e conexão

**Files:**
- Create: `packages/plataforma/package.json`
- Create: `packages/plataforma/tsconfig.json`
- Create: `packages/plataforma/vitest.config.ts`
- Create: `packages/plataforma/migrations/0001_fundacao.sql`
- Create: `packages/plataforma/src/preparar.ts`
- Create: `packages/plataforma/src/migrar.ts`
- Create: `packages/plataforma/src/conexao.ts`
- Create: `packages/plataforma/testes/postgres.ts`
- Modify: `pnpm-workspace.yaml`
- Test: `packages/plataforma/testes/banco.test.ts`

**Interfaces:**
- Consumes: nada.
- Produces: `prepararBanco(admin: Client, senhas: { migracao, app, auth }): Promise<void>`; `migrar(cliente: Client, pasta?: string): Promise<string[]>`; `comLoja<T>(lojaId: string, fn: (db: Consulta) => Promise<T>): Promise<T>`; `comAutenticacao<T>(fn): Promise<T>`; `poolAuth(): Pool`; `bancoResponde(): Promise<boolean>`; `fecharConexoes(): Promise<void>`. Variáveis: `PLATAFORMA_MIGRACAO_URL`, `PLATAFORMA_APP_URL`, `PLATAFORMA_AUTH_URL`.

- [ ] **Step 1: Criar o pacote e instalar**

`packages/plataforma/package.json`:

````json
{
  "name": "@mypet/plataforma",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "exports": {
    "./acesso": "./src/acesso.ts",
    "./conexao": "./src/conexao.ts",
    "./convites": "./src/convites.ts",
    "./login": "./src/login.ts",
    "./lojas": "./src/lojas.ts",
    "./membros": "./src/membros.ts",
    "./permissoes": "./src/permissoes.ts",
    "./usuarios": "./src/usuarios.ts"
  },
  "scripts": {
    "test": "vitest run",
    "typecheck": "tsc --noEmit",
    "preparar": "tsx src/cli/preparar.ts",
    "migrar": "tsx src/cli/migrar.ts",
    "criar-acesso-geral": "tsx src/cli/criar-acesso-geral.ts"
  },
  "dependencies": {
    "better-auth": "1.7.32",
    "pg": "^8.23.1",
    "tsx": "^4.23.9",
    "zod": "^4.4.3"
  },
  "devDependencies": {
    "@better-auth/utils": "0.5.3",
    "@types/node": "^20",
    "@types/pg": "^8.23.1",
    "embedded-postgres": "17.12.0-beta.19",
    "typescript": "^5",
    "vitest": "^4.1.10"
  }
}
````

`packages/plataforma/tsconfig.json`:

````json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["esnext", "dom"],
    "types": ["node"],
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true
  },
  "include": ["src/**/*.ts", "testes/**/*.ts"],
  "exclude": ["node_modules"]
}
````

`packages/plataforma/vitest.config.ts`:

````ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["testes/**/*.test.ts"],
    globalSetup: ["testes/postgres.ts"],
    // Um Postgres só para toda a suíte: os arquivos rodam em sequência.
    fileParallelism: false,
    hookTimeout: 60_000,
  },
});
````

Em `pnpm-workspace.yaml`, acrescente em `allowBuilds` (o instalador do Postgres de teste precisa rodar o próprio script):

```yaml
  "@embedded-postgres/linux-x64": true
  "@embedded-postgres/windows-x64": true
```

Run: `pnpm install`
Expected: termina sem erro e sem aviso de script ignorado para `@embedded-postgres`.

- [ ] **Step 2: Escrever o teste e o Postgres de teste**

`packages/plataforma/testes/postgres.ts`:

````ts
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import { Client } from "pg";
import { migrar } from "../src/migrar";
import { prepararBanco } from "../src/preparar";

const PORTA = 55433;
const url = (usuario: string, senha: string, banco: string) => `postgres://${usuario}:${senha}@127.0.0.1:${PORTA}/${banco}`;

/** Sobe um Postgres 17 de verdade para a suíte: a RLS não pode ser provada com simulação. */
export default async function iniciar() {
  const pasta = await mkdtemp(join(tmpdir(), "plataforma-pg-"));
  const servidor = new EmbeddedPostgres({
    databaseDir: join(pasta, "dados"),
    user: "postgres",
    password: "postgres",
    port: PORTA,
    persistent: false,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    onLog: () => {},
    onError: () => {},
  });
  await servidor.initialise();
  await servidor.start();
  await servidor.createDatabase("plataforma");

  const admin = new Client({ connectionString: url("postgres", "postgres", "plataforma") });
  await admin.connect();
  await prepararBanco(admin, { migracao: "m", app: "a", auth: "u" });
  await admin.end();

  process.env.PLATAFORMA_MIGRACAO_URL = url("plataforma_migracao", "m", "plataforma");
  process.env.PLATAFORMA_APP_URL = url("plataforma_app", "a", "plataforma");
  process.env.PLATAFORMA_AUTH_URL = url("plataforma_auth", "u", "plataforma");

  const dono = new Client({ connectionString: process.env.PLATAFORMA_MIGRACAO_URL });
  await dono.connect();
  await migrar(dono);
  await dono.end();

  return async () => {
    await servidor.stop();
    // No Windows os arquivos podem demorar a ser liberados; sobra na pasta temporária não é falha.
    await rm(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {});
  };
}
````

`packages/plataforma/testes/banco.test.ts`:

````ts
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
````

- [ ] **Step 3: Ver o teste falhar**

Run: `pnpm --filter @mypet/plataforma test`
Expected: FAIL, `../src/migrar` não encontrado.

- [ ] **Step 4: Escrever a migration e a conexão**

`packages/plataforma/migrations/0001_fundacao.sql`:

````sql
-- Fundação da plataforma: lojas, vínculos, convites, auditoria e login.
-- Roda como plataforma_migracao. Os papéis são criados antes por src/preparar.ts.

create schema autenticacao;

-- Tabelas do Better Auth 1.7.32 (SQL gerado pela própria biblioteca).
create table autenticacao."user" (
  "id" uuid default gen_random_uuid() not null primary key,
  "name" text not null,
  "email" text not null unique,
  "emailVerified" boolean not null,
  "image" text,
  "createdAt" timestamptz default current_timestamp not null,
  "updatedAt" timestamptz default current_timestamp not null,
  "twoFactorEnabled" boolean,
  "acessoGeral" boolean not null default false,
  "situacao" text not null default 'ativo' check ("situacao" in ('ativo', 'inativo')),
  check ("email" = lower("email"))
);
create table autenticacao."session" (
  "id" uuid default gen_random_uuid() not null primary key,
  "expiresAt" timestamptz not null,
  "token" text not null unique,
  "createdAt" timestamptz default current_timestamp not null,
  "updatedAt" timestamptz not null,
  "ipAddress" text,
  "userAgent" text,
  "userId" uuid not null references autenticacao."user" ("id") on delete cascade
);
create table autenticacao."account" (
  "id" uuid default gen_random_uuid() not null primary key,
  "accountId" text not null,
  "providerId" text not null,
  "userId" uuid not null references autenticacao."user" ("id") on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  "scope" text,
  "password" text,
  "createdAt" timestamptz default current_timestamp not null,
  "updatedAt" timestamptz not null
);
create table autenticacao."verification" (
  "id" uuid default gen_random_uuid() not null primary key,
  "identifier" text not null,
  "value" text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz default current_timestamp not null,
  "updatedAt" timestamptz default current_timestamp not null
);
create table autenticacao."twoFactor" (
  "id" uuid default gen_random_uuid() not null primary key,
  "secret" text not null,
  "backupCodes" text not null,
  "userId" uuid not null references autenticacao."user" ("id") on delete cascade,
  "verified" boolean,
  "failedVerificationCount" integer,
  "lockedUntil" timestamptz
);
create table autenticacao."rateLimit" (
  "id" uuid default gen_random_uuid() not null primary key,
  "key" text not null unique,
  "count" integer not null,
  "lastRequest" bigint not null
);
create index "session_userId_idx" on autenticacao."session" ("userId");
create index "account_userId_idx" on autenticacao."account" ("userId");
create index "verification_identifier_idx" on autenticacao."verification" ("identifier");
create index "twoFactor_secret_idx" on autenticacao."twoFactor" ("secret");
create index "twoFactor_userId_idx" on autenticacao."twoFactor" ("userId");

-- Limite de tentativas por e-mail (o Better Auth só limita por IP).
create table autenticacao.tentativas_login (
  email text primary key,
  quantidade integer not null,
  inicio timestamptz not null default now()
);

create table public.lojas (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 2 and 40),
  nome text not null check (length(btrim(nome)) between 2 and 80),
  situacao text not null default 'ativa' check (situacao in ('ativa', 'suspensa')),
  criada_em timestamptz not null default now(),
  atualizada_em timestamptz not null default now()
);

create table public.loja_dominios (
  dominio text primary key check (dominio = lower(dominio)),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  principal boolean not null default false
);
create unique index loja_dominios_um_principal on public.loja_dominios (loja_id) where principal;

create table public.membros (
  loja_id uuid not null references public.lojas (id) on delete cascade,
  usuario_id uuid not null references autenticacao."user" ("id") on delete cascade,
  papel text not null check (papel in ('dono', 'operador')),
  criado_em timestamptz not null default now(),
  primary key (loja_id, usuario_id)
);
create index membros_usuario on public.membros (usuario_id);

create table public.convites (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  email text not null check (email = lower(email)),
  papel text not null check (papel in ('dono', 'operador')),
  codigo_hash text not null unique,
  expira_em timestamptz not null,
  usado_em timestamptz,
  criado_em timestamptz not null default now()
);
create index convites_loja on public.convites (loja_id);

create table public.auditoria (
  id bigint generated always as identity primary key,
  loja_id uuid references public.lojas (id) on delete set null,
  usuario_id uuid references autenticacao."user" ("id") on delete set null,
  acao text not null,
  alvo text,
  criada_em timestamptz not null default now()
);
create index auditoria_loja_data on public.auditoria (loja_id, criada_em desc);

-- Loja da transação atual; nula quando nenhuma foi definida.
create function public.loja_atual() returns uuid
language sql stable
as $$ select nullif(current_setting('app.loja_id', true), '')::uuid $$;

-- Usada em toda tabela de loja, inclusive nas próximas etapas.
create function public.proteger_tabela_de_loja(tabela regclass) returns void
language plpgsql
as $$
begin
  execute format('alter table %s enable row level security', tabela);
  execute format('alter table %s force row level security', tabela);
  execute format(
    'create policy por_loja on %s for all to plataforma_app using (loja_id = public.loja_atual()) with check (loja_id = public.loja_atual())',
    tabela);
end $$;
revoke all on function public.proteger_tabela_de_loja(regclass) from public;

select public.proteger_tabela_de_loja('public.loja_dominios');
select public.proteger_tabela_de_loja('public.membros');
select public.proteger_tabela_de_loja('public.convites');
select public.proteger_tabela_de_loja('public.auditoria');

alter table public.lojas enable row level security;
alter table public.lojas force row level security;
create policy por_loja on public.lojas for all to plataforma_app
  using (id = public.loja_atual()) with check (id = public.loja_atual());

-- O login precisa enxergar vínculos de todas as lojas para saber onde o usuário entra.
create policy autenticacao on public.lojas for all to plataforma_auth using (true) with check (true);
create policy autenticacao on public.loja_dominios for all to plataforma_auth using (true) with check (true);
create policy autenticacao on public.membros for all to plataforma_auth using (true) with check (true);
create policy autenticacao on public.convites for all to plataforma_auth using (true) with check (true);
create policy autenticacao on public.auditoria for all to plataforma_auth using (true) with check (true);

grant usage on schema public to plataforma_app, plataforma_auth;
grant usage on schema autenticacao to plataforma_auth;

grant select, insert, update, delete on all tables in schema autenticacao to plataforma_auth;
grant select, insert, update on public.lojas to plataforma_auth;
grant select, insert, update, delete on public.loja_dominios, public.membros, public.convites to plataforma_auth;
grant select, insert on public.auditoria to plataforma_auth;

grant select on public.lojas, public.loja_dominios to plataforma_app;
grant update (nome, atualizada_em) on public.lojas to plataforma_app;
grant select, insert on public.auditoria to plataforma_app;
````

`packages/plataforma/src/preparar.ts`:

````ts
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
````

`packages/plataforma/src/migrar.ts`:

````ts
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
````

`packages/plataforma/src/conexao.ts`:

````ts
import { Pool, type PoolClient } from "pg";

export type Consulta = Pick<PoolClient, "query">;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function criarPool(variavel: string, options?: string): Pool {
  const connectionString = process.env[variavel];
  if (!connectionString) throw new Error(`Variável ${variavel} ausente.`);
  const pool = new Pool({ connectionString, max: 10, connectionTimeoutMillis: 5_000, options });
  // Sem este ouvinte, a queda de uma conexão ociosa derruba o processo.
  pool.on("error", (erro) => console.error("[plataforma] conexão ociosa caiu:", erro.message));
  return pool;
}

let app: Pool | undefined;
let auth: Pool | undefined;

function poolApp(): Pool {
  return (app ??= criarPool("PLATAFORMA_APP_URL"));
}

/** Pool do login. Fora deste pacote, use comAutenticacao. */
export function poolAuth(): Pool {
  return (auth ??= criarPool("PLATAFORMA_AUTH_URL", "-c search_path=autenticacao,public"));
}

async function emTransacao<T>(pool: Pool, preparar: string | null, fn: (db: Consulta) => Promise<T>): Promise<T> {
  const cliente = await pool.connect();
  let quebrada: Error | undefined;
  try {
    await cliente.query("begin");
    if (preparar) await cliente.query("select set_config('app.loja_id', $1, true)", [preparar]);
    const resultado = await fn(cliente);
    await cliente.query("commit");
    return resultado;
  } catch (erro) {
    await cliente.query("rollback").catch((e: Error) => {
      quebrada = e;
    });
    throw erro;
  } finally {
    cliente.release(quebrada);
  }
}

/** Executa fn enxergando só os dados da loja. A loja vale apenas para esta transação. */
export async function comLoja<T>(lojaId: string, fn: (db: Consulta) => Promise<T>): Promise<T> {
  if (!UUID.test(lojaId)) throw new Error("Loja inválida.");
  return emTransacao(poolApp(), lojaId, fn);
}

/** Login, convites, vínculos e criação de loja. Não alcança tabelas de operação da loja. */
export async function comAutenticacao<T>(fn: (db: Consulta) => Promise<T>): Promise<T> {
  return emTransacao(poolAuth(), null, fn);
}

/** Usada pela verificação de saúde. */
export async function bancoResponde(): Promise<boolean> {
  try {
    await poolApp().query("select 1");
    await poolAuth().query("select 1");
    return true;
  } catch (erro) {
    console.error("[plataforma] banco não responde:", (erro as Error).message);
    return false;
  }
}

export async function fecharConexoes(): Promise<void> {
  await Promise.all([app?.end(), auth?.end()]);
  app = undefined;
  auth = undefined;
}
````

- [ ] **Step 5: Ver o teste passar**

Run: `pnpm --filter @mypet/plataforma test`
Expected: PASS, 4 testes.

- [ ] **Step 6: Commit**

```bash
git add packages/plataforma pnpm-workspace.yaml pnpm-lock.yaml
git commit -m "feat(plataforma): banco com lojas separadas, migrations e conexão

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 2: Lojas, convites, membros e permissões

**Files:**
- Create: `packages/plataforma/src/permissoes.ts`
- Create: `packages/plataforma/src/auditoria.ts`
- Create: `packages/plataforma/src/acesso.ts`
- Create: `packages/plataforma/src/convites.ts`
- Create: `packages/plataforma/src/lojas.ts`
- Create: `packages/plataforma/src/membros.ts`
- Create: `packages/plataforma/src/usuarios.ts`
- Test: `packages/plataforma/testes/apoio.ts`, `packages/plataforma/testes/separacao.test.ts`, `packages/plataforma/testes/dominio.test.ts`

**Interfaces:**
- Consumes: `comLoja`, `comAutenticacao`, `Consulta`, `fecharConexoes` (Task 1).
- Produces:
  - `permissoes`: `Papel`, `PapelEfetivo`, `Acao`, `ErroDeUso`, `pode(papel, acao)`, `exigir(papel, acao)`
  - `acesso`: `Loja`, `Acesso { usuarioId, papel, loja }`, `acessoALoja(usuarioId, slug): Promise<Acesso | null>`, `listarLojas(usuarioId): Promise<Loja[]>`
  - `convites`: `SENHA_MINIMA`, `criarConvite(acesso, { email, papel }): Promise<string>`, `lerConvite(codigo): Promise<ConviteAberto | null>`, `aceitarConviteComContaNova(codigo, { nome, senha }): Promise<string>`, `aceitarConviteLogado(codigo, usuarioId): Promise<string>`
  - `lojas`: `criarLoja(usuarioId, { nome, slug, dominio, emailDono }): Promise<{ loja, codigoConvite }>`, `renomearLoja(acesso, nome)`, `alterarSituacao(acesso, situacao)`, `dominiosDaLoja(lojaId)`, `definirDominios(acesso, lista)`
  - `membros`: `listarMembros(acesso): Promise<Membro[]>`, `alterarPapel(acesso, usuarioId, papel)`, `removerMembro(acesso, usuarioId)`
  - `usuarios`: `criarAcessoGeral({ nome, email, senha })`, `definirSituacaoDoUsuario(acesso, usuarioId, situacao)`, `criarRedefinicaoDeSenha(acesso, usuarioId): Promise<string>`

- [ ] **Step 1: Escrever os testes**

`packages/plataforma/testes/apoio.ts`:

````ts
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { acessoALoja, type Acesso } from "../src/acesso";
import { aceitarConviteComContaNova, criarConvite } from "../src/convites";
import { criarLoja } from "../src/lojas";
import type { Papel } from "../src/permissoes";
import { criarAcessoGeral } from "../src/usuarios";

export const SENHA = "senha-bem-comprida";
export const novoEmail = () => `${randomUUID()}@teste.com`;

export async function comoMigracao<T>(fn: (db: Client) => Promise<T>): Promise<T> {
  const db = new Client({ connectionString: process.env.PLATAFORMA_MIGRACAO_URL });
  await db.connect();
  try {
    return await fn(db);
  } finally {
    await db.end();
  }
}

export async function acesso(usuarioId: string, slug: string): Promise<Acesso> {
  const a = await acessoALoja(usuarioId, slug);
  if (!a) throw new Error("sem acesso");
  return a;
}

export async function entrarNaLoja(convidante: Acesso, papel: Papel) {
  const email = novoEmail();
  const codigo = await criarConvite(convidante, { email, papel });
  await aceitarConviteComContaNova(codigo, { nome: "Pessoa", senha: SENHA });
  const usuarioId = await idDe(email);
  return { email, usuarioId };
}

export async function idDe(email: string): Promise<string> {
  const { comAutenticacao } = await import("../src/conexao");
  return comAutenticacao(async (db) => {
    const { rows } = await db.query<{ id: string }>('select "id" as id from autenticacao."user" where "email" = $1', [email]);
    return rows[0].id;
  });
}

/** Loja nova com um acesso geral e um dono. */
export async function cenario() {
  const geralEmail = novoEmail();
  const geralId = await criarAcessoGeral({ nome: "Geral", email: geralEmail, senha: SENHA });
  const slug = `loja-${randomUUID().slice(0, 8)}`;
  const donoEmail = novoEmail();
  const { loja, codigoConvite } = await criarLoja(geralId, {
    nome: "Loja de teste",
    slug,
    dominio: `${slug}.com.br`,
    emailDono: donoEmail,
  });
  await aceitarConviteComContaNova(codigoConvite, { nome: "Dono", senha: SENHA });
  const donoId = await idDe(donoEmail);
  return {
    loja,
    slug,
    geral: await acesso(geralId, slug),
    geralEmail,
    dono: await acesso(donoId, slug),
    donoEmail,
  };
}
````

`packages/plataforma/testes/separacao.test.ts`:

````ts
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
````

`packages/plataforma/testes/dominio.test.ts`:

````ts
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { acessoALoja, listarLojas } from "../src/acesso";
import { comAutenticacao, comLoja, fecharConexoes } from "../src/conexao";
import { aceitarConviteComContaNova, aceitarConviteLogado, criarConvite, lerConvite } from "../src/convites";
import { alterarSituacao, criarLoja, definirDominios, dominiosDaLoja, renomearLoja } from "../src/lojas";
import { alterarPapel, listarMembros, removerMembro } from "../src/membros";
import { pode, type Acao, type PapelEfetivo } from "../src/permissoes";
import { definirSituacaoDoUsuario } from "../src/usuarios";
import { acesso, cenario, entrarNaLoja, novoEmail, SENHA } from "./apoio";

let c: Awaited<ReturnType<typeof cenario>>;
beforeAll(async () => {
  c = await cenario();
});
afterAll(fecharConexoes);

describe("permissões", () => {
  it.each<[Acao, PapelEfetivo[]]>([
    ["loja.criar", ["geral"]],
    ["loja.suspender", ["geral"]],
    ["loja.dominios", ["geral"]],
    ["loja.renomear", ["geral", "dono"]],
    ["loja.usuarios", ["geral", "dono"]],
    ["usuario.desativar", ["geral"]],
  ])("%s só para %j", (acao, permitidos) => {
    const todos: PapelEfetivo[] = ["geral", "dono", "operador"];
    expect(todos.filter((p) => pode(p, acao))).toEqual(permitidos);
  });

  it("as funções recusam quem não pode", async () => {
    const { usuarioId } = await entrarNaLoja(c.dono, "operador");
    const operador = await acesso(usuarioId, c.slug);
    const negado = /não tem permissão/;
    await expect(renomearLoja(operador, "Outro")).rejects.toThrow(negado);
    await expect(listarMembros(operador)).rejects.toThrow(negado);
    await expect(criarConvite(operador, { email: novoEmail(), papel: "dono" })).rejects.toThrow(negado);
    await expect(alterarSituacao(c.dono, "suspensa")).rejects.toThrow(negado);
    await expect(definirDominios(c.dono, ["x.com.br"])).rejects.toThrow(negado);
    await expect(
      criarLoja(c.dono.usuarioId, { nome: "Nova", slug: "nova-x", dominio: "nova-x.com.br", emailDono: novoEmail() }),
    ).rejects.toThrow(negado);
  });
});

describe("lojas", () => {
  it("acesso geral vê todas; dono vê só as suas", async () => {
    const outra = await cenario();
    expect((await listarLojas(c.geral.usuarioId)).map((l) => l.slug)).toEqual(expect.arrayContaining([c.slug, outra.slug]));
    expect((await listarLojas(c.dono.usuarioId)).map((l) => l.slug)).toEqual([c.slug]);
    expect(await acessoALoja(c.dono.usuarioId, outra.slug)).toBeNull();
    expect(await acessoALoja(c.dono.usuarioId, "nao-existe")).toBeNull();
  });

  it("renomeia sem mudar o identificador e registra na auditoria", async () => {
    await renomearLoja(c.dono, "  Distribuidora Pet Shop ");
    const a = await acesso(c.dono.usuarioId, c.slug);
    expect(a.loja).toMatchObject({ nome: "Distribuidora Pet Shop", slug: c.slug });
    const { rows } = await comLoja(c.loja.id, (db) => db.query("select alvo from public.auditoria where acao = 'loja.renomeada'"));
    expect(rows).toEqual([{ alvo: "Distribuidora Pet Shop" }]);
  });

  it("recusa identificador e domínio repetidos ou inválidos", async () => {
    const base = { nome: "Nova", emailDono: novoEmail() };
    const id = c.geral.usuarioId;
    await expect(criarLoja(id, { ...base, slug: c.slug, dominio: "livre.com.br" })).rejects.toThrow("Já existe uma loja");
    await expect(criarLoja(id, { ...base, slug: "livre", dominio: `${c.slug}.com.br` })).rejects.toThrow("já está em uso");
    await expect(criarLoja(id, { ...base, slug: "Com Espaço", dominio: "livre.com.br" })).rejects.toThrow("letras minúsculas");
    await expect(criarLoja(id, { ...base, slug: "livre", dominio: "https://livre.com.br" })).rejects.toThrow("sem https://");
  });

  it("troca os domínios e mantém um principal", async () => {
    const s = randomUUID().slice(0, 8);
    await definirDominios(c.geral, [`www.${s}.com.br`, `${s}.com.br`]);
    expect(await dominiosDaLoja(c.loja.id)).toEqual([
      { dominio: `www.${s}.com.br`, principal: true },
      { dominio: `${s}.com.br`, principal: false },
    ]);
  });
});

describe("convites", () => {
  it("abre, é aceito uma vez e não vale de novo", async () => {
    const email = novoEmail();
    const codigo = await criarConvite(c.dono, { email: email.toUpperCase(), papel: "operador" });
    expect(await lerConvite(codigo)).toMatchObject({ email, papel: "operador", jaTemConta: false });
    expect(await aceitarConviteComContaNova(codigo, { nome: "Ana", senha: SENHA })).toBe(c.slug);
    expect(await lerConvite(codigo)).toBeNull();
    await expect(aceitarConviteComContaNova(codigo, { nome: "Ana", senha: SENHA })).rejects.toThrow("inválido ou vencido");
  });

  it("vencido não vale", async () => {
    const codigo = await criarConvite(c.dono, { email: novoEmail(), papel: "operador" });
    await comAutenticacao((db) => db.query("update public.convites set expira_em = now() - interval '1 second' where usado_em is null"));
    expect(await lerConvite(codigo)).toBeNull();
    await expect(aceitarConviteComContaNova(codigo, { nome: "Ana", senha: SENHA })).rejects.toThrow("inválido ou vencido");
  });

  it("senha curta não consome o convite", async () => {
    const codigo = await criarConvite(c.dono, { email: novoEmail(), papel: "operador" });
    await expect(aceitarConviteComContaNova(codigo, { nome: "Ana", senha: "curta" })).rejects.toThrow("12 caracteres");
    expect(await lerConvite(codigo)).not.toBeNull();
  });

  it("quem já tem conta aceita logado, e só com o próprio e-mail", async () => {
    const outra = await cenario();
    const codigo = await criarConvite(outra.dono, { email: c.donoEmail, papel: "operador" });
    await expect(aceitarConviteComContaNova(codigo, { nome: "Ana", senha: SENHA })).rejects.toThrow("Já existe uma conta");
    await expect(aceitarConviteLogado(codigo, outra.dono.usuarioId)).rejects.toThrow("outro e-mail");
    expect(await aceitarConviteLogado(codigo, c.dono.usuarioId)).toBe(outra.slug);
    expect((await acesso(c.dono.usuarioId, outra.slug)).papel).toBe("operador");
  });
});

describe("membros", () => {
  it("não deixa a loja sem dono, nem com duas remoções ao mesmo tempo", async () => {
    const l = await cenario();
    await expect(removerMembro(l.dono, l.dono.usuarioId)).rejects.toThrow("pelo menos um dono");
    await expect(alterarPapel(l.dono, l.dono.usuarioId, "operador")).rejects.toThrow("pelo menos um dono");
    const segundo = await entrarNaLoja(l.dono, "dono");
    const r = await Promise.allSettled([removerMembro(l.geral, l.dono.usuarioId), removerMembro(l.geral, segundo.usuarioId)]);
    expect(r.map((x) => x.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect((await listarMembros(l.geral)).filter((m) => m.papel === "dono")).toHaveLength(1);
  });

  it("remover o vínculo e desativar o usuário valem na hora", async () => {
    const um = await entrarNaLoja(c.dono, "operador");
    await removerMembro(c.dono, um.usuarioId);
    expect(await acessoALoja(um.usuarioId, c.slug)).toBeNull();
    const dois = await entrarNaLoja(c.dono, "operador");
    await definirSituacaoDoUsuario(c.geral, dois.usuarioId, "inativo");
    expect(await acessoALoja(dois.usuarioId, c.slug)).toBeNull();
  });

  it("ninguém desativa o acesso geral pela loja", async () => {
    await expect(definirSituacaoDoUsuario(c.geral, c.geral.usuarioId, "inativo")).rejects.toThrow("não pode ser alterada");
  });
});
````

- [ ] **Step 2: Ver os testes falharem**

Run: `pnpm --filter @mypet/plataforma test`
Expected: FAIL em `separacao` e `dominio`, módulos não encontrados. `banco` continua passando.

- [ ] **Step 3: Implementar**

`packages/plataforma/src/permissoes.ts`:

````ts
export type Papel = "dono" | "operador";
export type PapelEfetivo = "geral" | Papel;
export type Acao =
  | "loja.criar"
  | "loja.suspender"
  | "loja.dominios"
  | "loja.renomear"
  | "loja.usuarios"
  | "usuario.desativar";

const PERMITIDOS: Record<Acao, readonly PapelEfetivo[]> = {
  "loja.criar": ["geral"],
  "loja.suspender": ["geral"],
  "loja.dominios": ["geral"],
  "loja.renomear": ["geral", "dono"],
  "loja.usuarios": ["geral", "dono"],
  "usuario.desativar": ["geral"],
};

/** Erro cuja mensagem pode ser mostrada ao usuário. */
export class ErroDeUso extends Error {}

export function pode(papel: PapelEfetivo, acao: Acao): boolean {
  return PERMITIDOS[acao].includes(papel);
}

export function exigir(papel: PapelEfetivo, acao: Acao): void {
  if (!pode(papel, acao)) throw new ErroDeUso("Você não tem permissão para fazer isso.");
}
````

`packages/plataforma/src/auditoria.ts`:

````ts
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
````

`packages/plataforma/src/acesso.ts`:

````ts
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
````

`packages/plataforma/src/convites.ts`:

````ts
import { createHash, randomBytes } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import type { Acesso } from "./acesso";
import { registrar } from "./auditoria";
import { comAutenticacao, type Consulta } from "./conexao";
import { ErroDeUso, exigir, type Papel } from "./permissoes";

export const SENHA_MINIMA = 12;
export const Email = z.string().trim().toLowerCase().pipe(z.email("Informe um e-mail válido."));
const PapelSchema = z.enum(["dono", "operador"]);
const NovoUsuario = z.object({
  nome: z.string().trim().min(2, "Informe seu nome.").max(80, "Nome muito longo."),
  senha: z.string().min(SENHA_MINIMA, `A senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`).max(128, "Senha muito longa."),
});
const INVALIDO = "Convite inválido ou vencido. Peça um novo.";

export function validar<T>(schema: z.ZodType<T>, valor: unknown): T {
  const r = schema.safeParse(valor);
  if (!r.success) throw new ErroDeUso(r.error.issues[0]?.message ?? "Dados inválidos.");
  return r.data;
}

function hashDoCodigo(codigo: string): string {
  return createHash("sha256").update(codigo).digest("hex");
}

/** Grava o convite na transação de quem chama e devolve o código, que não fica salvo. */
export async function inserirConvite(
  db: Consulta,
  dados: { lojaId: string; email: string; papel: Papel; usuarioId: string },
): Promise<string> {
  const codigo = randomBytes(32).toString("base64url");
  await db.query("delete from public.convites where loja_id = $1 and email = $2 and usado_em is null", [
    dados.lojaId,
    dados.email,
  ]);
  await db.query(
    `insert into public.convites (loja_id, email, papel, codigo_hash, expira_em)
     values ($1, $2, $3, $4, now() + interval '7 days')`,
    [dados.lojaId, dados.email, dados.papel, hashDoCodigo(codigo)],
  );
  await registrar(db, { lojaId: dados.lojaId, usuarioId: dados.usuarioId, acao: "convite.criado", alvo: dados.email });
  return codigo;
}

export async function criarConvite(acesso: Acesso, entrada: { email: string; papel: string }): Promise<string> {
  exigir(acesso.papel, "loja.usuarios");
  const email = validar(Email, entrada.email);
  const papel = validar(PapelSchema, entrada.papel);
  return comAutenticacao(async (db) => {
    const { rowCount } = await db.query(
      `select 1 from public.membros m join autenticacao."user" u on u."id" = m.usuario_id
        where m.loja_id = $1 and u."email" = $2`,
      [acesso.loja.id, email],
    );
    if (rowCount) throw new ErroDeUso("Essa pessoa já tem acesso a esta loja.");
    return inserirConvite(db, { lojaId: acesso.loja.id, email, papel, usuarioId: acesso.usuarioId });
  });
}

export type ConviteAberto = { loja: string; slug: string; email: string; papel: Papel; jaTemConta: boolean };

export async function lerConvite(codigo: string): Promise<ConviteAberto | null> {
  return comAutenticacao(async (db) => {
    const { rows } = await db.query<ConviteAberto>(
      `select l.nome as loja, l.slug, c.email, c.papel,
              exists (select 1 from autenticacao."user" u where u."email" = c.email) as "jaTemConta"
         from public.convites c join public.lojas l on l.id = c.loja_id
        where c.codigo_hash = $1 and c.usado_em is null and c.expira_em > now()`,
      [hashDoCodigo(codigo)],
    );
    return rows[0] ?? null;
  });
}

async function consumir(db: Consulta, codigo: string) {
  // O update trava a linha: dois cliques no mesmo link não passam os dois.
  const { rows } = await db.query<{ loja_id: string; email: string; papel: Papel; slug: string }>(
    `update public.convites c set usado_em = now()
       from public.lojas l
      where l.id = c.loja_id and c.codigo_hash = $1 and c.usado_em is null and c.expira_em > now()
      returning c.loja_id, c.email, c.papel, l.slug`,
    [hashDoCodigo(codigo)],
  );
  if (!rows[0]) throw new ErroDeUso(INVALIDO);
  return rows[0];
}

async function vincular(db: Consulta, c: { loja_id: string; email: string; papel: Papel }, usuarioId: string) {
  await db.query(
    `insert into public.membros (loja_id, usuario_id, papel) values ($1, $2, $3)
     on conflict (loja_id, usuario_id) do nothing`,
    [c.loja_id, usuarioId, c.papel],
  );
  await registrar(db, { lojaId: c.loja_id, usuarioId, acao: "convite.aceito", alvo: c.email });
}

export async function inserirUsuario(
  db: Consulta,
  u: { nome: string; email: string; senhaHash: string; acessoGeral: boolean },
): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    `insert into autenticacao."user" ("name", "email", "emailVerified", "acessoGeral")
     values ($1, $2, true, $3) returning "id"`,
    [u.nome, u.email, u.acessoGeral],
  );
  await db.query(
    `insert into autenticacao."account" ("accountId", "providerId", "userId", "password", "updatedAt")
     values ($1::uuid::text, 'credential', $1::uuid, $2, now())`,
    [rows[0].id, u.senhaHash],
  );
  return rows[0].id;
}

/** Quem ainda não tem conta: cria o usuário e o vínculo de uma vez. Devolve o slug da loja. */
export async function aceitarConviteComContaNova(codigo: string, entrada: { nome: string; senha: string }): Promise<string> {
  const { nome, senha } = validar(NovoUsuario, entrada);
  // Calcular o hash é caro: não faz isso para um código qualquer.
  if (!(await lerConvite(codigo))) throw new ErroDeUso(INVALIDO);
  const senhaHash = await hashPassword(senha);
  return comAutenticacao(async (db) => {
    const convite = await consumir(db, codigo);
    const { rowCount } = await db.query('select 1 from autenticacao."user" where "email" = $1', [convite.email]);
    if (rowCount) throw new ErroDeUso("Já existe uma conta com esse e-mail. Entre nela para aceitar o convite.");
    const usuarioId = await inserirUsuario(db, { nome, email: convite.email, senhaHash, acessoGeral: false });
    await vincular(db, convite, usuarioId);
    return convite.slug;
  });
}

/** Quem já tem conta precisa estar logado com o mesmo e-mail do convite. */
export async function aceitarConviteLogado(codigo: string, usuarioId: string): Promise<string> {
  return comAutenticacao(async (db) => {
    const convite = await consumir(db, codigo);
    const { rowCount } = await db.query(
      `select 1 from autenticacao."user" where "id" = $1 and "email" = $2 and "situacao" = 'ativo'`,
      [usuarioId, convite.email],
    );
    if (!rowCount) throw new ErroDeUso("Este convite é para outro e-mail.");
    await vincular(db, convite, usuarioId);
    return convite.slug;
  });
}
````

`packages/plataforma/src/lojas.ts`:

````ts
import { z } from "zod";
import type { Acesso, Loja } from "./acesso";
import { registrar } from "./auditoria";
import { comAutenticacao, comLoja } from "./conexao";
import { Email, inserirConvite, validar } from "./convites";
import { ErroDeUso, exigir } from "./permissoes";

const Nome = z.string().trim().min(2, "Informe o nome da loja.").max(80, "Nome muito longo.");
const Slug = z
  .string()
  .trim()
  .min(2, "Identificador muito curto.")
  .max(40, "Identificador muito longo.")
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use só letras minúsculas, números e hífen no identificador.");
const Dominio = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/, "Informe o domínio sem https://, como www.loja.com.br.");

function traduzirDuplicado(erro: unknown): never {
  const e = erro as { code?: string; constraint?: string };
  if (e.code === "23505" && e.constraint === "lojas_slug_key") throw new ErroDeUso("Já existe uma loja com esse identificador.");
  if (e.code === "23505" && e.constraint === "loja_dominios_pkey") throw new ErroDeUso("Esse domínio já está em uso.");
  throw erro;
}

/** Só para acesso geral. Devolve a loja e o código do convite do dono. */
export async function criarLoja(
  usuarioId: string,
  entrada: { nome: string; slug: string; dominio: string; emailDono: string },
): Promise<{ loja: Loja; codigoConvite: string }> {
  const nome = validar(Nome, entrada.nome);
  const slug = validar(Slug, entrada.slug);
  const dominio = validar(Dominio, entrada.dominio);
  const email = validar(Email, entrada.emailDono);
  return comAutenticacao(async (db) => {
    const { rowCount } = await db.query(
      `select 1 from autenticacao."user" where "id" = $1 and "acessoGeral" and "situacao" = 'ativo'`,
      [usuarioId],
    );
    exigir(rowCount ? "geral" : "operador", "loja.criar");
    const { rows } = await db.query<Loja>(
      "insert into public.lojas (nome, slug) values ($1, $2) returning id, slug, nome, situacao",
      [nome, slug],
    );
    const loja = rows[0];
    await db.query("insert into public.loja_dominios (loja_id, dominio, principal) values ($1, $2, true)", [loja.id, dominio]);
    await registrar(db, { lojaId: loja.id, usuarioId, acao: "loja.criada", alvo: slug });
    const codigoConvite = await inserirConvite(db, { lojaId: loja.id, email, papel: "dono", usuarioId });
    return { loja, codigoConvite };
  }).catch(traduzirDuplicado);
}

export async function renomearLoja(acesso: Acesso, novoNome: string): Promise<void> {
  exigir(acesso.papel, "loja.renomear");
  const nome = validar(Nome, novoNome);
  await comLoja(acesso.loja.id, async (db) => {
    await db.query("update public.lojas set nome = $1, atualizada_em = now() where id = $2", [nome, acesso.loja.id]);
    await registrar(db, { lojaId: acesso.loja.id, usuarioId: acesso.usuarioId, acao: "loja.renomeada", alvo: nome });
  });
}

export async function alterarSituacao(acesso: Acesso, situacao: Loja["situacao"]): Promise<void> {
  exigir(acesso.papel, "loja.suspender");
  await comAutenticacao(async (db) => {
    await db.query("update public.lojas set situacao = $1, atualizada_em = now() where id = $2", [situacao, acesso.loja.id]);
    await registrar(db, { lojaId: acesso.loja.id, usuarioId: acesso.usuarioId, acao: `loja.${situacao}` });
  });
}

/** Lê pela mesma via que as telas da loja vão usar nas próximas etapas. */
export async function dominiosDaLoja(lojaId: string): Promise<{ dominio: string; principal: boolean }[]> {
  return comLoja(lojaId, async (db) => {
    const { rows } = await db.query<{ dominio: string; principal: boolean }>(
      "select dominio, principal from public.loja_dominios order by principal desc, dominio",
    );
    return rows;
  });
}

/** Troca a lista inteira; o primeiro domínio é o principal. */
export async function definirDominios(acesso: Acesso, lista: string[]): Promise<void> {
  exigir(acesso.papel, "loja.dominios");
  const dominios = [...new Set(lista.map((d) => validar(Dominio, d)))];
  if (dominios.length === 0) throw new ErroDeUso("Informe pelo menos um domínio.");
  await comAutenticacao(async (db) => {
    await db.query("delete from public.loja_dominios where loja_id = $1", [acesso.loja.id]);
    for (const [i, dominio] of dominios.entries()) {
      await db.query("insert into public.loja_dominios (loja_id, dominio, principal) values ($1, $2, $3)", [
        acesso.loja.id,
        dominio,
        i === 0,
      ]);
    }
    await registrar(db, { lojaId: acesso.loja.id, usuarioId: acesso.usuarioId, acao: "loja.dominios", alvo: dominios.join(", ") });
  }).catch(traduzirDuplicado);
}
````

`packages/plataforma/src/membros.ts`:

````ts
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
  const { rows } = await db.query<{ papel: Papel; donos: number }>(
    `select papel, (select count(*)::int from public.membros where loja_id = $1 and papel = 'dono') as donos
       from public.membros where loja_id = $1 and usuario_id = $2`,
    [lojaId, usuarioId],
  );
  if (!rows[0]) throw new ErroDeUso("Essa pessoa não tem acesso a esta loja.");
  return { papel: rows[0].papel, ultimoDono: rows[0].papel === "dono" && rows[0].donos === 1 };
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
````

`packages/plataforma/src/usuarios.ts`:

````ts
import { randomBytes } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import type { Acesso } from "./acesso";
import { registrar } from "./auditoria";
import { comAutenticacao, type Consulta } from "./conexao";
import { Email, inserirUsuario, SENHA_MINIMA, validar } from "./convites";
import { ErroDeUso, exigir } from "./permissoes";

const Entrada = z.object({
  nome: z.string().trim().min(2, "Informe o nome."),
  email: Email,
  senha: z.string().min(SENHA_MINIMA, `A senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`),
});

/** Usado só pelo comando de linha, na VPS. */
export async function criarAcessoGeral(entrada: { nome: string; email: string; senha: string }): Promise<string> {
  const { nome, email, senha } = validar(Entrada, entrada);
  const senhaHash = await hashPassword(senha);
  return comAutenticacao(async (db) => {
    const id = await inserirUsuario(db, { nome, email, senhaHash, acessoGeral: true });
    await registrar(db, { lojaId: null, usuarioId: id, acao: "usuario.acesso_geral_criado", alvo: email });
    return id;
  });
}

/** Garante que o alvo é membro da loja e não tem acesso geral. */
async function exigirAlvo(db: Consulta, acesso: Acesso, usuarioId: string): Promise<void> {
  exigir(acesso.papel, "usuario.desativar");
  const { rowCount } = await db.query(
    `select 1 from public.membros m join autenticacao."user" u on u."id" = m.usuario_id
      where m.loja_id = $1 and m.usuario_id = $2 and not u."acessoGeral"`,
    [acesso.loja.id, usuarioId],
  );
  if (!rowCount) throw new ErroDeUso("Essa pessoa não pode ser alterada por aqui.");
}

export async function definirSituacaoDoUsuario(acesso: Acesso, usuarioId: string, situacao: "ativo" | "inativo"): Promise<void> {
  await comAutenticacao(async (db) => {
    await exigirAlvo(db, acesso, usuarioId);
    await db.query('update autenticacao."user" set "situacao" = $2, "updatedAt" = now() where "id" = $1', [usuarioId, situacao]);
    if (situacao === "inativo") await db.query('delete from autenticacao."session" where "userId" = $1', [usuarioId]);
    await registrar(db, { lojaId: acesso.loja.id, usuarioId: acesso.usuarioId, acao: `usuario.${situacao}`, alvo: usuarioId });
  });
}

/** Para quando não há SMTP: devolve o código que abre /redefinir-senha?token=. Vale 1 hora. */
export async function criarRedefinicaoDeSenha(acesso: Acesso, usuarioId: string): Promise<string> {
  return comAutenticacao(async (db) => {
    await exigirAlvo(db, acesso, usuarioId);
    const token = randomBytes(24).toString("base64url");
    await db.query(
      `insert into autenticacao."verification" ("identifier", "value", "expiresAt")
       values ($1, $2, now() + interval '1 hour')`,
      [`reset-password:${token}`, usuarioId],
    );
    await registrar(db, { lojaId: acesso.loja.id, usuarioId: acesso.usuarioId, acao: "usuario.redefinicao_criada", alvo: usuarioId });
    return token;
  });
}
````

- [ ] **Step 4: Ver os testes passarem**

Run: `pnpm --filter @mypet/plataforma test`
Expected: PASS, 31 testes.

- [ ] **Step 5: Provar que os testes de separação pegam falha**

Na migration, troque temporariamente `for all to plataforma_app using (loja_id = public.loja_atual())` por `for all to plataforma_app using (true)`.

Run: `pnpm --filter @mypet/plataforma test testes/separacao.test.ts`
Expected: FAIL. Desfaça a troca, rode de novo e confirme PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/plataforma
git commit -m "feat(plataforma): lojas, convites, membros e permissões

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 3: Login e comandos de administração

**Files:**
- Create: `packages/plataforma/src/login.ts`
- Create: `packages/plataforma/src/cli/preparar.ts`
- Create: `packages/plataforma/src/cli/migrar.ts`
- Create: `packages/plataforma/src/cli/criar-acesso-geral.ts`
- Test: `packages/plataforma/testes/login.test.ts`

**Interfaces:**
- Consumes: `poolAuth`, `comAutenticacao` (Task 1); `SENHA_MINIMA`, `registrar`, `criarAcessoGeral`, `criarRedefinicaoDeSenha` (Task 2).
- Produces: `criarLogin(cfg: { baseURL: string; secret: string; enviarRedefinicao: ((email, url) => Promise<void>) | null }): Login`; comandos `preparar`, `migrar` e `criar-acesso-geral`.

O limite do Better Auth é só por IP. O limite por e-mail (10 tentativas em 15 minutos) é nosso, no `hooks.before`. Efeito aceito: alguém que erre de propósito pode travar o login de um e-mail por até 15 minutos.

- [ ] **Step 1: Escrever o teste**

`packages/plataforma/testes/login.test.ts`:

````ts
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { comAutenticacao, fecharConexoes } from "../src/conexao";
import { criarLogin, type Login } from "../src/login";
import { criarRedefinicaoDeSenha, definirSituacaoDoUsuario } from "../src/usuarios";
import { cenario, entrarNaLoja, novoEmail, SENHA } from "./apoio";

const BASE = "http://localhost:4110";
const enviar = vi.fn<(email: string, url: string) => Promise<void>>(async () => {});
let login: Login;
let c: Awaited<ReturnType<typeof cenario>>;
let ip = 0;

beforeAll(async () => {
  login = criarLogin({ baseURL: BASE, secret: "segredo-de-teste-com-mais-de-32-caracteres", enviarRedefinicao: enviar });
  c = await cenario();
});
afterAll(fecharConexoes);

/** Cada chamada usa um IP novo, a menos que o teste fixe um. */
function post(caminho: string, corpo: unknown, opcoes: { ip?: string; cookie?: string } = {}) {
  ip += 1;
  return login.handler(
    new Request(`${BASE}/api/auth${caminho}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: BASE,
        "cf-connecting-ip": opcoes.ip ?? `10.0.${Math.floor(ip / 250)}.${(ip % 250) + 1}`,
        ...(opcoes.cookie ? { cookie: opcoes.cookie } : {}),
      },
      body: JSON.stringify(corpo),
    }),
  );
}
const cookieDe = (r: Response) => r.headers.getSetCookie().map((x) => x.split(";")[0]).join("; ");
const sessaoDe = (cookie: string) => login.api.getSession({ headers: new Headers({ cookie }) });
const entrar = (email: string, password = SENHA, ipFixo?: string) => post("/sign-in/email", { email, password }, { ip: ipFixo });

describe("login", () => {
  it("entra e traz os campos do painel na sessão", async () => {
    const r = await entrar(c.geralEmail);
    expect(r.status).toBe(200);
    expect((await sessaoDe(cookieDe(r)))?.user).toMatchObject({ email: c.geralEmail, acessoGeral: true, situacao: "ativo" });
  });

  it("não tem cadastro público", async () => {
    const r = await post("/sign-up/email", { name: "X", email: novoEmail(), password: SENHA });
    expect(r.status).toBe(400);
  });

  it("responde igual para senha errada, e-mail inexistente e usuário inativo", async () => {
    const { email, usuarioId } = await entrarNaLoja(c.dono, "operador");
    await definirSituacaoDoUsuario(c.geral, usuarioId, "inativo");
    const respostas = await Promise.all([entrar(c.donoEmail, "senha-errada-aqui"), entrar(novoEmail()), entrar(email)]);
    expect(respostas.map((r) => r.status)).toEqual([401, 401, 401]);
    const mensagens = await Promise.all(respostas.map(async (r) => (await r.json()).message));
    expect(new Set(mensagens).size).toBe(1);
  });

  it("limita por IP", async () => {
    const status: number[] = [];
    for (let i = 0; i < 6; i++) status.push((await entrar(novoEmail(), "senha-errada-aqui", "9.9.9.9")).status);
    expect(status).toEqual([401, 401, 401, 401, 401, 429]);
  });

  it("limita por e-mail mesmo trocando de IP, e libera depois da janela", async () => {
    const { email } = await entrarNaLoja(c.dono, "operador");
    for (let i = 0; i < 10; i++) expect((await entrar(email, "senha-errada-aqui")).status).toBe(401);
    expect((await entrar(email)).status).toBe(429);
    await comAutenticacao((db) =>
      db.query("update autenticacao.tentativas_login set inicio = now() - interval '16 minutes' where email = $1", [email]),
    );
    expect((await entrar(email)).status).toBe(200);
  });

  it("desativar o usuário encerra a sessão aberta", async () => {
    const { email, usuarioId } = await entrarNaLoja(c.dono, "operador");
    const cookie = cookieDe(await entrar(email));
    expect(await sessaoDe(cookie)).not.toBeNull();
    await definirSituacaoDoUsuario(c.geral, usuarioId, "inativo");
    expect(await sessaoDe(cookie)).toBeNull();
  });
});

describe("verificação em duas etapas", () => {
  it("depois de ligada, a senha sozinha não abre sessão", async () => {
    const { createOTP } = await import("@better-auth/utils/otp");
    const { email } = await entrarNaLoja(c.dono, "operador");
    const cookie = cookieDe(await entrar(email));
    const ligar = await post("/two-factor/enable", { password: SENHA }, { cookie });
    const { totpURI } = await ligar.json();
    const { base32 } = await import("@better-auth/utils/base32");
    const segredo = new TextDecoder().decode(base32.decode(new URL(totpURI).searchParams.get("secret")!));
    const code = await createOTP(segredo, { digits: 6, period: 30 }).totp();
    expect((await post("/two-factor/verify-totp", { code }, { cookie })).status).toBe(200);

    const r = await entrar(email);
    expect(await r.clone().json()).toMatchObject({ twoFactorRedirect: true });
    expect(await sessaoDe(cookieDe(r))).toBeNull();
    const segunda = await post("/two-factor/verify-totp", { code }, { cookie: cookieDe(r) });
    expect(segunda.status).toBe(200);
    expect(await sessaoDe(cookieDe(segunda))).not.toBeNull();
  });
});

describe("redefinição de senha", () => {
  it("por e-mail, sem revelar se a conta existe", async () => {
    enviar.mockClear();
    const existe = await post("/request-password-reset", { email: c.donoEmail, redirectTo: "/redefinir-senha" });
    const naoExiste = await post("/request-password-reset", { email: novoEmail(), redirectTo: "/redefinir-senha" });
    expect([existe.status, naoExiste.status]).toEqual([200, 200]);
    expect(await existe.json()).toEqual(await naoExiste.json());
    expect(enviar).toHaveBeenCalledTimes(1);
  });

  it("pelo link do acesso geral, troca a senha e derruba as sessões", async () => {
    const { email, usuarioId } = await entrarNaLoja(c.dono, "operador");
    const cookie = cookieDe(await entrar(email));
    const token = await criarRedefinicaoDeSenha(c.geral, usuarioId);
    expect((await post("/reset-password", { token, newPassword: "outra-senha-comprida" })).status).toBe(200);
    expect(await sessaoDe(cookie)).toBeNull();
    expect((await entrar(email)).status).toBe(401);
    expect((await entrar(email, "outra-senha-comprida")).status).toBe(200);
    expect((await post("/reset-password", { token, newPassword: "mais-uma-senha-longa" })).status).toBe(400);
  });
});
````

- [ ] **Step 2: Ver o teste falhar**

Run: `pnpm --filter @mypet/plataforma test testes/login.test.ts`
Expected: FAIL, `../src/login` não encontrado.

- [ ] **Step 3: Implementar**

`packages/plataforma/src/login.ts`:

````ts
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { twoFactor } from "better-auth/plugins";
import { registrar } from "./auditoria";
import { comAutenticacao, poolAuth } from "./conexao";
import { SENHA_MINIMA } from "./convites";

const LIMITE_POR_EMAIL = 10;
const JANELA = "15 minutes";

export type ConfigLogin = {
  baseURL: string;
  secret: string;
  /** Nulo quando não há SMTP. */
  enviarRedefinicao: ((email: string, url: string) => Promise<void>) | null;
};

/** Conta a tentativa e recusa acima do limite, exista ou não o e-mail. */
async function contarTentativa(email: string): Promise<boolean> {
  return comAutenticacao(async (db) => {
    const { rows } = await db.query<{ quantidade: number }>(
      `insert into autenticacao.tentativas_login as t (email, quantidade) values ($1, 1)
       on conflict (email) do update set
         quantidade = case when t.inicio < now() - interval '${JANELA}' then 1 else t.quantidade + 1 end,
         inicio = case when t.inicio < now() - interval '${JANELA}' then now() else t.inicio end
       returning quantidade`,
      [email],
    );
    return rows[0].quantidade <= LIMITE_POR_EMAIL;
  });
}

function emailDoCorpo(corpo: unknown): string | null {
  const email = (corpo as { email?: unknown } | undefined)?.email;
  return typeof email === "string" && email.length <= 254 ? email.trim().toLowerCase() : null;
}

export function criarLogin(cfg: ConfigLogin) {
  return betterAuth({
    appName: "Painel da loja",
    baseURL: cfg.baseURL,
    secret: cfg.secret,
    database: poolAuth(),
    advanced: {
      database: { generateId: "uuid" },
      // A VPS só recebe visitas pelo túnel da Cloudflare, que define este cabeçalho.
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/request-password-reset": { window: 60, max: 3 },
      },
    },
    user: {
      additionalFields: {
        acessoGeral: { type: "boolean", required: true, defaultValue: false, input: false },
        situacao: { type: "string", required: true, defaultValue: "ativo", input: false },
      },
    },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: SENHA_MINIMA,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        if (!cfg.enviarRedefinicao) return;
        // Sem await: o tempo de resposta não pode revelar se o e-mail existe.
        void cfg.enviarRedefinicao(user.email, url).catch((e: Error) =>
          console.error("[login] e-mail de redefinição falhou:", e.message),
        );
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/sign-in/email") return;
        const email = emailDoCorpo(ctx.body);
        if (email && !(await contarTentativa(email))) {
          throw new APIError("TOO_MANY_REQUESTS", { message: "Muitas tentativas. Aguarde 15 minutos." });
        }
      }),
    },
    databaseHooks: {
      session: {
        create: {
          before: async (sessao) => {
            const ativo = await comAutenticacao(async (db) => {
              const r = await db.query(`select 1 from autenticacao."user" where "id" = $1 and "situacao" = 'ativo'`, [sessao.userId]);
              return r.rowCount === 1;
            });
            // Mesma resposta de senha errada, para não revelar que a conta existe.
            if (!ativo) throw new APIError("UNAUTHORIZED", { message: "Invalid email or password" });
          },
          after: async (sessao) => {
            await comAutenticacao(async (db) => {
              await db.query(
                `delete from autenticacao.tentativas_login where email = (select "email" from autenticacao."user" where "id" = $1)`,
                [sessao.userId],
              );
              await registrar(db, { lojaId: null, usuarioId: sessao.userId, acao: "login.sessao_criada" });
            });
          },
        },
      },
    },
    plugins: [twoFactor({ issuer: "Painel da loja" })],
  });
}

export type Login = ReturnType<typeof criarLogin>;
````

`packages/plataforma/src/cli/preparar.ts`:

````ts
import { Client } from "pg";
import { prepararBanco } from "../preparar";

function obrigatoria(nome: string): string {
  const valor = process.env[nome];
  if (!valor) throw new Error(`Variável ${nome} ausente.`);
  return valor;
}

const admin = new Client({ connectionString: obrigatoria("PLATAFORMA_ADMIN_URL") });
await admin.connect();
try {
  await prepararBanco(admin, {
    migracao: obrigatoria("SENHA_MIGRACAO"),
    app: obrigatoria("SENHA_APP"),
    auth: obrigatoria("SENHA_AUTH"),
  });
  console.log("Usuários do banco prontos.");
} finally {
  await admin.end();
}
````

`packages/plataforma/src/cli/migrar.ts`:

````ts
import { Client } from "pg";
import { migrar } from "../migrar";

const connectionString = process.env.PLATAFORMA_MIGRACAO_URL;
if (!connectionString) throw new Error("Variável PLATAFORMA_MIGRACAO_URL ausente.");
const cliente = new Client({ connectionString });
await cliente.connect();
try {
  const feitas = await migrar(cliente);
  console.log(feitas.length ? `Aplicadas: ${feitas.join(", ")}` : "Nada a aplicar.");
} finally {
  await cliente.end();
}
````

`packages/plataforma/src/cli/criar-acesso-geral.ts`:

````ts
import { createInterface } from "node:readline/promises";
import { fecharConexoes } from "../conexao";
import { criarAcessoGeral } from "../usuarios";

// A senha vem por variável para não ficar no histórico de comandos nem na lista de processos.
const senha = process.env.SENHA_ACESSO_GERAL;
if (!senha) throw new Error("Variável SENHA_ACESSO_GERAL ausente.");
const terminal = createInterface({ input: process.stdin, output: process.stdout });
try {
  const nome = process.env.NOME_ACESSO_GERAL ?? (await terminal.question("Nome: "));
  const email = process.env.EMAIL_ACESSO_GERAL ?? (await terminal.question("E-mail: "));
  await criarAcessoGeral({ nome, email, senha });
  console.log("Acesso geral criado.");
} finally {
  terminal.close();
  await fecharConexoes();
}
````

- [ ] **Step 4: Ver tudo passar**

Run: `pnpm --filter @mypet/plataforma test`
Expected: PASS, 40 testes.

Run: `pnpm --filter @mypet/plataforma typecheck`
Expected: sem erros.

- [ ] **Step 5: Commit**

```bash
git add packages/plataforma
git commit -m "feat(plataforma): login com duas etapas, limite de tentativas e comandos de administração

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 4: Painel com entrada, convite e segurança

**Files:**
- Create: `apps/painel/package.json`
- Create: `apps/painel/tsconfig.json`
- Create: `apps/painel/next.config.ts`
- Create: `apps/painel/postcss.config.mjs`
- Create: `apps/painel/vitest.config.ts`
- Create: `apps/painel/.env.example`
- Create: `apps/painel/lib/destino.ts`
- Create: `apps/painel/lib/email.ts`
- Create: `apps/painel/lib/login.ts`
- Create: `apps/painel/lib/login-cliente.ts`
- Create: `apps/painel/lib/sessao.ts`
- Create: `apps/painel/lib/acao.ts`
- Create: `apps/painel/app/globals.css`
- Create: `apps/painel/app/layout.tsx`
- Create: `apps/painel/app/page.tsx`
- Create: `apps/painel/app/not-found.tsx`
- Create: `apps/painel/app/error.tsx`
- Create: `apps/painel/app/_componentes/ui.tsx`
- Create: `apps/painel/app/_componentes/form-acao.tsx`
- Create: `apps/painel/app/_componentes/sair.tsx`
- Create: `apps/painel/app/api/auth/[...all]/route.ts`
- Create: `apps/painel/app/api/saude/route.ts`
- Create: `apps/painel/app/entrar/page.tsx`
- Create: `apps/painel/app/entrar/form-entrar.tsx`
- Create: `apps/painel/app/entrar/codigo/page.tsx`
- Create: `apps/painel/app/entrar/codigo/form-codigo.tsx`
- Create: `apps/painel/app/esqueci-senha/page.tsx`
- Create: `apps/painel/app/esqueci-senha/form-esqueci.tsx`
- Create: `apps/painel/app/redefinir-senha/page.tsx`
- Create: `apps/painel/app/redefinir-senha/form-redefinir.tsx`
- Create: `apps/painel/app/convite/[codigo]/page.tsx`
- Create: `apps/painel/app/convite/[codigo]/actions.ts`
- Create: `apps/painel/app/seguranca/page.tsx`
- Create: `apps/painel/app/seguranca/ativar.tsx`
- Test: `apps/painel/lib/destino.test.ts`

**Interfaces:**
- Consumes: `criarLogin` (Task 3); `acessoALoja`, `lerConvite`, `aceitarConviteComContaNova`, `aceitarConviteLogado`, `ErroDeUso`, `bancoResponde`.
- Produces: `usuarioAtual()`, `exigirUsuario(opcoes?)`, `exigirAcessoGeral()`, `exigirAcesso(slug): Promise<Acesso>`; `executar(fn): Promise<Resultado>`, `texto(dados, campo)`; `urlDoPainel()`; `enviarConvite(email, loja, url): Promise<boolean>`; componentes `Cartao`, `Campo`, `Botao`, `Aviso`, `FormAcao`, `Sair`.

- [ ] **Step 1: Criar a configuração e instalar**

`apps/painel/package.json`:

````json
{
  "name": "painel",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev -p 4110",
    "build": "next build",
    "start": "next start -p 4110",
    "test": "vitest run",
    "typecheck": "tsc --noEmit",
    "fumaca": "tsx testes/fumaca.mts .next/standalone/apps/painel/server.js",
    "local": "tsx testes/local.mts"
  },
  "dependencies": {
    "@mypet/plataforma": "workspace:*",
    "better-auth": "1.7.32",
    "next": "16.3.8",
    "nodemailer": "^10.1.2",
    "qrcode": "^1.5.4",
    "react": "19.2.4",
    "react-dom": "19.2.4",
    "server-only": "0.0.1"
  },
  "devDependencies": {
    "@better-auth/utils": "0.5.3",
    "@tailwindcss/postcss": "^4",
    "@types/node": "^20",
    "@types/nodemailer": "^8.0.2",
    "@types/qrcode": "^1.5.5",
    "@types/react": "^19",
    "@types/react-dom": "^19",
    "tailwindcss": "^4",
    "tsx": "^4.23.9",
    "typescript": "^5",
    "vitest": "^4.1.10"
  }
}
````

`apps/painel/tsconfig.json`:

````json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "esnext"],
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "react-jsx",
    "incremental": true,
    "allowJs": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts", ".next/dev/types/**/*.ts"],
  "exclude": ["node_modules"]
}
````

`apps/painel/next.config.ts`:

````ts
import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";

const raiz = fileURLToPath(new URL("../..", import.meta.url));

const nextConfig: NextConfig = {
  // Gera um servidor enxuto para a imagem da VPS.
  output: "standalone",
  outputFileTracingRoot: raiz,
  turbopack: { root: raiz },
  transpilePackages: ["@mypet/plataforma"],
  serverExternalPackages: ["pg"],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Os links de convite e de senha têm o código na URL.
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

export default nextConfig;
````

`apps/painel/postcss.config.mjs`:

````js
const config = { plugins: { "@tailwindcss/postcss": {} } };

export default config;
````

`apps/painel/vitest.config.ts`:

````ts
import { defineConfig } from "vitest/config";

export default defineConfig({ test: { include: ["lib/**/*.test.ts"] } });
````

`apps/painel/.env.example`:

````bash
# Banco da plataforma (usuários criados por "pnpm --filter @mypet/plataforma preparar").
PLATAFORMA_APP_URL=
PLATAFORMA_AUTH_URL=
# Endereço público do painel, sem barra no fim.
PAINEL_URL=http://localhost:4110
# 32 caracteres aleatórios ou mais.
PAINEL_SEGREDO=
# Opcional: sem SMTP, os links de convite e de senha são copiados pelo painel.
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASS=
EMAIL_REMETENTE=
````

Run: `pnpm install`
Expected: sem erro.

- [ ] **Step 2: Escrever o teste do redirecionamento**

`apps/painel/lib/destino.test.ts`:

````ts
import { describe, expect, it } from "vitest";
import { destinoSeguro } from "./destino";

describe("destinoSeguro", () => {
  it.each(["/lojas/buzzpet", "/convite/abc?x=1"])("aceita %s", (v) => expect(destinoSeguro(v)).toBe(v));
  it.each([undefined, "", "https://mau.com", "//mau.com", "/\\mau.com", "/\t/mau.com", ["/a"]])("recusa %j", (v) =>
    expect(destinoSeguro(v)).toBe("/lojas"),
  );
});
````

Run: `pnpm --filter painel test`
Expected: FAIL, `./destino` não encontrado.

- [ ] **Step 3: Implementar as funções de apoio**

`apps/painel/lib/destino.ts`:

````ts
/** Aceita só caminhos internos, para o login não redirecionar a outro site. */
export function destinoSeguro(valor: string | string[] | undefined): string {
  if (typeof valor !== "string" || !valor.startsWith("/") || /[\\\s]/.test(valor)) return "/lojas";
  const url = new URL(valor, "http://painel.invalid");
  return url.origin === "http://painel.invalid" ? url.pathname + url.search : "/lojas";
}
````

`apps/painel/lib/email.ts`:

````ts
import nodemailer from "nodemailer";

export function smtpConfigurado(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS && env.EMAIL_REMETENTE);
}

async function enviar(para: string, assunto: string, texto: string): Promise<void> {
  const porta = Number(process.env.SMTP_PORT || 587);
  const transporte = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: porta,
    secure: porta === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await transporte.sendMail({ from: process.env.EMAIL_REMETENTE, to: para, subject: assunto, text: texto });
}

export function enviarRedefinicao(email: string, url: string): Promise<void> {
  return enviar(
    email,
    "Redefinir sua senha do painel",
    `Para criar uma senha nova, abra o link abaixo. Ele vale por 1 hora.\n\n${url}\n\nSe não foi você que pediu, ignore este e-mail.`,
  );
}

/** Devolve se o convite saiu por e-mail. A falha não perde o convite: o link aparece no painel. */
export async function enviarConvite(email: string, loja: string, url: string): Promise<boolean> {
  if (!smtpConfigurado()) return false;
  try {
    await enviar(
      email,
      `Convite para o painel da loja ${loja}`,
      `Você foi convidado para acessar o painel da loja ${loja}. O link vale por 7 dias:\n\n${url}`,
    );
    return true;
  } catch (erro) {
    console.error("[painel] convite não enviado:", (erro as Error).message);
    return false;
  }
}
````

`apps/painel/lib/login.ts`:

````ts
import "server-only";
import { criarLogin, type Login } from "@mypet/plataforma/login";
import { enviarRedefinicao, smtpConfigurado } from "./email";

let instancia: Login | undefined;

export function urlDoPainel(): string {
  const url = process.env.PAINEL_URL;
  if (!url) throw new Error("Variável PAINEL_URL ausente.");
  return url.replace(/\/$/, "");
}

/** Criado no primeiro uso, para o build não depender das variáveis de produção. */
export function login(): Login {
  if (!instancia) {
    const secret = process.env.PAINEL_SEGREDO;
    if (!secret || secret.length < 32) throw new Error("PAINEL_SEGREDO precisa de 32 caracteres ou mais.");
    instancia = criarLogin({
      baseURL: urlDoPainel(),
      secret,
      enviarRedefinicao: smtpConfigurado() ? enviarRedefinicao : null,
    });
  }
  return instancia;
}
````

`apps/painel/lib/login-cliente.ts`:

````ts
"use client";

import { createAuthClient } from "better-auth/react";
import { twoFactorClient } from "better-auth/client/plugins";

export const loginCliente = createAuthClient({ plugins: [twoFactorClient()] });

const MENSAGENS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "E-mail ou senha incorretos.",
  INVALID_PASSWORD: "Senha incorreta.",
  INVALID_CODE: "Código incorreto. Confira e tente de novo.",
  INVALID_TOKEN: "Link inválido ou vencido. Peça um novo.",
  PASSWORD_TOO_SHORT: "A senha precisa de pelo menos 12 caracteres.",
};

export function mensagemDeErro(erro: { status?: number; code?: string } | null | undefined): string {
  if (erro?.status === 429) return "Muitas tentativas. Aguarde alguns minutos.";
  if (erro?.code && MENSAGENS[erro.code]) return MENSAGENS[erro.code];
  if (erro?.status === 401) return "E-mail ou senha incorretos.";
  return "Não foi possível concluir. Tente de novo.";
}
````

`apps/painel/lib/sessao.ts`:

````ts
import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { acessoALoja, type Acesso } from "@mypet/plataforma/acesso";
import { login } from "./login";

export type Usuario = { id: string; nome: string; email: string; acessoGeral: boolean; duasEtapas: boolean };

export const usuarioAtual = cache(async (): Promise<Usuario | null> => {
  // Lido antes de login(): marca a página como dinâmica e evita criar o login durante o build.
  const cabecalhos = await headers();
  const sessao = await login().api.getSession({ headers: cabecalhos });
  if (!sessao || sessao.user.situacao !== "ativo") return null;
  const u = sessao.user;
  return { id: u.id, nome: u.name, email: u.email, acessoGeral: u.acessoGeral, duasEtapas: Boolean(u.twoFactorEnabled) };
});

/** Exige login. Acesso geral sem verificação em duas etapas só consegue abrir /seguranca. */
export async function exigirUsuario(opcoes: { semDuasEtapas?: boolean } = {}): Promise<Usuario> {
  const usuario = await usuarioAtual();
  if (!usuario) redirect("/entrar");
  if (usuario.acessoGeral && !usuario.duasEtapas && !opcoes.semDuasEtapas) redirect("/seguranca");
  return usuario;
}

export async function exigirAcessoGeral(): Promise<Usuario> {
  const usuario = await exigirUsuario();
  if (!usuario.acessoGeral) notFound();
  return usuario;
}

const buscarAcesso = cache(acessoALoja);

/** Toda página e toda ação de loja começa por aqui. Loja sem vínculo responde como inexistente. */
export async function exigirAcesso(slug: string): Promise<Acesso> {
  const usuario = await exigirUsuario();
  const acesso = await buscarAcesso(usuario.id, slug);
  if (!acesso) notFound();
  if (acesso.loja.situacao === "suspensa" && acesso.papel !== "geral") redirect("/loja-suspensa");
  return acesso;
}
````

`apps/painel/lib/acao.ts`:

````ts
import "server-only";
import { unstable_rethrow } from "next/navigation";
import { ErroDeUso } from "@mypet/plataforma/permissoes";

export type Resultado = { erro?: string; ok?: string; link?: string } | undefined;

/** Mostra ao usuário só erros previstos; o resto vai para o log. */
export async function executar(fn: () => Promise<Resultado>): Promise<Resultado> {
  try {
    return await fn();
  } catch (erro) {
    unstable_rethrow(erro);
    if (erro instanceof ErroDeUso) return { erro: erro.message };
    console.error("[painel] ação falhou:", (erro as Error).message);
    return { erro: "Não foi possível concluir. Tente de novo." };
  }
}

export function texto(dados: FormData, campo: string): string {
  const valor = dados.get(campo);
  return typeof valor === "string" ? valor : "";
}
````

Run: `pnpm --filter painel test`
Expected: PASS, 9 testes.

- [ ] **Step 4: Criar as telas de entrada**

O login usa `window.location.assign` de propósito: a carga completa descarta do navegador as telas da conta anterior. O lint avisa sobre isso, sem erro.

`apps/painel/app/globals.css`:

````css
@import "tailwindcss";

body {
  background: #f8fafc;
  color: #0f172a;
  font-family: ui-sans-serif, system-ui, sans-serif;
}
````

`apps/painel/app/layout.tsx`:

````tsx
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Painel da loja" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
````

`apps/painel/app/page.tsx`:

````tsx
import { redirect } from "next/navigation";

export default function Inicio() {
  redirect("/lojas");
}
````

`apps/painel/app/not-found.tsx`:

````tsx
import Link from "next/link";
import { Cartao } from "./_componentes/ui";

export default function NaoEncontrada() {
  return (
    <Cartao titulo="Página não encontrada">
      <Link href="/lojas" className="text-sm underline">
        Ver minhas lojas
      </Link>
    </Cartao>
  );
}
````

`apps/painel/app/error.tsx`:

````tsx
"use client";

import { Botao, Cartao } from "./_componentes/ui";

export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return (
    <Cartao titulo="O painel está indisponível">
      <p className="mb-4 text-sm text-slate-600">Tente de novo em alguns instantes.</p>
      <Botao onClick={reset}>Tentar de novo</Botao>
    </Cartao>
  );
}
````

`apps/painel/app/_componentes/ui.tsx`:

````tsx
import type { ComponentProps, ReactNode } from "react";

export function Cartao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="mb-6 text-xl font-bold">{titulo}</h1>
        {children}
      </div>
    </main>
  );
}

export function Campo({ rotulo, dica, ...props }: { rotulo: string; dica?: string } & ComponentProps<"input">) {
  const id = props.id ?? props.name;
  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">
        {rotulo}
      </label>
      <input
        {...props}
        id={id}
        aria-describedby={dica ? `${id}-dica` : undefined}
        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base outline-none focus:border-slate-600 focus:ring-2 focus:ring-slate-300 sm:text-sm"
      />
      {dica && (
        <p id={`${id}-dica`} className="mt-1 text-xs text-slate-500">
          {dica}
        </p>
      )}
    </div>
  );
}

export function Botao({ secundario, className = "", ...props }: { secundario?: boolean } & ComponentProps<"button">) {
  const cor = secundario ? "border border-slate-300 bg-white text-slate-800" : "bg-slate-800 text-white";
  return <button {...props} className={`min-h-11 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-60 ${cor} ${className}`} />;
}

export function Aviso({ tipo, children }: { tipo: "erro" | "ok"; children: ReactNode }) {
  const cor = tipo === "erro" ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-800";
  return (
    <p role={tipo === "erro" ? "alert" : "status"} className={`mb-4 rounded-lg px-3 py-2 text-sm ${cor}`}>
      {children}
    </p>
  );
}
````

`apps/painel/app/_componentes/form-acao.tsx`:

````tsx
"use client";

import { useActionState, type ReactNode } from "react";
import type { Resultado } from "@/lib/acao";
import { Aviso, Botao } from "./ui";

export function FormAcao({
  acao,
  botao,
  secundario,
  confirmar,
  children,
}: {
  acao: (anterior: Resultado, dados: FormData) => Promise<Resultado>;
  botao: string;
  secundario?: boolean;
  confirmar?: string;
  children?: ReactNode;
}) {
  const [estado, enviar, enviando] = useActionState(acao, undefined);
  return (
    <form
      action={enviar}
      onSubmit={(e) => {
        if (confirmar && !window.confirm(confirmar)) e.preventDefault();
      }}
    >
      {children}
      {estado?.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      {estado?.ok && <Aviso tipo="ok">{estado.ok}</Aviso>}
      {estado?.link && (
        <input
          readOnly
          aria-label="Link para copiar"
          value={estado.link}
          onFocus={(e) => e.currentTarget.select()}
          className="mb-4 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
        />
      )}
      <Botao type="submit" secundario={secundario} disabled={enviando}>
        {enviando ? "Aguarde…" : botao}
      </Botao>
    </form>
  );
}
````

`apps/painel/app/_componentes/sair.tsx`:

````tsx
"use client";

import { loginCliente } from "@/lib/login-cliente";

export function Sair() {
  return (
    <button
      type="button"
      className="min-h-11 text-sm underline"
      onClick={async () => {
        await loginCliente.signOut();
        window.location.assign("/entrar");
      }}
    >
      Sair
    </button>
  );
}
````

`apps/painel/app/api/auth/[...all]/route.ts`:

````ts
import { login } from "@/lib/login";

export const GET = (request: Request) => login().handler(request);
export const POST = (request: Request) => login().handler(request);
````

`apps/painel/app/api/saude/route.ts`:

````ts
import { bancoResponde } from "@mypet/plataforma/conexao";

export const dynamic = "force-dynamic";

export async function GET() {
  const ok = await bancoResponde();
  return Response.json({ ok }, { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}
````

`apps/painel/app/entrar/page.tsx`:

````tsx
import { redirect } from "next/navigation";
import { destinoSeguro } from "@/lib/destino";
import { usuarioAtual } from "@/lib/sessao";
import { Cartao } from "../_componentes/ui";
import { FormEntrar } from "./form-entrar";

export default async function Entrar({ searchParams }: PageProps<"/entrar">) {
  const destino = destinoSeguro((await searchParams).destino);
  if (await usuarioAtual()) redirect(destino);
  return (
    <Cartao titulo="Entrar no painel">
      <FormEntrar destino={destino} />
    </Cartao>
  );
}
````

`apps/painel/app/entrar/form-entrar.tsx`:

````tsx
"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { loginCliente, mensagemDeErro } from "@/lib/login-cliente";
import { Aviso, Botao, Campo } from "../_componentes/ui";

export function FormEntrar({ destino }: { destino: string }) {
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const dados = new FormData(e.currentTarget);
    setErro("");
    setEnviando(true);
    const { data, error } = await loginCliente.signIn.email({
      email: String(dados.get("email")),
      password: String(dados.get("senha")),
    });
    if (error) {
      setErro(mensagemDeErro(error));
      setEnviando(false);
      return;
    }
    const pedeCodigo = "twoFactorRedirect" in data && data.twoFactorRedirect;
    window.location.assign(pedeCodigo ? `/entrar/codigo?destino=${encodeURIComponent(destino)}` : destino);
  }

  return (
    <form method="post" onSubmit={entrar}>
      <Campo rotulo="E-mail" name="email" type="email" autoComplete="username" required />
      <Campo rotulo="Senha" name="senha" type="password" autoComplete="current-password" required />
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <Botao type="submit" disabled={enviando} className="w-full">
        {enviando ? "Entrando…" : "Entrar"}
      </Botao>
      <Link href="/esqueci-senha" className="mt-4 block text-center text-sm underline">
        Esqueci minha senha
      </Link>
    </form>
  );
}
````

`apps/painel/app/entrar/codigo/page.tsx`:

````tsx
import { destinoSeguro } from "@/lib/destino";
import { Cartao } from "../../_componentes/ui";
import { FormCodigo } from "./form-codigo";

export default async function Codigo({ searchParams }: PageProps<"/entrar/codigo">) {
  return (
    <Cartao titulo="Verificação em duas etapas">
      <FormCodigo destino={destinoSeguro((await searchParams).destino)} />
    </Cartao>
  );
}
````

`apps/painel/app/entrar/codigo/form-codigo.tsx`:

````tsx
"use client";

import { useState, type FormEvent } from "react";
import { loginCliente, mensagemDeErro } from "@/lib/login-cliente";
import { Aviso, Botao, Campo } from "../../_componentes/ui";

export function FormCodigo({ destino }: { destino: string }) {
  const [reserva, setReserva] = useState(false);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function verificar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("codigo")).trim();
    setErro("");
    setEnviando(true);
    const { error } = reserva
      ? await loginCliente.twoFactor.verifyBackupCode({ code })
      : await loginCliente.twoFactor.verifyTotp({ code });
    if (error) {
      setErro(error.status === 429 ? mensagemDeErro(error) : "Código incorreto. Confira e tente de novo.");
      setEnviando(false);
      return;
    }
    window.location.assign(destino);
  }

  return (
    <form method="post" onSubmit={verificar}>
      <Campo
        key={String(reserva)}
        rotulo={reserva ? "Código de reserva" : "Código do aplicativo autenticador"}
        name="codigo"
        inputMode={reserva ? "text" : "numeric"}
        autoComplete="one-time-code"
        required
        autoFocus
      />
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <Botao type="submit" disabled={enviando} className="w-full">
        {enviando ? "Verificando…" : "Verificar"}
      </Botao>
      <button type="button" onClick={() => setReserva(!reserva)} className="mt-4 min-h-11 w-full text-sm underline">
        {reserva ? "Usar o aplicativo autenticador" : "Usar um código de reserva"}
      </button>
    </form>
  );
}
````

`apps/painel/app/esqueci-senha/page.tsx`:

````tsx
import { smtpConfigurado } from "@/lib/email";
import { Cartao } from "../_componentes/ui";
import { FormEsqueci } from "./form-esqueci";

export const dynamic = "force-dynamic";

export default function EsqueciSenha() {
  return (
    <Cartao titulo="Esqueci minha senha">
      {smtpConfigurado() ? (
        <FormEsqueci />
      ) : (
        <p className="text-sm text-slate-600">Peça ao administrador do painel um link para criar uma senha nova.</p>
      )}
    </Cartao>
  );
}
````

`apps/painel/app/esqueci-senha/form-esqueci.tsx`:

````tsx
"use client";

import { useState, type FormEvent } from "react";
import { loginCliente, mensagemDeErro } from "@/lib/login-cliente";
import { Aviso, Botao, Campo } from "../_componentes/ui";

export function FormEsqueci() {
  const [estado, setEstado] = useState<{ erro?: string; enviado?: boolean }>({});
  const [enviando, setEnviando] = useState(false);

  async function pedir(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email"));
    setEnviando(true);
    const { error } = await loginCliente.requestPasswordReset({ email, redirectTo: "/redefinir-senha" });
    setEstado(error ? { erro: mensagemDeErro(error) } : { enviado: true });
    setEnviando(false);
  }

  if (estado.enviado) {
    return <Aviso tipo="ok">Se houver uma conta com esse e-mail, o link chega em alguns minutos.</Aviso>;
  }
  return (
    <form method="post" onSubmit={pedir}>
      <Campo rotulo="E-mail" name="email" type="email" autoComplete="username" required />
      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <Botao type="submit" disabled={enviando} className="w-full">
        {enviando ? "Enviando…" : "Enviar link"}
      </Botao>
    </form>
  );
}
````

`apps/painel/app/redefinir-senha/page.tsx`:

````tsx
import { Aviso, Cartao } from "../_componentes/ui";
import { FormRedefinir } from "./form-redefinir";

export default async function RedefinirSenha({ searchParams }: PageProps<"/redefinir-senha">) {
  const { token } = await searchParams;
  return (
    <Cartao titulo="Criar senha nova">
      {typeof token === "string" ? (
        <FormRedefinir token={token} />
      ) : (
        <Aviso tipo="erro">Link inválido ou vencido. Peça um novo.</Aviso>
      )}
    </Cartao>
  );
}
````

`apps/painel/app/redefinir-senha/form-redefinir.tsx`:

````tsx
"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { loginCliente, mensagemDeErro } from "@/lib/login-cliente";
import { Aviso, Botao, Campo } from "../_componentes/ui";

export function FormRedefinir({ token }: { token: string }) {
  const [estado, setEstado] = useState<{ erro?: string; pronto?: boolean }>({});
  const [enviando, setEnviando] = useState(false);

  async function redefinir(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const newPassword = String(new FormData(e.currentTarget).get("senha"));
    setEnviando(true);
    const { error } = await loginCliente.resetPassword({ newPassword, token });
    setEstado(error ? { erro: mensagemDeErro(error) } : { pronto: true });
    setEnviando(false);
  }

  if (estado.pronto) {
    return (
      <>
        <Aviso tipo="ok">Senha alterada.</Aviso>
        <Link href="/entrar" className="text-sm underline">
          Entrar no painel
        </Link>
      </>
    );
  }
  return (
    <form method="post" onSubmit={redefinir}>
      <Campo rotulo="Senha nova" name="senha" type="password" autoComplete="new-password" minLength={12} required dica="Pelo menos 12 caracteres." />
      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <Botao type="submit" disabled={enviando} className="w-full">
        {enviando ? "Salvando…" : "Salvar senha"}
      </Botao>
    </form>
  );
}
````

`apps/painel/app/convite/[codigo]/page.tsx`:

````tsx
import Link from "next/link";
import { lerConvite } from "@mypet/plataforma/convites";
import { usuarioAtual } from "@/lib/sessao";
import { FormAcao } from "../../_componentes/form-acao";
import { Aviso, Campo, Cartao } from "../../_componentes/ui";
import { aceitarComConta, aceitarNovo } from "./actions";

export default async function Convite({ params }: PageProps<"/convite/[codigo]">) {
  const { codigo } = await params;
  const convite = await lerConvite(codigo);
  if (!convite) {
    return (
      <Cartao titulo="Convite">
        <Aviso tipo="erro">Convite inválido ou vencido. Peça um novo.</Aviso>
      </Cartao>
    );
  }
  const papel = convite.papel === "dono" ? "dono" : "operador";
  const resumo = (
    <p className="mb-4 text-sm text-slate-600">
      Acesso de <strong>{papel}</strong> para <strong>{convite.email}</strong>.
    </p>
  );

  if (!convite.jaTemConta) {
    return (
      <Cartao titulo={`Convite para ${convite.loja}`}>
        {resumo}
        <FormAcao acao={aceitarNovo.bind(null, codigo)} botao="Criar acesso">
          <Campo rotulo="Seu nome" name="nome" autoComplete="name" required />
          <Campo rotulo="Crie uma senha" name="senha" type="password" autoComplete="new-password" minLength={12} required dica="Pelo menos 12 caracteres." />
        </FormAcao>
      </Cartao>
    );
  }

  const usuario = await usuarioAtual();
  return (
    <Cartao titulo={`Convite para ${convite.loja}`}>
      {resumo}
      {usuario ? (
        <FormAcao acao={aceitarComConta.bind(null, codigo)} botao="Aceitar convite" />
      ) : (
        <Link href={`/entrar?destino=${encodeURIComponent(`/convite/${codigo}`)}`} className="text-sm underline">
          Entre na sua conta para aceitar
        </Link>
      )}
    </Cartao>
  );
}
````

`apps/painel/app/convite/[codigo]/actions.ts`:

````ts
"use server";

import { redirect } from "next/navigation";
import { aceitarConviteComContaNova, aceitarConviteLogado } from "@mypet/plataforma/convites";
import { executar, texto, type Resultado } from "@/lib/acao";
import { exigirUsuario } from "@/lib/sessao";

export async function aceitarNovo(codigo: string, _: Resultado, dados: FormData): Promise<Resultado> {
  return executar(async () => {
    const slug = await aceitarConviteComContaNova(codigo, { nome: texto(dados, "nome"), senha: texto(dados, "senha") });
    redirect(`/entrar?destino=${encodeURIComponent(`/lojas/${slug}`)}`);
  });
}

export async function aceitarComConta(codigo: string): Promise<Resultado> {
  return executar(async () => {
    const usuario = await exigirUsuario();
    const slug = await aceitarConviteLogado(codigo, usuario.id);
    redirect(`/lojas/${slug}`);
  });
}
````

`apps/painel/app/seguranca/page.tsx`:

````tsx
import Link from "next/link";
import { exigirUsuario } from "@/lib/sessao";
import { Aviso, Cartao } from "../_componentes/ui";
import { AtivarDuasEtapas } from "./ativar";

export default async function Seguranca() {
  const usuario = await exigirUsuario({ semDuasEtapas: true });
  return (
    <Cartao titulo="Verificação em duas etapas">
      {usuario.duasEtapas ? (
        <>
          <Aviso tipo="ok">Está ligada na sua conta.</Aviso>
          <Link href="/lojas" className="text-sm underline">
            Ver minhas lojas
          </Link>
        </>
      ) : (
        <>
          <p className="mb-4 text-sm text-slate-600">
            Além da senha, o painel pede um código de um aplicativo autenticador no celular.
            {usuario.acessoGeral && " Seu acesso alcança todas as lojas, então ela é obrigatória."}
          </p>
          <AtivarDuasEtapas />
        </>
      )}
    </Cartao>
  );
}
````

`apps/painel/app/seguranca/ativar.tsx`:

````tsx
"use client";

import QRCode from "qrcode";
import { useState, type FormEvent } from "react";
import { loginCliente, mensagemDeErro } from "@/lib/login-cliente";
import { Aviso, Botao, Campo } from "../_componentes/ui";

type Dados = { qr: string; segredo: string; reservas: string[] };

export function AtivarDuasEtapas() {
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function iniciar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("senha"));
    setErro("");
    setEnviando(true);
    const { data, error } = await loginCliente.twoFactor.enable({ password });
    if (error || !data || !("totpURI" in data)) {
      setErro(mensagemDeErro(error));
    } else {
      setDados({
        qr: await QRCode.toDataURL(data.totpURI, { width: 220, margin: 1 }),
        segredo: new URL(data.totpURI).searchParams.get("secret") ?? "",
        reservas: data.backupCodes,
      });
    }
    setEnviando(false);
  }

  async function confirmar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("codigo")).trim();
    setErro("");
    setEnviando(true);
    const { error } = await loginCliente.twoFactor.verifyTotp({ code });
    if (error) {
      setErro(error.status === 429 ? mensagemDeErro(error) : "Código incorreto. Confira e tente de novo.");
      setEnviando(false);
      return;
    }
    window.location.assign("/lojas");
  }

  if (!dados) {
    return (
      <form key="senha" method="post" onSubmit={iniciar}>
        <Campo rotulo="Confirme sua senha" name="senha" type="password" autoComplete="current-password" required />
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
        <Botao type="submit" disabled={enviando}>
          Continuar
        </Botao>
      </form>
    );
  }
  return (
    <form key="codigo" method="post" onSubmit={confirmar}>
      <p className="mb-2 text-sm">1. Leia o QR Code no aplicativo autenticador.</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- imagem gerada no navegador */}
      <img src={dados.qr} alt="QR Code para o aplicativo autenticador" width={220} height={220} className="mb-2" />
      <p className="mb-4 break-all text-xs text-slate-500">Ou digite esta chave: {dados.segredo}</p>
      <p className="mb-2 text-sm">2. Guarde estes códigos de reserva. Eles não aparecem de novo.</p>
      <ul className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-slate-50 p-3 font-mono text-sm">
        {dados.reservas.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <Campo rotulo="3. Digite o código que aparece no aplicativo" name="codigo" inputMode="numeric" autoComplete="one-time-code" required />
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <Botao type="submit" disabled={enviando}>
        Ligar
      </Botao>
    </form>
  );
}
````

- [ ] **Step 5: Conferir os tipos**

Run: `pnpm --filter painel exec next typegen`
Run: `pnpm --filter painel typecheck`
Expected: sem erros.

- [ ] **Step 6: Commit**

```bash
git add apps/painel pnpm-lock.yaml
git commit -m "feat(painel): entrada, convite, senha e verificação em duas etapas

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 5: Telas de lojas e configurações

**Files:**
- Create: `apps/painel/app/loja-suspensa/page.tsx`
- Create: `apps/painel/app/lojas/page.tsx`
- Create: `apps/painel/app/lojas/nova/page.tsx`
- Create: `apps/painel/app/lojas/nova/actions.ts`
- Create: `apps/painel/app/lojas/[slug]/layout.tsx`
- Create: `apps/painel/app/lojas/[slug]/page.tsx`
- Create: `apps/painel/app/lojas/[slug]/configuracoes/page.tsx`
- Create: `apps/painel/app/lojas/[slug]/configuracoes/actions.ts`
- Create: `apps/painel/testes/local.mts`
- Test: `apps/painel/testes/fumaca.mts`

**Interfaces:**
- Consumes: `exigirUsuario`, `exigirAcessoGeral`, `exigirAcesso`, `executar`, `texto`, `FormAcao` (Task 4) e as funções da Task 2.
- Produces: rotas `/lojas`, `/lojas/nova`, `/lojas/[slug]`, `/lojas/[slug]/configuracoes`; comandos `fumaca` e `local`.

- [ ] **Step 1: Escrever o teste de fumaça**

`apps/painel/testes/fumaca.mts`:

````ts
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { base32 } from "@better-auth/utils/base32";
import { createOTP } from "@better-auth/utils/otp";
import { fecharConexoes } from "../../../packages/plataforma/src/conexao";
import { alterarSituacao } from "../../../packages/plataforma/src/lojas";
import { cenario, SENHA } from "../../../packages/plataforma/testes/apoio";
import iniciarPostgres from "../../../packages/plataforma/testes/postgres";

// Percorre o painel já compilado: tsx testes/fumaca.ts <caminho do server.js>
const PORTA = "4119";
const ORIGEM = `http://localhost:${PORTA}`;
const servidorJs = process.argv[2];
assert(servidorJs, "Informe o caminho do server.js compilado.");

const pararPostgres = await iniciarPostgres();
const servidor = spawn(process.execPath, [servidorJs], {
  env: { ...process.env, PAINEL_URL: ORIGEM, PAINEL_SEGREDO: "segredo-so-para-o-teste-de-fumaca-0123456789", PORT: PORTA, HOSTNAME: "127.0.0.1" },
  stdio: ["ignore", "ignore", "inherit"],
});

let ip = 0;
async function abrir(caminho: string, cookie = "") {
  const r = await fetch(`http://127.0.0.1:${PORTA}${caminho}`, { headers: { cookie }, redirect: "manual" });
  await r.text();
  return r.status === 307 ? `307 ${r.headers.get("location")}` : String(r.status);
}
async function api(caminho: string, corpo: unknown, cookie = "") {
  ip += 1;
  const r = await fetch(`http://127.0.0.1:${PORTA}/api/auth${caminho}`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: ORIGEM, cookie, "cf-connecting-ip": `10.1.1.${ip}` },
    body: JSON.stringify(corpo),
  });
  assert.equal(r.status, 200, `${caminho} respondeu ${r.status}`);
  return { corpo: await r.json(), cookie: r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ") };
}
async function esperarServidor() {
  for (let i = 0; i < 100; i++) {
    const ok = await abrir("/api/saude").then((s) => s === "200", () => false);
    if (ok) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("O painel não respondeu em /api/saude.");
}

let falha: unknown;
try {
  const [a, b] = [await cenario(), await cenario()];
  await esperarServidor();

  assert.equal(await abrir("/entrar"), "200");
  assert.equal(await abrir("/lojas"), "307 /entrar");
  assert.equal(await abrir(`/lojas/${a.slug}`), "307 /entrar");

  const dono = (await api("/sign-in/email", { email: a.donoEmail, password: SENHA })).cookie;
  assert.equal(await abrir("/lojas", dono), `307 /lojas/${a.slug}`);
  assert.equal(await abrir(`/lojas/${a.slug}`, dono), "200");
  assert.equal(await abrir(`/lojas/${a.slug}/configuracoes`, dono), "200");
  assert.equal(await abrir(`/lojas/${b.slug}`, dono), "404");
  assert.equal(await abrir("/lojas/nova", dono), "404");

  const geral = (await api("/sign-in/email", { email: a.geralEmail, password: SENHA })).cookie;
  assert.equal(await abrir("/lojas", geral), "307 /seguranca");
  const { totpURI } = (await api("/two-factor/enable", { password: SENHA }, geral)).corpo;
  const segredo = new TextDecoder().decode(base32.decode(new URL(totpURI).searchParams.get("secret")!));
  const code = await createOTP(segredo, { digits: 6, period: 30 }).totp();
  const geral2 = (await api("/two-factor/verify-totp", { code }, geral)).cookie || geral;
  assert.equal(await abrir("/lojas", geral2), "200");
  assert.equal(await abrir(`/lojas/${b.slug}/configuracoes`, geral2), "200");

  await alterarSituacao(a.geral, "suspensa");
  assert.equal(await abrir(`/lojas/${a.slug}`, dono), "307 /loja-suspensa");
  assert.equal(await abrir(`/lojas/${a.slug}`, geral2), "200");
  console.log("Fumaça: tudo certo.");
} catch (erro) {
  falha = erro;
  console.error(erro);
} finally {
  servidor.kill();
  await fecharConexoes();
  await pararPostgres();
}
process.exit(falha ? 1 : 0);
````

- [ ] **Step 2: Ver o teste falhar**

Run: `pnpm --filter painel build`
Run: `pnpm --filter painel fumaca`
Expected: FAIL, `/lojas` responde 404 em vez de redirecionar.

Se o build falhar no Windows com `EPERM ... symlink`, é a cópia da versão `standalone` pedindo permissão para criar atalhos. Ligue o Modo de Desenvolvedor do Windows ou rode este passo no GitHub Actions (Task 6). Não mude `output` para contornar.

- [ ] **Step 3: Criar as telas**

`apps/painel/app/loja-suspensa/page.tsx`:

````tsx
import Link from "next/link";
import { Cartao } from "../_componentes/ui";

export default function LojaSuspensa() {
  return (
    <Cartao titulo="Loja suspensa">
      <p className="mb-4 text-sm text-slate-600">O acesso a esta loja está suspenso. Fale com o administrador do painel.</p>
      <Link href="/lojas?todas=1" className="text-sm underline">
        Ver minhas lojas
      </Link>
    </Cartao>
  );
}
````

`apps/painel/app/lojas/page.tsx`:

````tsx
import Link from "next/link";
import { redirect } from "next/navigation";
import { listarLojas } from "@mypet/plataforma/acesso";
import { exigirUsuario } from "@/lib/sessao";
import { Sair } from "../_componentes/sair";

export default async function Lojas({ searchParams }: PageProps<"/lojas">) {
  const usuario = await exigirUsuario();
  const lojas = await listarLojas(usuario.id);
  const { todas } = await searchParams;
  if (lojas.length === 1 && !usuario.acessoGeral && !todas) redirect(`/lojas/${lojas[0].slug}`);
  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Lojas</h1>
        <Sair />
      </div>
      {lojas.length === 0 && <p className="mb-6 text-sm text-slate-600">Nenhuma loja por aqui ainda.</p>}
      <ul className="mb-6 space-y-3">
        {lojas.map((l) => (
          <li key={l.id}>
            <Link href={`/lojas/${l.slug}`} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4">
              <span className="font-semibold">{l.nome}</span>
              <span className="text-sm text-slate-500">{l.situacao === "suspensa" ? "Suspensa" : l.slug}</span>
            </Link>
          </li>
        ))}
      </ul>
      {usuario.acessoGeral && (
        <Link href="/lojas/nova" className="inline-flex min-h-11 items-center rounded-lg bg-slate-800 px-4 text-sm font-semibold text-white">
          Nova loja
        </Link>
      )}
    </main>
  );
}
````

`apps/painel/app/lojas/nova/page.tsx`:

````tsx
import { exigirAcessoGeral } from "@/lib/sessao";
import { FormAcao } from "../../_componentes/form-acao";
import { Campo, Cartao } from "../../_componentes/ui";
import { criar } from "./actions";

export default async function NovaLoja() {
  await exigirAcessoGeral();
  return (
    <Cartao titulo="Nova loja">
      <FormAcao acao={criar} botao="Criar loja">
        <Campo rotulo="Nome" name="nome" required maxLength={80} />
        <Campo rotulo="Identificador" name="slug" required maxLength={40} dica="Letras minúsculas, números e hífen. Não muda depois." />
        <Campo rotulo="Domínio" name="dominio" required dica="Sem https://. Exemplo: www.loja.com.br" />
        <Campo rotulo="E-mail do dono" name="email" type="email" required />
      </FormAcao>
    </Cartao>
  );
}
````

`apps/painel/app/lojas/nova/actions.ts`:

````ts
"use server";

import { criarLoja } from "@mypet/plataforma/lojas";
import { executar, texto, type Resultado } from "@/lib/acao";
import { enviarConvite } from "@/lib/email";
import { urlDoPainel } from "@/lib/login";
import { exigirAcessoGeral } from "@/lib/sessao";

export async function criar(_: Resultado, dados: FormData): Promise<Resultado> {
  return executar(async () => {
    const usuario = await exigirAcessoGeral();
    const email = texto(dados, "email");
    const { loja, codigoConvite } = await criarLoja(usuario.id, {
      nome: texto(dados, "nome"),
      slug: texto(dados, "slug"),
      dominio: texto(dados, "dominio"),
      emailDono: email,
    });
    const link = `${urlDoPainel()}/convite/${codigoConvite}`;
    const enviado = await enviarConvite(email, loja.nome, link);
    return { ok: enviado ? "Loja criada e convite enviado ao dono." : "Loja criada. Copie o convite e mande ao dono.", link };
  });
}
````

`apps/painel/app/lojas/[slug]/layout.tsx`:

````tsx
import Link from "next/link";
import { pode } from "@mypet/plataforma/permissoes";
import { exigirAcesso } from "@/lib/sessao";
import { Sair } from "../../_componentes/sair";

export default async function LayoutDaLoja({ children, params }: LayoutProps<"/lojas/[slug]">) {
  const { slug } = await params;
  const acesso = await exigirAcesso(slug);
  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2">
          <Link href={`/lojas/${slug}`} className="flex min-h-11 items-center font-bold">
            {acesso.loja.nome}
          </Link>
          <nav aria-label="Menu da loja" className="flex flex-1 flex-wrap items-center gap-4 text-sm">
            {pode(acesso.papel, "loja.renomear") && (
              <Link href={`/lojas/${slug}/configuracoes`} className="flex min-h-11 items-center">
                Configurações
              </Link>
            )}
            <Link href="/lojas?todas=1" className="flex min-h-11 items-center">
              Trocar de loja
            </Link>
            <Link href="/seguranca" className="flex min-h-11 items-center">
              Segurança
            </Link>
          </nav>
          <Sair />
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8">{children}</main>
    </>
  );
}
````

`apps/painel/app/lojas/[slug]/page.tsx`:

````tsx
import { dominiosDaLoja } from "@mypet/plataforma/lojas";
import { exigirAcesso } from "@/lib/sessao";

export default async function InicioDaLoja({ params }: PageProps<"/lojas/[slug]">) {
  const { loja } = await exigirAcesso((await params).slug);
  const dominios = await dominiosDaLoja(loja.id);
  return (
    <>
      <h1 className="mb-2 text-2xl font-bold">{loja.nome}</h1>
      {loja.situacao === "suspensa" && <p className="mb-4 text-sm font-semibold text-red-700">Loja suspensa</p>}
      <h2 className="mt-6 mb-2 font-semibold">Domínios</h2>
      <ul className="text-sm text-slate-700">
        {dominios.map((d) => (
          <li key={d.dominio}>
            {d.dominio}
            {d.principal && " (principal)"}
          </li>
        ))}
      </ul>
    </>
  );
}
````

`apps/painel/app/lojas/[slug]/configuracoes/page.tsx`:

````tsx
import { notFound } from "next/navigation";
import { dominiosDaLoja } from "@mypet/plataforma/lojas";
import { listarMembros } from "@mypet/plataforma/membros";
import { pode } from "@mypet/plataforma/permissoes";
import { exigirAcesso } from "@/lib/sessao";
import { FormAcao } from "../../../_componentes/form-acao";
import { Campo } from "../../../_componentes/ui";
import { convidar, mudarPapel, mudarSituacaoDaLoja, mudarUsuario, novaSenha, remover, renomear, salvarDominios } from "./actions";

const SECAO = "mb-6 rounded-xl border border-slate-200 bg-white p-4 sm:p-6";

export default async function Configuracoes({ params }: PageProps<"/lojas/[slug]/configuracoes">) {
  const { slug } = await params;
  const acesso = await exigirAcesso(slug);
  if (!pode(acesso.papel, "loja.renomear")) notFound();
  const [membros, dominios] = await Promise.all([listarMembros(acesso), dominiosDaLoja(acesso.loja.id)]);
  const geral = pode(acesso.papel, "usuario.desativar");
  const suspensa = acesso.loja.situacao === "suspensa";

  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">Configurações</h1>

      <section className={SECAO}>
        <h2 className="mb-4 font-semibold">Nome da loja</h2>
        <FormAcao acao={renomear.bind(null, slug)} botao="Salvar nome">
          <Campo rotulo="Nome" name="nome" defaultValue={acesso.loja.nome} required maxLength={80} />
        </FormAcao>
      </section>

      <section className={SECAO}>
        <h2 className="mb-4 font-semibold">Usuários</h2>
        <ul className="mb-6 divide-y divide-slate-200">
          {membros.map((m) => (
            <li key={m.usuarioId} className="py-4">
              <p className="font-medium">{m.nome}</p>
              <p className="mb-3 text-sm text-slate-500">
                {m.email} · {m.papel === "dono" ? "Dono" : "Operador"}
                {m.situacao === "inativo" && " · Desativado"}
              </p>
              <div className="flex flex-wrap gap-2">
                <FormAcao
                  acao={mudarPapel.bind(null, slug, m.usuarioId, m.papel === "dono" ? "operador" : "dono")}
                  botao={m.papel === "dono" ? "Tornar operador" : "Tornar dono"}
                  secundario
                />
                <FormAcao acao={remover.bind(null, slug, m.usuarioId)} botao="Remover da loja" secundario confirmar={`Remover ${m.nome} desta loja?`} />
                {geral && (
                  <>
                    <FormAcao acao={novaSenha.bind(null, slug, m.usuarioId)} botao="Gerar link de senha" secundario />
                    <FormAcao
                      acao={mudarUsuario.bind(null, slug, m.usuarioId, m.situacao === "ativo" ? "inativo" : "ativo")}
                      botao={m.situacao === "ativo" ? "Desativar" : "Reativar"}
                      secundario
                      confirmar={m.situacao === "ativo" ? `Desativar ${m.nome} em todas as lojas?` : undefined}
                    />
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
        <h3 className="mb-3 text-sm font-semibold">Convidar</h3>
        <FormAcao acao={convidar.bind(null, slug)} botao="Criar convite">
          <Campo rotulo="E-mail" name="email" type="email" required />
          <label htmlFor="papel" className="mb-1 block text-sm font-medium text-slate-700">
            Perfil
          </label>
          <select id="papel" name="papel" defaultValue="operador" className="mb-4 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base sm:text-sm">
            <option value="operador">Operador</option>
            <option value="dono">Dono</option>
          </select>
        </FormAcao>
      </section>

      {pode(acesso.papel, "loja.dominios") && (
        <section className={SECAO}>
          <h2 className="mb-4 font-semibold">Domínios</h2>
          <FormAcao acao={salvarDominios.bind(null, slug)} botao="Salvar domínios">
            <label htmlFor="dominios" className="mb-1 block text-sm font-medium text-slate-700">
              Um por linha; o primeiro é o principal
            </label>
            <textarea
              id="dominios"
              name="dominios"
              rows={3}
              defaultValue={dominios.map((d) => d.dominio).join("\n")}
              className="mb-4 w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
            />
          </FormAcao>
        </section>
      )}

      {pode(acesso.papel, "loja.suspender") && (
        <section className={SECAO}>
          <h2 className="mb-4 font-semibold">Situação</h2>
          <FormAcao
            acao={mudarSituacaoDaLoja.bind(null, slug, suspensa ? "ativa" : "suspensa")}
            botao={suspensa ? "Reativar loja" : "Suspender loja"}
            secundario
            confirmar={suspensa ? undefined : "Suspender? Donos e operadores perdem o acesso ao painel."}
          />
        </section>
      )}
    </>
  );
}
````

`apps/painel/app/lojas/[slug]/configuracoes/actions.ts`:

````ts
"use server";

import { revalidatePath } from "next/cache";
import { criarConvite } from "@mypet/plataforma/convites";
import { alterarSituacao, definirDominios, renomearLoja } from "@mypet/plataforma/lojas";
import { alterarPapel, removerMembro } from "@mypet/plataforma/membros";
import type { Papel } from "@mypet/plataforma/permissoes";
import { criarRedefinicaoDeSenha, definirSituacaoDoUsuario } from "@mypet/plataforma/usuarios";
import { executar, texto, type Resultado } from "@/lib/acao";
import { enviarConvite } from "@/lib/email";
import { urlDoPainel } from "@/lib/login";
import { exigirAcesso } from "@/lib/sessao";

// Os argumentos vêm do navegador: o acesso é conferido aqui e a permissão, dentro de cada função.
function atualizar(slug: string) {
  revalidatePath(`/lojas/${slug}`, "layout");
}

export async function renomear(slug: string, _: Resultado, dados: FormData): Promise<Resultado> {
  return executar(async () => {
    await renomearLoja(await exigirAcesso(slug), texto(dados, "nome"));
    atualizar(slug);
    return { ok: "Nome salvo." };
  });
}

export async function convidar(slug: string, _: Resultado, dados: FormData): Promise<Resultado> {
  return executar(async () => {
    const acesso = await exigirAcesso(slug);
    const email = texto(dados, "email");
    const codigo = await criarConvite(acesso, { email, papel: texto(dados, "papel") });
    const link = `${urlDoPainel()}/convite/${codigo}`;
    const enviado = await enviarConvite(email, acesso.loja.nome, link);
    return { ok: enviado ? "Convite enviado." : "Convite criado. Copie o link e mande para a pessoa.", link };
  });
}

export async function mudarPapel(slug: string, usuarioId: string, papel: Papel): Promise<Resultado> {
  return executar(async () => {
    await alterarPapel(await exigirAcesso(slug), usuarioId, papel);
    atualizar(slug);
    return { ok: "Perfil alterado." };
  });
}

export async function remover(slug: string, usuarioId: string): Promise<Resultado> {
  return executar(async () => {
    await removerMembro(await exigirAcesso(slug), usuarioId);
    atualizar(slug);
    return { ok: "Acesso removido." };
  });
}

export async function mudarUsuario(slug: string, usuarioId: string, situacao: "ativo" | "inativo"): Promise<Resultado> {
  return executar(async () => {
    await definirSituacaoDoUsuario(await exigirAcesso(slug), usuarioId, situacao === "ativo" ? "ativo" : "inativo");
    atualizar(slug);
    return { ok: situacao === "ativo" ? "Usuário reativado." : "Usuário desativado." };
  });
}

export async function novaSenha(slug: string, usuarioId: string): Promise<Resultado> {
  return executar(async () => {
    const token = await criarRedefinicaoDeSenha(await exigirAcesso(slug), usuarioId);
    return { ok: "Copie o link. Ele vale por 1 hora.", link: `${urlDoPainel()}/redefinir-senha?token=${token}` };
  });
}

export async function salvarDominios(slug: string, _: Resultado, dados: FormData): Promise<Resultado> {
  return executar(async () => {
    const lista = texto(dados, "dominios").split(/\s+/).filter(Boolean);
    await definirDominios(await exigirAcesso(slug), lista);
    atualizar(slug);
    return { ok: "Domínios salvos." };
  });
}

export async function mudarSituacaoDaLoja(slug: string, situacao: "ativa" | "suspensa"): Promise<Resultado> {
  return executar(async () => {
    await alterarSituacao(await exigirAcesso(slug), situacao === "ativa" ? "ativa" : "suspensa");
    atualizar(slug);
    return { ok: situacao === "ativa" ? "Loja reativada." : "Loja suspensa." };
  });
}
````

- [ ] **Step 4: Ver o teste passar**

Run: `pnpm --filter painel build`
Expected: rotas listadas, sem exigir variáveis de ambiente.

Run: `pnpm --filter painel fumaca`
Expected: `Fumaça: tudo certo.`

- [ ] **Step 5: Criar o modo local**

`apps/painel/testes/local.mts`:

````ts
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { renomearLoja } from "../../../packages/plataforma/src/lojas";
import { cenario, SENHA } from "../../../packages/plataforma/testes/apoio";
import iniciarPostgres from "../../../packages/plataforma/testes/postgres";

// Painel no computador, com banco temporário e duas lojas de exemplo. Os dados somem ao fechar.
const pararPostgres = await iniciarPostgres();
const [a, b] = [await cenario(), await cenario()];
await renomearLoja(a.geral, "Distribuidora Pet Shop");
await renomearLoja(b.geral, "Outra loja");
console.log(`\nSenha de todos: ${SENHA}\nAcesso geral: ${a.geralEmail}\nDono de "Distribuidora Pet Shop": ${a.donoEmail}\nDono de "Outra loja": ${b.donoEmail}\n`);

const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const servidor = spawn(process.execPath, [next, "dev", "-p", "4110"], {
  cwd: fileURLToPath(new URL("..", import.meta.url)),
  env: { ...process.env, PAINEL_URL: "http://localhost:4110", PAINEL_SEGREDO: randomBytes(32).toString("hex") },
  stdio: "inherit",
});
process.on("SIGINT", () => servidor.kill());
servidor.on("exit", async () => {
  await pararPostgres();
  process.exit(0);
});
````

Run: `pnpm --filter painel local`
Expected: mostra a senha e os e-mails de teste e abre em http://localhost:4110. A primeira página demora, porque é compilada na hora.

- [ ] **Step 6: Conferir no navegador, em 1280 px e 390 px**

1. O acesso geral entra, é levado a ligar as duas etapas, lê o QR Code e chega às lojas.
2. Cria uma loja, copia o convite e o abre em uma janela anônima; o dono cria a senha e entra.
3. O dono muda o nome da loja e convida um operador; o operador não vê "Configurações".
4. O dono digita o endereço da outra loja e recebe "Página não encontrada".
5. O acesso geral suspende a loja; o dono vê "Loja suspensa".
6. Nada transborda em 390 px, e o formulário inteiro funciona só com o teclado.

- [ ] **Step 7: Commit**

```bash
git add apps/painel
git commit -m "feat(painel): lojas, usuários, domínios e situação da loja

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 6: Comandos da raiz, documentação e GitHub Actions

**Files:**
- Modify: `package.json`
- Modify: `README.md` (tabela de portas)
- Create: `.github/workflows/plataforma.yml`

**Interfaces:**
- Consumes: comandos das Tasks 1 a 5.
- Produces: `pnpm dev:painel` e a verificação automática.

- [ ] **Step 1: Acrescentar os comandos**

Em `package.json`, em `scripts`:

```json
"dev:painel": "pnpm --filter painel local",
```

No fim do comando `test`, acrescente ` && pnpm --filter @mypet/plataforma test && pnpm --filter painel test`.

Em `README.md`, depois da linha `| buzzpet | 4108 |`:

```markdown
| painel | 4110 |
```

- [ ] **Step 2: Criar a verificação automática**

`.github/workflows/plataforma.yml`:

````yaml
name: Plataforma

on:
  push:
    branches: [main]
    paths:
      - "packages/plataforma/**"
      - "apps/painel/**"
      - "pnpm-lock.yaml"
      - ".github/workflows/plataforma.yml"
  pull_request:
    paths:
      - "packages/plataforma/**"
      - "apps/painel/**"
      - "pnpm-lock.yaml"
      - ".github/workflows/plataforma.yml"

permissions:
  contents: read

jobs:
  verificar:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with:
          version: 11.8.0
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm exec eslint packages/plataforma apps/painel
      - run: pnpm --filter @mypet/plataforma typecheck
      - run: pnpm --filter @mypet/plataforma test
      - run: pnpm --filter painel test
      - run: pnpm --filter painel build
      - run: pnpm --filter painel typecheck
      - run: pnpm --filter painel fumaca
````

- [ ] **Step 3: Rodar a verificação inteira no computador**

Run: `pnpm exec eslint packages/plataforma apps/painel`
Expected: 0 erros.

Run: `pnpm test`
Expected: PASS em todos os pacotes. Se algo fora de `plataforma` e `painel` falhar, compare com o commit anterior à Task 1 e registre; não corrija aqui.

- [ ] **Step 4: Commit**

```bash
git add package.json README.md .github/workflows/plataforma.yml
git commit -m "ci(plataforma): testes, build e fumaça do painel

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

- [ ] **Step 5: Pedir autorização para o push**

A `main` local tem commits de outras frentes que iriam juntos. Liste-os para o Fábio e espere o ok. Depois do push, confira a execução com `gh run list --workflow plataforma.yml --limit 1`.

- [ ] **Step 6: Atualizar a frente**

Em `C:\Users\My Pet\OneDrive\Documentos\Obsidian Vault\Frentes\mypet-landing\Plataforma de lojas própria (saída da MKX).md`: marcar a etapa 2, registrar os commits e apontar o plano da VPS como próximo passo.

---

## Cobertura da spec (etapa 2)

| Requisito | Tarefa |
|---|---|
| Tabelas, RLS forçada e três usuários de banco | 1 |
| Separação entre lojas e varredura das tabelas com `loja_id` | 2 |
| Permissões, último dono, convites, auditoria, desativação imediata | 2 |
| Login, duas etapas, limites por IP e e-mail, redefinição de senha | 3 |
| Primeiro acesso geral por comando | 3 |
| Telas 1 a 5, 404 para loja sem vínculo, loja suspensa | 4 e 5 |
| `/api/saude`, mensagens de erro e logs sem dados sensíveis | 4 |
| Funcionamento sem SMTP, com link para copiar | 4 e 5 |
| Testes no GitHub Actions | 6 |

**Ficam para o plano da VPS:** criar a loja `buzzpet` com o nome "Distribuidora Pet Shop", entrar em `painel.buzzpet.com.br`, publicação, backup e restauração.
