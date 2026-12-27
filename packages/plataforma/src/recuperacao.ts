import { registrar } from "./auditoria";
import { comAutenticacao } from "./conexao";
import { Email, validar } from "./convites";
import { ErroDeUso } from "./permissoes";
import { gravarRedefinicao } from "./redefinicao";

/**
 * Reativa a conta, encerra as sessões abertas e devolve o código de redefinição, mesmo de quem já não tem vínculo com loja.
 * Só para o comando de linha, na VPS. Este módulo fica fora de `exports` para o painel não poder
 * importá-lo: não confere permissão e alcança qualquer conta, inclusive de acesso geral.
 */
export async function recuperarAcesso(email: string, opcoes: { desligarDuasEtapas?: boolean } = {}): Promise<string> {
  const normalizado = validar(Email, email);
  return comAutenticacao(async (db) => {
    const { rows } = await db.query<{ id: string }>(
      'update autenticacao."user" set "situacao" = \'ativo\', "updatedAt" = now() where "email" = $1 returning "id"',
      [normalizado],
    );
    if (!rows[0]) throw new ErroDeUso("Não existe conta com esse e-mail.");
    await db.query('delete from autenticacao."session" where "userId" = $1', [rows[0].id]);
    // Para quem perdeu o celular e os códigos de reserva. O bloqueio por erros sai junto com o cadastro.
    if (opcoes.desligarDuasEtapas) {
      const cadastro = await db.query('delete from autenticacao."twoFactor" where "userId" = $1', [rows[0].id]);
      await db.query('update autenticacao."user" set "twoFactorEnabled" = false where "id" = $1', [rows[0].id]);
      if (cadastro.rowCount) {
        await registrar(db, {
          lojaId: null,
          usuarioId: rows[0].id,
          acao: "usuario.duas_etapas_removidas_na_recuperacao",
          alvo: normalizado,
        });
      }
    }
    // Um link antigo ainda abriria a troca de senha da conta que acabou de ser recuperada.
    await db.query(
      `delete from autenticacao."verification" where "identifier" like 'reset-password:%' and "value" = $1`,
      [rows[0].id],
    );
    const token = await gravarRedefinicao(db, rows[0].id);
    await registrar(db, { lojaId: null, usuarioId: rows[0].id, acao: "usuario.acesso_recuperado", alvo: normalizado });
    return token;
  });
}
