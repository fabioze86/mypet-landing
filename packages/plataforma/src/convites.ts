import { createHash, randomBytes } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import type { Acesso } from "./acesso";
import { registrar } from "./auditoria";
import { comAutenticacao, type Consulta } from "./conexao";
import { ErroDeUso, exigir, type Papel } from "./permissoes";

export const SENHA_MINIMA = 12;
export const SENHA_MAXIMA = 128;
export const Email = z.string().trim().toLowerCase().pipe(z.email("Informe um e-mail válido."));
const PapelSchema = z.enum(["dono", "operador"]);
export const Senha = z
  .string()
  .min(SENHA_MINIMA, `A senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`)
  .max(SENHA_MAXIMA, "Senha muito longa.");
const NovoUsuario = z.object({
  nome: z.string().trim().min(2, "Informe seu nome.").max(80, "Nome muito longo."),
  senha: Senha,
});
const INVALIDO = "Convite inválido ou vencido. Peça um novo.";

/**
 * O convite (alias c) só vale se quem o criou continua ativo e é acesso geral ou dono da loja:
 * senão, um dono removido voltaria por um convite que deixou pronto.
 */
const CRIADOR_VALE = `exists (select 1 from autenticacao."user" cr
  where cr."id" = c.criado_por and cr."situacao" = 'ativo'
    and (cr."acessoGeral" or exists (select 1 from public.membros d
          where d.loja_id = c.loja_id and d.usuario_id = cr."id" and d.papel = 'dono')))`;

export function validar<T>(schema: z.ZodType<T>, valor: unknown): T {
  const r = schema.safeParse(valor);
  if (!r.success) throw new ErroDeUso(r.error.issues[0]?.message ?? "Dados inválidos.");
  return r.data;
}

const alvoDoConvite = (email: string, papel: Papel) => `${email} (${papel})`;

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
    `insert into public.convites (loja_id, email, papel, codigo_hash, criado_por, expira_em)
     values ($1, $2, $3, $4, $5, now() + interval '7 days')`,
    [dados.lojaId, dados.email, dados.papel, hashDoCodigo(codigo), dados.usuarioId],
  );
  const alvo = alvoDoConvite(dados.email, dados.papel);
  await registrar(db, { lojaId: dados.lojaId, usuarioId: dados.usuarioId, acao: "convite.criado", alvo });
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

export type ConvitePendente = { id: string; email: string; papel: Papel; expiraEm: Date };

/** Os que ainda podem ser aceitos. */
export async function listarConvites(acesso: Acesso): Promise<ConvitePendente[]> {
  exigir(acesso.papel, "loja.usuarios");
  return comAutenticacao(async (db) => {
    const { rows } = await db.query<ConvitePendente>(
      `select c.id, c.email, c.papel, c.expira_em as "expiraEm" from public.convites c
        where c.loja_id = $1 and c.usado_em is null and c.expira_em > now() and ${CRIADOR_VALE}
        order by c.criado_em`,
      [acesso.loja.id],
    );
    return rows;
  });
}

export async function cancelarConvite(acesso: Acesso, conviteId: string): Promise<void> {
  exigir(acesso.papel, "loja.usuarios");
  const NAO_ENCONTRADO = "Convite não encontrado. Ele pode já ter sido aceito ou cancelado.";
  const id = validar(z.uuid(NAO_ENCONTRADO), conviteId);
  await comAutenticacao(async (db) => {
    const { rows } = await db.query<{ email: string; papel: Papel }>(
      "delete from public.convites where id = $1 and loja_id = $2 and usado_em is null returning email, papel",
      [id, acesso.loja.id],
    );
    if (!rows[0]) throw new ErroDeUso(NAO_ENCONTRADO);
    const alvo = alvoDoConvite(rows[0].email, rows[0].papel);
    await registrar(db, { lojaId: acesso.loja.id, usuarioId: acesso.usuarioId, acao: "convite.cancelado", alvo });
  });
}

export type ConviteAberto = { loja: string; slug: string; email: string; papel: Papel; jaTemConta: boolean };

export async function lerConvite(codigo: string): Promise<ConviteAberto | null> {
  return comAutenticacao(async (db) => {
    const { rows } = await db.query<ConviteAberto>(
      `select l.nome as loja, l.slug, c.email, c.papel,
              exists (select 1 from autenticacao."user" u where u."email" = c.email) as "jaTemConta"
         from public.convites c join public.lojas l on l.id = c.loja_id
        where c.codigo_hash = $1 and c.usado_em is null and c.expira_em > now() and ${CRIADOR_VALE}`,
      [hashDoCodigo(codigo)],
    );
    return rows[0] ?? null;
  });
}

async function consumir(db: Consulta, codigo: string) {
  // Trava a loja (como as mudanças de vínculo) e o criador (como a desativação). Uma perda de acesso em
  // andamento termina antes, e o update abaixo, por ser outro comando, já a enxerga.
  await db.query(
    `select 1 from public.convites c
       join public.lojas l on l.id = c.loja_id
       join autenticacao."user" cr on cr."id" = c.criado_por
      where c.codigo_hash = $1
        for share of l, cr`,
    [hashDoCodigo(codigo)],
  );
  // O update trava a linha: dois cliques no mesmo link não passam os dois.
  const { rows } = await db.query<{ loja_id: string; email: string; papel: Papel; slug: string }>(
    `update public.convites c set usado_em = now()
       from public.lojas l
      where l.id = c.loja_id and c.codigo_hash = $1 and c.usado_em is null and c.expira_em > now() and ${CRIADOR_VALE}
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
  await registrar(db, { lojaId: c.loja_id, usuarioId, acao: "convite.aceito", alvo: alvoDoConvite(c.email, c.papel) });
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
