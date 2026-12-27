import { afterAll, describe, expect, it } from "vitest";
import { comAutenticacao, comLoja, type Consulta, fecharConexoes } from "../src/conexao";
import { aceitarConviteComContaNova, aceitarConviteLogado, cancelarConvite, criarConvite, lerConvite, listarConvites } from "../src/convites";
import { alterarPapel, removerMembro } from "../src/membros";
import { definirSituacaoDoUsuario } from "../src/usuarios";
import { acesso, cenario, entrarNaLoja, novoEmail, SENHA } from "./apoio";

afterAll(fecharConexoes);

const INVALIDO = "Convite inválido ou vencido";

/** Loja com um segundo dono, que deixa um convite pronto para usar depois. */
async function convidante() {
  const c = await cenario();
  const { usuarioId } = await entrarNaLoja(c.dono, "dono");
  const email = novoEmail();
  const codigo = await criarConvite(await acesso(usuarioId, c.slug), { email, papel: "dono" });
  return { c, usuarioId, email, codigo };
}

async function naoVale(codigo: string) {
  expect(await lerConvite(codigo)).toBeNull();
  await expect(aceitarConviteComContaNova(codigo, { nome: "Volta", senha: SENHA })).rejects.toThrow(INVALIDO);
}

describe("convite de quem perdeu o acesso", () => {
  it("vale enquanto o criador continua dono", async () => {
    const { c, codigo } = await convidante();
    expect(await lerConvite(codigo)).not.toBeNull();
    expect(await aceitarConviteComContaNova(codigo, { nome: "Bia", senha: SENHA })).toBe(c.slug);
  });

  it("não vale se o criador foi removido", async () => {
    const { c, usuarioId, codigo } = await convidante();
    await removerMembro(c.geral, usuarioId);
    await naoVale(codigo);
  });

  it("não vale se o criador virou operador", async () => {
    const { c, usuarioId, codigo } = await convidante();
    await alterarPapel(c.geral, usuarioId, "operador");
    await naoVale(codigo);
  });

  it("não vale se o criador foi desativado", async () => {
    const { c, usuarioId, codigo } = await convidante();
    await definirSituacaoDoUsuario(c.geral, usuarioId, "inativo");
    await naoVale(codigo);
  });

  it("vale o do acesso geral, até ele ser desativado", async () => {
    const c = await cenario();
    const codigo = await criarConvite(c.geral, { email: novoEmail(), papel: "operador" });
    expect(await lerConvite(codigo)).not.toBeNull();
    await comAutenticacao((db) => db.query(`update autenticacao."user" set "situacao" = 'inativo' where "id" = $1`, [c.geral.usuarioId]));
    await naoVale(codigo);
  });

  it("quem já tem conta também não entra pelo convite de um removido", async () => {
    const [outra, c] = [await cenario(), await cenario()];
    const { usuarioId } = await entrarNaLoja(c.dono, "dono");
    const codigo = await criarConvite(await acesso(usuarioId, c.slug), { email: outra.donoEmail, papel: "dono" });
    await removerMembro(c.geral, usuarioId);
    await expect(aceitarConviteLogado(codigo, outra.dono.usuarioId)).rejects.toThrow(INVALIDO);
  });
});

