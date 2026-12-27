import { base32 } from "@better-auth/utils/base32";
import { createOTP } from "@better-auth/utils/otp";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { acessoALoja } from "../src/acesso";
import { comAutenticacao, fecharConexoes } from "../src/conexao";
import { aceitarConviteLogado, criarConvite } from "../src/convites";
import { criarLogin, type Login } from "../src/login";
import { removerMembro } from "../src/membros";
import { recuperarAcesso } from "../src/recuperacao";
import { criarAcessoGeral, criarRedefinicaoDeSenha, definirSituacaoDoUsuario } from "../src/usuarios";
import { cenario, entrarNaLoja, idDe, novoEmail, SENHA } from "./apoio";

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

const auditorias = (usuarioId: string, acao: string) =>
  comAutenticacao(async (db) => {
    const { rows } = await db.query("select loja_id, alvo from public.auditoria where usuario_id = $1 and acao = $2", [usuarioId, acao]);
    return rows;
  });
const tentativas = (email: string) =>
  comAutenticacao(async (db) => {
    const { rows } = await db.query<{ quantidade: number }>("select quantidade from autenticacao.tentativas_login where email = $1", [email]);
    return rows[0]?.quantidade ?? null;
  });
const codigoDe = (segredo: string) => createOTP(segredo, { digits: 6, period: 30 }).totp();

/** Entra, cadastra o TOTP e devolve a sessão que ficou valendo. */
async function ligarDuasEtapas(email: string) {
  const antes = cookieDe(await entrar(email));
  const { totpURI, backupCodes } = await (await post("/two-factor/enable", { password: SENHA }, { cookie: antes })).json();
  const segredo = new TextDecoder().decode(base32.decode(new URL(totpURI).searchParams.get("secret")!));
  const r = await post("/two-factor/verify-totp", { code: await codigoDe(segredo) }, { cookie: antes });
  expect(r.status).toBe(200);
  return { cookie: cookieDe(r), segredo, reservas: backupCodes as string[] };
}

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
    // Corpo inteiro: um campo a menos já entregaria que a conta existe.
    const corpos = await Promise.all(respostas.map((r) => r.json()));
    expect(corpos[1]).toEqual(corpos[0]);
    expect(corpos[2]).toEqual(corpos[0]);
    expect(corpos[0]).toHaveProperty("code", "INVALID_EMAIL_OR_PASSWORD");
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
    expect(await auditorias(usuarioId, "usuario.senha_redefinida")).toEqual([{ loja_id: null, alvo: null }]);
  });
});

