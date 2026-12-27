import { randomBytes } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { registrar } from "./auditoria";
import { comAutenticacao } from "./conexao";
import { Email, validar } from "./convites";
import { ErroDeUso } from "./permissoes";
import { gravarRedefinicao } from "./redefinicao";

/**
 * Reativa a conta, anula a senha, encerra as sessões abertas e devolve o código de redefinição, mesmo de quem já não tem
 * vínculo com loja.
 * Só para o comando de linha, na VPS. Este módulo fica fora de `exports` para o painel não poder
 * importá-lo: não confere permissão e alcança qualquer conta, inclusive de acesso geral.
 */
export async function recuperarAcesso(
  email: string,
  opcoes: { desligarDuasEtapas?: boolean } = {},
): Promise<{ token: string; desligouDuasEtapas: boolean }> {
  const normalizado = validar(Email, email);
  // Hash de um valor que ninguém conhece: a senha antiga deixa de entrar já, antes de o link ser usado.
  const senhaInutil = await hashPassword(randomBytes(32).toString("base64url"));
  return comAutenticacao(async (db) => {
    const { rows } = await db.query<{ id: string }>(
      'update autenticacao."user" set "situacao" = \'ativo\', "updatedAt" = now() where "email" = $1 returning "id"',
      [normalizado],
    );
    if (!rows[0]) throw new ErroDeUso("Não existe conta com esse e-mail.");
    await db.query('delete from autenticacao."session" where "userId" = $1', [rows[0].id]);
    await db.query(
      `update autenticacao."account" set "password" = $2, "updatedAt" = now() where "userId" = $1 and "providerId" = 'credential'`,
      [rows[0].id, senhaInutil],
    );
    // Tentativas erradas não podem segurar quem acabou de redefinir a senha.
    await db.query("delete from autenticacao.tentativas_login where email = $1", [normalizado]);
    let desligouDuasEtapas = false;
    // Para quem perdeu o celular e os códigos de reserva. O bloqueio por erros sai junto com o cadastro.
    if (opcoes.desligarDuasEtapas) {
      const cadastro = await db.query('delete from autenticacao."twoFactor" where "userId" = $1', [rows[0].id]);
      await db.query('update autenticacao."user" set "twoFactorEnabled" = false where "id" = $1', [rows[0].id]);
      desligouDuasEtapas = Boolean(cadastro.rowCount);
      if (desligouDuasEtapas) {
        await registrar(db, {
          lojaId: null,
          usuarioId: rows[0].id,
          acao: "usuario.duas_etapas_removidas_na_recuperacao",
          alvo: normalizado,
        });
      }
    }
    const token = await gravarRedefinicao(db, rows[0].id);
    await registrar(db, { lojaId: null, usuarioId: rows[0].id, acao: "usuario.acesso_recuperado", alvo: normalizado });
    return { token, desligouDuasEtapas };
  });
}
