import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { twoFactor } from "better-auth/plugins";
import { registrar } from "./auditoria";
import { comAutenticacao, poolAuth } from "./conexao";
import { SENHA_MAXIMA, SENHA_MINIMA } from "./convites";
import { regrasDeEntrada } from "./regras-de-entrada";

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
    // O painel não usa. Vale para o handler HTTP, não para chamadas por login.api.
    disabledPaths: ["/update-user", "/change-email", "/change-password", "/delete-user", "/delete-user/callback"],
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
      maxPasswordLength: SENHA_MAXIMA,
      revokeSessionsOnPasswordReset: true,
      onPasswordReset: async ({ user }) => {
        await comAutenticacao((db) => registrar(db, { lojaId: null, usuarioId: user.id, acao: "usuario.senha_redefinida" }));
      },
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
            if (!ativo) {
              throw new APIError("UNAUTHORIZED", { message: "Invalid email or password", code: "INVALID_EMAIL_OR_PASSWORD" });
            }
          },
        },
      },
    },
    // trustDeviceMaxAge 0: nenhum aparelho fica dispensado do segundo fator. A ordem dos plugins importa.
    plugins: [twoFactor({ issuer: "Painel da loja", trustDeviceMaxAge: 0 }), regrasDeEntrada()],
  });
}

export type Login = ReturnType<typeof criarLogin>;
