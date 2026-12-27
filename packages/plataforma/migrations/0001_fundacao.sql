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
  -- O convite só vale enquanto quem o criou puder convidar para a loja.
  criado_por uuid not null references autenticacao."user" ("id") on delete cascade,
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
-- Migration que altera dados afeta 0 linhas por causa da RLS forçada: na mesma transação, use
-- "alter table ... no force row level security", altere e volte com "force". Não crie regra
-- permissiva para plataforma_migracao.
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
