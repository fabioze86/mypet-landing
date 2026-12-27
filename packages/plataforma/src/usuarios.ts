import { randomBytes } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import type { Acesso } from "./acesso";
import { registrar } from "./auditoria";
import { comAutenticacao, type Consulta } from "./conexao";
import { Email, inserirUsuario, Senha, validar } from "./convites";
import { ErroDeUso, exigir } from "./permissoes";

const Entrada = z.object({
  nome: z.string().trim().min(2, "Informe o nome."),
  email: Email,
  senha: Senha,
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

/** Grava o token que abre /redefinir-senha?token=, válido por 1 hora. */
async function gravarRedefinicao(db: Consulta, usuarioId: string): Promise<string> {
  const token = randomBytes(24).toString("base64url");
  await db.query(
    `insert into autenticacao."verification" ("identifier", "value", "expiresAt")
     values ($1, $2, now() + interval '1 hour')`,
    [`reset-password:${token}`, usuarioId],
  );
  return token;
}

/** Para quando não há SMTP: devolve o código que abre /redefinir-senha?token=. Vale 1 hora. */
export async function criarRedefinicaoDeSenha(acesso: Acesso, usuarioId: string): Promise<string> {
  return comAutenticacao(async (db) => {
    await exigirAlvo(db, acesso, usuarioId);
    const token = await gravarRedefinicao(db, usuarioId);
    await registrar(db, { lojaId: acesso.loja.id, usuarioId: acesso.usuarioId, acao: "usuario.redefinicao_criada", alvo: usuarioId });
    return token;
  });
}

/**
 * Reativa a conta e devolve o código de redefinição, mesmo de quem já não tem vínculo com loja.
 * Só para o comando de linha, na VPS. Não pode ser exposta no painel: não confere permissão
 * e alcança qualquer conta, inclusive de acesso geral.
 */
export async function recuperarAcesso(email: string): Promise<string> {
  const normalizado = validar(Email, email);
  return comAutenticacao(async (db) => {
    const { rows } = await db.query<{ id: string }>(
      'update autenticacao."user" set "situacao" = \'ativo\', "updatedAt" = now() where "email" = $1 returning "id"',
      [normalizado],
    );
    if (!rows[0]) throw new ErroDeUso("Não existe conta com esse e-mail.");
    const token = await gravarRedefinicao(db, rows[0].id);
    await registrar(db, { lojaId: null, usuarioId: rows[0].id, acao: "usuario.acesso_recuperado", alvo: normalizado });
    return token;
  });
}
