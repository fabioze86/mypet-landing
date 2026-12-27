import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { registrar } from "./auditoria";
import { comAutenticacao } from "./conexao";

/** Como o pedido chegou, antes de o endpoint criar ou trocar a sessão. */
type Antes = { usuarioId: string; duasEtapas: boolean } | null;

const eSegundoFator = (caminho: string | undefined) => caminho?.startsWith("/two-factor/verify-") ?? false;
const eDesligar = (caminho: string | undefined) => caminho === "/two-factor/disable";

const auditar = (usuarioId: string, acao: string) =>
  comAutenticacao((db) => registrar(db, { lojaId: null, usuarioId, acao }));

/**
 * Regras das duas etapas e registro da entrada. Precisa vir depois de twoFactor na lista de plugins:
 * quando falta o segundo fator, ele apaga a sessão provisória antes de este olhar.
 */
export function regrasDeEntrada() {
  return {
    id: "regras-de-entrada",
    hooks: {
      before: [
        {
          matcher: (ctx) => eSegundoFator(ctx.path) || eDesligar(ctx.path),
          handler: createAuthMiddleware(async (ctx) => {
            if (eSegundoFator(ctx.path) && ctx.body?.trustDevice) {
              throw new APIError("BAD_REQUEST", { message: "Confiar neste aparelho não é permitido." });
            }
            const sessao = await getSessionFromCtx(ctx, { disableRefresh: true });
            if (eDesligar(ctx.path) && sessao?.user.acessoGeral) {
              throw new APIError("FORBIDDEN", { message: "O acesso geral não pode desligar as duas etapas." });
            }
            const antes: Antes = sessao && { usuarioId: sessao.user.id, duasEtapas: !!sessao.user.twoFactorEnabled };
            return { context: { context: { antes } } };
          }),
        },
      ],
      after: [
        {
          matcher: (ctx) => ctx.path === "/sign-in/email" || eSegundoFator(ctx.path) || eDesligar(ctx.path),
          handler: createAuthMiddleware(async (ctx) => {
            const antes = (ctx.context as { antes?: Antes }).antes;
            if (eDesligar(ctx.path)) {
              const desligou = (ctx.context.returned as { status?: unknown } | undefined)?.status === true;
              if (desligou && antes?.duasEtapas) await auditar(antes.usuarioId, "usuario.duas_etapas_desligadas");
              return;
            }
            const nova = ctx.context.newSession;
            if (!nova) return;
            // Segundo fator com sessão já aberta é cadastro ou conferência, não entrada.
            if (eSegundoFator(ctx.path) && antes) {
              if (!antes.duasEtapas && nova.user.twoFactorEnabled) await auditar(antes.usuarioId, "usuario.duas_etapas_ligadas");
              return;
            }
            await comAutenticacao(async (db) => {
              await db.query("delete from autenticacao.tentativas_login where email = $1", [nova.user.email]);
              await registrar(db, { lojaId: null, usuarioId: nova.user.id, acao: "login.sessao_criada" });
            });
          }),
        },
      ],
    },
  } satisfies BetterAuthPlugin;
}
