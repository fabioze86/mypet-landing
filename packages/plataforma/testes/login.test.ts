import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { acessoALoja } from "../src/acesso";
import { comAutenticacao, fecharConexoes } from "../src/conexao";
import { aceitarConviteLogado, criarConvite } from "../src/convites";
import { criarLogin, type Login } from "../src/login";
import { removerMembro } from "../src/membros";
import { recuperarAcesso } from "../src/recuperacao";
import { criarRedefinicaoDeSenha, definirSituacaoDoUsuario } from "../src/usuarios";
import { cenario, entrarNaLoja, novoEmail, SENHA } from "./apoio";

const BASE = "http://localhost:4109";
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

describe("recuperação de acesso", () => {
  it("desativado e removido da loja volta a entrar e aceita um convite novo", async () => {
    const { email, usuarioId } = await entrarNaLoja(c.dono, "operador");
    await definirSituacaoDoUsuario(c.geral, usuarioId, "inativo");
    await removerMembro(c.geral, usuarioId);
    expect((await entrar(email)).status).toBe(401);

    const token = await recuperarAcesso(email);
    expect((await post("/reset-password", { token, newPassword: "senha-nova-depois-de-voltar" })).status).toBe(200);
    const r = await entrar(email, "senha-nova-depois-de-voltar");
    expect(r.status).toBe(200);
    const sessao = await sessaoDe(cookieDe(r));
    expect(sessao?.user.id).toBe(usuarioId);
    expect(await acessoALoja(usuarioId, c.slug)).toBeNull();

    const codigo = await criarConvite(c.dono, { email, papel: "operador" });
    expect(await aceitarConviteLogado(codigo, sessao!.user.id)).toBe(c.slug);
    expect((await acessoALoja(usuarioId, c.slug))?.papel).toBe("operador");
  });
});
