import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { base32 } from "@better-auth/utils/base32";
import { createOTP } from "@better-auth/utils/otp";
import { criarConvite } from "../../../packages/plataforma/src/convites";
import { fecharConexoes } from "../../../packages/plataforma/src/conexao";
import { alterarSituacao, definirDominios, renomearLoja } from "../../../packages/plataforma/src/lojas";
import { cenario, entrarNaLoja, SENHA } from "../../../packages/plataforma/testes/apoio";
import iniciarPostgres from "../../../packages/plataforma/testes/postgres";

// Percorre o painel já compilado: tsx testes/fumaca.mts <caminho do server.js>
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
async function ver(caminho: string, cookie = "") {
  const r = await fetch(`http://127.0.0.1:${PORTA}${caminho}`, { headers: { cookie }, redirect: "manual" });
  const corpo = await r.text();
  return { status: r.status === 307 ? `307 ${r.headers.get("location")}` : String(r.status), corpo };
}
const abrir = async (caminho: string, cookie = "") => (await ver(caminho, cookie)).status;

/** Confere a resposta e que nada da outra loja veio no corpo. */
async function semDadosDe(alheios: string[], caminho: string, cookie: string, status: string) {
  const r = await ver(caminho, cookie);
  assert.equal(r.status, status, `${caminho} respondeu ${r.status}`);
  for (const dado of alheios) assert(!r.corpo.includes(dado), `${caminho} mostrou dado da outra loja: ${dado}`);
  return r.corpo;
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
  // Nomes e domínios diferentes, para saber de qual loja veio cada dado.
  const [alfa, beta] = [
    { nome: "Loja Alfa Fumaca", dominio: "www.alfa-fumaca.com.br" },
    { nome: "Loja Beta Reservada", dominio: "www.beta-reservada.com.br" },
  ];
  for (const [loja, dados] of [[a, alfa], [b, beta]] as const) {
    await renomearLoja(loja.geral, dados.nome);
    await definirDominios(loja.geral, [dados.dominio]);
  }
  const [pendenteAlfa, pendenteBeta] = ["pendente@alfa-fumaca.com.br", "pendente@beta-reservada.com.br"];
  await criarConvite(a.dono, { email: pendenteAlfa, papel: "operador" });
  await criarConvite(b.dono, { email: pendenteBeta, papel: "operador" });
  const deBeta = [beta.nome, beta.dominio, b.donoEmail, pendenteBeta];
  await esperarServidor();

  assert.equal(await abrir("/entrar"), "200");
  assert.equal(await abrir("/lojas"), "307 /entrar");
  assert.equal(await abrir(`/lojas/${a.slug}`), "307 /entrar");
  assert.equal(await abrir("/loja-suspensa"), "307 /entrar");

  const dono = (await api("/sign-in/email", { email: a.donoEmail, password: SENHA })).cookie;
  assert.equal(await abrir("/lojas", dono), `307 /lojas/${a.slug}`);
  const inicio = await semDadosDe(deBeta, `/lojas/${a.slug}`, dono, "200");
  assert(inicio.includes(alfa.nome) && inicio.includes(alfa.dominio), "O início não mostrou a própria loja.");
  const configuracoes = await semDadosDe(deBeta, `/lojas/${a.slug}/configuracoes`, dono, "200");
  assert(configuracoes.includes(a.donoEmail), "As configurações não mostraram o próprio dono.");
  assert(configuracoes.includes(pendenteAlfa), "As configurações não mostraram o convite pendente.");
  await semDadosDe(deBeta, `/lojas/${b.slug}`, dono, "404");
  await semDadosDe(deBeta, `/lojas/${b.slug}/configuracoes`, dono, "404");
  assert.equal(await abrir("/lojas/nova", dono), "404");

  const { email } = await entrarNaLoja(a.dono, "operador");
  const operador = (await api("/sign-in/email", { email, password: SENHA })).cookie;
  assert.equal(await abrir(`/lojas/${a.slug}`, operador), "200");
  assert.equal(await abrir(`/lojas/${a.slug}/configuracoes`, operador), "404");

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