describe("recuperação de acesso", () => {
  it("desativado e removido da loja volta a entrar e aceita um convite novo", async () => {
    const { email, usuarioId } = await entrarNaLoja(c.dono, "operador");
    await definirSituacaoDoUsuario(c.geral, usuarioId, "inativo");
    await removerMembro(c.geral, usuarioId);
    expect((await entrar(email)).status).toBe(401);

    const { token } = await recuperarAcesso(email);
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

describe("registro da entrada", () => {
  it("cadastrar o TOTP com a sessão aberta não é entrada, e audita que ligou", async () => {
    const um = await entrarNaLoja(c.dono, "operador");
    const { cookie, segredo } = await ligarDuasEtapas(um.email);
    expect(await auditorias(um.usuarioId, "login.sessao_criada")).toHaveLength(1);
    expect(await auditorias(um.usuarioId, "usuario.duas_etapas_ligadas")).toEqual([{ loja_id: null, alvo: null }]);

    // Confirmar de novo já logado, inclusive quando a sessão é renovada no caminho.
    await comAutenticacao((db) =>
      db.query(`update autenticacao."session" set "expiresAt" = now() + interval '1 day' where "userId" = $1`, [um.usuarioId]),
    );
    expect((await post("/two-factor/verify-totp", { code: await codigoDe(segredo) }, { cookie })).status).toBe(200);
    expect(await auditorias(um.usuarioId, "login.sessao_criada")).toHaveLength(1);
    expect(await auditorias(um.usuarioId, "usuario.duas_etapas_ligadas")).toHaveLength(1);
  });

  it("senha certa sem o segundo fator não audita nem zera o contador; a entrada completa faz os dois uma vez", async () => {
    const um = await entrarNaLoja(c.dono, "operador");
    const { segredo } = await ligarDuasEtapas(um.email);

    const r = await entrar(um.email);
    expect(await r.clone().json()).toMatchObject({ twoFactorRedirect: true });
    const codigo = await codigoDe(segredo);
    const errado = codigo === "000000" ? "111111" : "000000";
    expect((await post("/two-factor/verify-totp", { code: errado }, { cookie: cookieDe(r) })).status).toBe(401);
    expect(await auditorias(um.usuarioId, "login.sessao_criada")).toHaveLength(1);
    expect(await tentativas(um.email)).toBe(1);

    expect((await post("/two-factor/verify-totp", { code: codigo }, { cookie: cookieDe(r) })).status).toBe(200);
    expect(await auditorias(um.usuarioId, "login.sessao_criada")).toHaveLength(2);
    expect(await tentativas(um.email)).toBeNull();
  });

  it("entrada com código de reserva audita uma vez e zera o contador", async () => {
    const um = await entrarNaLoja(c.dono, "operador");
    const { reservas } = await ligarDuasEtapas(um.email);
    const r = await entrar(um.email);
    expect((await post("/two-factor/verify-backup-code", { code: reservas[0] }, { cookie: cookieDe(r) })).status).toBe(200);
    expect(await auditorias(um.usuarioId, "login.sessao_criada")).toHaveLength(2);
    expect(await tentativas(um.email)).toBeNull();
  });
});

describe("o que o painel não permite", () => {
  it("acesso geral não desliga as duas etapas; usuário comum desliga, com auditoria", async () => {
    const email = novoEmail();
    await criarAcessoGeral({ nome: "Geral", email, senha: SENHA });
    const geral = await ligarDuasEtapas(email);
    const recusa = await post("/two-factor/disable", { password: SENHA }, { cookie: geral.cookie });
    expect(recusa.status).toBe(403);
    expect((await sessaoDe(geral.cookie))?.user).toMatchObject({ twoFactorEnabled: true });
    await expect(
      login.api.disableTwoFactor({ body: { password: SENHA }, headers: new Headers({ cookie: geral.cookie }) }),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(await auditorias(await idDe(email), "usuario.duas_etapas_desligadas")).toEqual([]);

    const um = await entrarNaLoja(c.dono, "operador");
    const comum = await ligarDuasEtapas(um.email);
    expect((await post("/two-factor/disable", { password: "senha-errada-aqui" }, { cookie: comum.cookie })).status).toBe(400);
    expect((await post("/two-factor/disable", { password: SENHA }, { cookie: comum.cookie })).status).toBe(200);
    expect(await auditorias(um.usuarioId, "usuario.duas_etapas_desligadas")).toEqual([{ loja_id: null, alvo: null }]);
    expect(await (await entrar(um.email)).json()).not.toHaveProperty("twoFactorRedirect");
  });

  it("não deixa confiar no aparelho", async () => {
    const um = await entrarNaLoja(c.dono, "operador");
    const { segredo, reservas } = await ligarDuasEtapas(um.email);
    const cookie = cookieDe(await entrar(um.email));
    const totp = await post("/two-factor/verify-totp", { code: await codigoDe(segredo), trustDevice: true }, { cookie });
    const reserva = await post("/two-factor/verify-backup-code", { code: reservas[0], trustDevice: true }, { cookie });
    expect([totp.status, reserva.status]).toEqual([400, 400]);
    expect([...totp.headers.getSetCookie(), ...reserva.headers.getSetCookie()]).toEqual([]);
    expect((await post("/two-factor/verify-totp", { code: await codigoDe(segredo) }, { cookie })).status).toBe(200);
  });

  it.each(["/update-user", "/change-email", "/change-password", "/delete-user"])("%s está desligado", async (caminho) => {
    const um = await entrarNaLoja(c.dono, "operador");
    const cookie = cookieDe(await entrar(um.email));
    const corpo = { name: "Outro", newEmail: novoEmail(), currentPassword: SENHA, newPassword: "outra-senha-comprida", password: SENHA };
    expect((await post(caminho, corpo, { cookie })).status).toBe(404);
    expect((await sessaoDe(cookie))?.user).toMatchObject({ name: "Pessoa", email: um.email });
  });
});

describe("links e auditoria da recuperação", () => {
  const NOVA = "senha-nova-depois-de-voltar";

  it("apaga os links de redefinição anteriores só daquela conta", async () => {
    const um = await entrarNaLoja(c.dono, "operador");
    const outro = await entrarNaLoja(c.dono, "operador");
    const doPainel = await criarRedefinicaoDeSenha(c.geral, um.usuarioId);
    const daOutraConta = await criarRedefinicaoDeSenha(c.geral, outro.usuarioId);
    const { token: anterior } = await recuperarAcesso(um.email);
    const { token: atual } = await recuperarAcesso(um.email);
    for (const token of [doPainel, anterior]) expect((await post("/reset-password", { token, newPassword: NOVA })).status).toBe(400);
    expect((await post("/reset-password", { token: atual, newPassword: NOVA })).status).toBe(200);
    expect((await post("/reset-password", { token: daOutraConta, newPassword: NOVA })).status).toBe(200);
  });

  it("a senha antiga para de valer antes mesmo de o link ser usado", async () => {
    const um = await entrarNaLoja(c.dono, "operador");
    expect((await entrar(um.email)).status).toBe(200);
    await recuperarAcesso(um.email);
    expect((await entrar(um.email)).status).toBe(401);
  });

  it("conta bloqueada por tentativas consegue entrar depois de redefinir", async () => {
    const um = await entrarNaLoja(c.dono, "operador");
    for (let i = 0; i < 10; i++) await entrar(um.email, "senha-errada-mesmo");
    expect((await entrar(um.email)).status).toBe(429);
    const { token } = await recuperarAcesso(um.email);
    expect(await tentativas(um.email)).toBeNull();
    expect((await post("/reset-password", { token, newPassword: NOVA })).status).toBe(200);
    expect((await entrar(um.email, NOVA)).status).toBe(200);
  });

  it("com a opção e sem cadastro de duas etapas, não audita a remoção", async () => {
    const um = await entrarNaLoja(c.dono, "operador");
    expect((await recuperarAcesso(um.email, { desligarDuasEtapas: true })).desligouDuasEtapas).toBe(false);
    expect(await auditorias(um.usuarioId, "usuario.duas_etapas_removidas_na_recuperacao")).toEqual([]);
    expect(await auditorias(um.usuarioId, "usuario.acesso_recuperado")).toHaveLength(1);
  });
});

describe("recuperação de quem usa duas etapas", () => {
  const NOVA = "senha-nova-depois-de-voltar";
  const cadastro = (usuarioId: string) =>
    comAutenticacao(async (db) => (await db.query('select 1 from autenticacao."twoFactor" where "userId" = $1', [usuarioId])).rowCount);

  it("sem a opção, encerra as sessões e mantém as duas etapas", async () => {
    const um = await entrarNaLoja(c.dono, "operador");
    const { cookie } = await ligarDuasEtapas(um.email);
    const { token } = await recuperarAcesso(um.email);
    expect(await sessaoDe(cookie)).toBeNull();
    expect(await cadastro(um.usuarioId)).toBe(1);
    expect((await post("/reset-password", { token, newPassword: NOVA })).status).toBe(200);
    expect(await (await entrar(um.email, NOVA)).json()).toMatchObject({ twoFactorRedirect: true });
    expect(await auditorias(um.usuarioId, "usuario.duas_etapas_removidas_na_recuperacao")).toEqual([]);
  });

  it("com a opção, remove o cadastro e o bloqueio", async () => {
    const um = await entrarNaLoja(c.dono, "operador");
    const { cookie } = await ligarDuasEtapas(um.email);
    await comAutenticacao((db) =>
      db.query(`update autenticacao."twoFactor" set "lockedUntil" = now() + interval '1 hour' where "userId" = $1`, [um.usuarioId]),
    );
    const { token, desligouDuasEtapas } = await recuperarAcesso(um.email, { desligarDuasEtapas: true });
    expect(desligouDuasEtapas).toBe(true);
    expect(await sessaoDe(cookie)).toBeNull();
    expect(await cadastro(um.usuarioId)).toBe(0);
    expect(await auditorias(um.usuarioId, "usuario.duas_etapas_removidas_na_recuperacao")).toEqual([{ loja_id: null, alvo: um.email }]);
    expect((await post("/reset-password", { token, newPassword: NOVA })).status).toBe(200);
    const r = await entrar(um.email, NOVA);
    expect((await sessaoDe(cookieDe(r)))?.user).toMatchObject({ id: um.usuarioId, twoFactorEnabled: false });
  });
});