/** Espera o banco mostrar alguém parado nas travas desta transação. Tempo fixo não serve: o hash da senha pode demorar mais. */
async function esperarBloqueio(db: Consulta) {
  for (let i = 0; i < 200; i++) {
    const { rowCount } = await db.query("select 1 from pg_locks where not granted and pg_backend_pid() = any(pg_blocking_pids(pid))");
    if (rowCount) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error("O aceite não esperou pela mudança.");
}

/** Deixa a mudança aberta, começa o aceite e só então confirma: o aceite tem de enxergar a mudança. */
async function aceitarDurante(codigo: string, mudanca: (db: Consulta) => Promise<unknown>) {
  let aceite!: Promise<PromiseSettledResult<string>[]>;
  await comAutenticacao(async (db) => {
    await mudanca(db);
    aceite = Promise.allSettled([aceitarConviteComContaNova(codigo, { nome: "Volta", senha: SENHA })]);
    await esperarBloqueio(db);
  });
  return (await aceite)[0];
}

describe("aceite ao mesmo tempo que a perda do acesso", () => {
  it("remoção confirmada antes do aceite barra", async () => {
    const { c, usuarioId, codigo } = await convidante();
    const resultado = await aceitarDurante(codigo, async (db) => {
      // As mesmas travas e comandos de removerMembro.
      await db.query("select 1 from public.lojas where id = $1 for update", [c.loja.id]);
      await db.query("delete from public.membros where loja_id = $1 and usuario_id = $2", [c.loja.id, usuarioId]);
    });
    expect(resultado).toMatchObject({ status: "rejected", reason: { message: expect.stringContaining(INVALIDO) } });
  });

  it("desativação confirmada antes do aceite barra", async () => {
    const { usuarioId, codigo } = await convidante();
    const resultado = await aceitarDurante(codigo, (db) =>
      db.query(`update autenticacao."user" set "situacao" = 'inativo' where "id" = $1`, [usuarioId]),
    );
    expect(resultado).toMatchObject({ status: "rejected", reason: { message: expect.stringContaining(INVALIDO) } });
  });
});

const auditoria = async (lojaId: string, acao: string) =>
  (await comLoja(lojaId, (db) => db.query("select alvo from public.auditoria where acao = $1 order by id", [acao]))).rows.map((r) => r.alvo);

describe("convites pendentes", () => {
  it("lista só os que ainda podem ser aceitos, com e-mail, perfil e validade", async () => {
    const { c, usuarioId, email, codigo } = await convidante();
    const operador = novoEmail();
    await criarConvite(c.dono, { email: operador, papel: "operador" });
    const lista = await listarConvites(c.dono);
    expect(lista.map((x) => [x.email, x.papel])).toEqual([[email, "dono"], [operador, "operador"]]);
    const dias = (lista[0].expiraEm.getTime() - Date.now()) / 86_400_000;
    expect(dias).toBeGreaterThan(6.9);
    expect(dias).toBeLessThanOrEqual(7);
    // O de quem perdeu o acesso deixa de aparecer; o aceito também.
    await removerMembro(c.geral, usuarioId);
    expect((await listarConvites(c.dono)).map((x) => x.email)).toEqual([operador]);
    expect(await lerConvite(codigo)).toBeNull();
    await comAutenticacao((db) => db.query("update public.convites set expira_em = now() where email = $1", [operador]));
    expect(await listarConvites(c.dono)).toEqual([]);
  });

  it("o dono cancela, o link para de valer e a auditoria registra", async () => {
    const c = await cenario();
    const email = novoEmail();
    const codigo = await criarConvite(c.dono, { email, papel: "operador" });
    const [convite] = await listarConvites(c.dono);
    await cancelarConvite(c.dono, convite.id);
    expect(await lerConvite(codigo)).toBeNull();
    expect(await listarConvites(c.dono)).toEqual([]);
    expect(await auditoria(c.loja.id, "convite.cancelado")).toEqual([`${email} (operador)`]);
    await expect(cancelarConvite(c.dono, convite.id)).rejects.toThrow("Convite não encontrado");
    await expect(cancelarConvite(c.dono, "qualquer-coisa")).rejects.toThrow("Convite não encontrado");
  });

  it("não cancela convite de outra loja", async () => {
    const [c, outra] = [await cenario(), await cenario()];
    const codigo = await criarConvite(outra.dono, { email: novoEmail(), papel: "operador" });
    const [alheio] = await listarConvites(outra.dono);
    await expect(cancelarConvite(c.dono, alheio.id)).rejects.toThrow("Convite não encontrado");
    await expect(cancelarConvite(c.geral, alheio.id)).rejects.toThrow("Convite não encontrado");
    expect(await lerConvite(codigo)).not.toBeNull();
  });

  it("operador não lista nem cancela", async () => {
    const c = await cenario();
    const { usuarioId } = await entrarNaLoja(c.dono, "operador");
    const operador = await acesso(usuarioId, c.slug);
    const codigo = await criarConvite(c.dono, { email: novoEmail(), papel: "operador" });
    const [convite] = await listarConvites(c.dono);
    await expect(listarConvites(operador)).rejects.toThrow("não tem permissão");
    await expect(cancelarConvite(operador, convite.id)).rejects.toThrow("não tem permissão");
    expect(await lerConvite(codigo)).not.toBeNull();
  });

  it("a auditoria de convite criado e aceito registra o perfil", async () => {
    const c = await cenario();
    const email = novoEmail();
    const codigo = await criarConvite(c.dono, { email, papel: "operador" });
    await aceitarConviteComContaNova(codigo, { nome: "Ana", senha: SENHA });
    expect(await auditoria(c.loja.id, "convite.criado")).toContain(`${email} (operador)`);
    expect(await auditoria(c.loja.id, "convite.aceito")).toContain(`${email} (operador)`);
  });
});
