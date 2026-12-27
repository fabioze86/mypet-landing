import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { acessoALoja, listarLojas } from "../src/acesso";
import { comAutenticacao, comLoja, fecharConexoes } from "../src/conexao";
import { aceitarConviteComContaNova, aceitarConviteLogado, criarConvite, lerConvite } from "../src/convites";
import { alterarSituacao, criarLoja, definirDominios, dominiosDaLoja, renomearLoja } from "../src/lojas";
import { alterarPapel, listarMembros, removerMembro } from "../src/membros";
import { pode, type Acao, type PapelEfetivo } from "../src/permissoes";
import { recuperarAcesso } from "../src/recuperacao";
import { criarAcessoGeral, criarRedefinicaoDeSenha, definirSituacaoDoUsuario } from "../src/usuarios";
import { acesso, cenario, entrarNaLoja, idDe, novoEmail, SENHA } from "./apoio";

let c: Awaited<ReturnType<typeof cenario>>;
beforeAll(async () => {
  c = await cenario();
});
afterAll(fecharConexoes);

const situacaoDe = (usuarioId: string) =>
  comAutenticacao(async (db) => {
    const { rows } = await db.query<{ situacao: string }>('select "situacao" as situacao from autenticacao."user" where "id" = $1', [usuarioId]);
    return rows[0].situacao;
  });

const redefinicao = (token: string) =>
  comAutenticacao(async (db) => {
    const { rows } = await db.query<{ usuarioId: string; segundos: number }>(
      `select "value" as "usuarioId", extract(epoch from "expiresAt" - now())::int as segundos
         from autenticacao."verification" where "identifier" = $1`,
      [`reset-password:${token}`],
    );
    return rows[0];
  });

function esperarUmaHora(segundos: number) {
  expect(segundos).toBeGreaterThan(3540);
  expect(segundos).toBeLessThanOrEqual(3600);
}

describe("permissões", () => {
  it.each<[Acao, PapelEfetivo[]]>([
    ["loja.criar", ["geral"]],
    ["loja.suspender", ["geral"]],
    ["loja.dominios", ["geral"]],
    ["loja.renomear", ["geral", "dono"]],
    ["loja.usuarios", ["geral", "dono"]],
    ["usuario.desativar", ["geral"]],
  ])("%s só para %j", (acao, permitidos) => {
    const todos: PapelEfetivo[] = ["geral", "dono", "operador"];
    expect(todos.filter((p) => pode(p, acao))).toEqual(permitidos);
  });

  it("as funções recusam quem não pode", async () => {
    const { usuarioId } = await entrarNaLoja(c.dono, "operador");
    const operador = await acesso(usuarioId, c.slug);
    const negado = /não tem permissão/;
    await expect(renomearLoja(operador, "Outro")).rejects.toThrow(negado);
    await expect(listarMembros(operador)).rejects.toThrow(negado);
    await expect(criarConvite(operador, { email: novoEmail(), papel: "dono" })).rejects.toThrow(negado);
    await expect(alterarSituacao(c.dono, "suspensa")).rejects.toThrow(negado);
    await expect(definirDominios(c.dono, ["x.com.br"])).rejects.toThrow(negado);
    await expect(
      criarLoja(c.dono.usuarioId, { nome: "Nova", slug: "nova-x", dominio: "nova-x.com.br", emailDono: novoEmail() }),
    ).rejects.toThrow(negado);
  });
});

describe("lojas", () => {
  it("acesso geral vê todas; dono vê só as suas", async () => {
    const outra = await cenario();
    expect((await listarLojas(c.geral.usuarioId)).map((l) => l.slug)).toEqual(expect.arrayContaining([c.slug, outra.slug]));
    expect((await listarLojas(c.dono.usuarioId)).map((l) => l.slug)).toEqual([c.slug]);
    expect(await acessoALoja(c.dono.usuarioId, outra.slug)).toBeNull();
    expect(await acessoALoja(c.dono.usuarioId, "nao-existe")).toBeNull();
  });

  it("renomeia sem mudar o identificador e registra na auditoria", async () => {
    await renomearLoja(c.dono, "  Distribuidora Pet Shop ");
    const a = await acesso(c.dono.usuarioId, c.slug);
    expect(a.loja).toMatchObject({ nome: "Distribuidora Pet Shop", slug: c.slug });
    const { rows } = await comLoja(c.loja.id, (db) => db.query("select alvo from public.auditoria where acao = 'loja.renomeada'"));
    expect(rows).toEqual([{ alvo: "Distribuidora Pet Shop" }]);
  });

  it("recusa identificador e domínio repetidos ou inválidos", async () => {
    const base = { nome: "Nova", emailDono: novoEmail() };
    const id = c.geral.usuarioId;
    await expect(criarLoja(id, { ...base, slug: c.slug, dominio: "livre.com.br" })).rejects.toThrow("Já existe uma loja");
    await expect(criarLoja(id, { ...base, slug: "livre", dominio: `${c.slug}.com.br` })).rejects.toThrow("já está em uso");
    await expect(criarLoja(id, { ...base, slug: "Com Espaço", dominio: "livre.com.br" })).rejects.toThrow("letras minúsculas");
    await expect(criarLoja(id, { ...base, slug: "livre", dominio: "https://livre.com.br" })).rejects.toThrow("sem https://");
  });

  it("o acesso geral suspende e reativa a loja", async () => {
    const l = await cenario();
    await alterarSituacao(l.geral, "suspensa");
    expect((await acesso(l.dono.usuarioId, l.slug)).loja.situacao).toBe("suspensa");
    await alterarSituacao(l.geral, "ativa");
    expect((await acesso(l.dono.usuarioId, l.slug)).loja.situacao).toBe("ativa");
    const { rows } = await comLoja(l.loja.id, (db) =>
      db.query("select acao from public.auditoria where acao in ('loja.suspensa', 'loja.ativa') order by id"),
    );
    expect(rows).toEqual([{ acao: "loja.suspensa" }, { acao: "loja.ativa" }]);
  });

  it("troca os domínios e mantém um principal", async () => {
    const s = randomUUID().slice(0, 8);
    await definirDominios(c.geral, [`www.${s}.com.br`, `${s}.com.br`]);
    expect(await dominiosDaLoja(c.loja.id)).toEqual([
      { dominio: `www.${s}.com.br`, principal: true },
      { dominio: `${s}.com.br`, principal: false },
    ]);
  });
});

describe("convites", () => {
  it("abre, é aceito uma vez e não vale de novo", async () => {
    const email = novoEmail();
    const codigo = await criarConvite(c.dono, { email: email.toUpperCase(), papel: "operador" });
    expect(await lerConvite(codigo)).toMatchObject({ email, papel: "operador", jaTemConta: false });
    expect(await aceitarConviteComContaNova(codigo, { nome: "Ana", senha: SENHA })).toBe(c.slug);
    expect(await lerConvite(codigo)).toBeNull();
    await expect(aceitarConviteComContaNova(codigo, { nome: "Ana", senha: SENHA })).rejects.toThrow("inválido ou vencido");
  });

  it("vencido não vale", async () => {
    const codigo = await criarConvite(c.dono, { email: novoEmail(), papel: "operador" });
    await comAutenticacao((db) => db.query("update public.convites set expira_em = now() - interval '1 second' where usado_em is null"));
    expect(await lerConvite(codigo)).toBeNull();
    await expect(aceitarConviteComContaNova(codigo, { nome: "Ana", senha: SENHA })).rejects.toThrow("inválido ou vencido");
  });

  it("senha curta não consome o convite", async () => {
    const codigo = await criarConvite(c.dono, { email: novoEmail(), papel: "operador" });
    await expect(aceitarConviteComContaNova(codigo, { nome: "Ana", senha: "curta" })).rejects.toThrow("12 caracteres");
    expect(await lerConvite(codigo)).not.toBeNull();
  });

  it("quem já tem conta aceita logado, e só com o próprio e-mail", async () => {
    const outra = await cenario();
    const codigo = await criarConvite(outra.dono, { email: c.donoEmail, papel: "operador" });
    await expect(aceitarConviteComContaNova(codigo, { nome: "Ana", senha: SENHA })).rejects.toThrow("Já existe uma conta");
    await expect(aceitarConviteLogado(codigo, outra.dono.usuarioId)).rejects.toThrow("outro e-mail");
    expect(await aceitarConviteLogado(codigo, c.dono.usuarioId)).toBe(outra.slug);
    expect((await acesso(c.dono.usuarioId, outra.slug)).papel).toBe("operador");
  });
});

describe("membros", () => {
  it("não deixa a loja sem dono, nem com duas remoções ao mesmo tempo", async () => {
    const l = await cenario();
    await expect(removerMembro(l.dono, l.dono.usuarioId)).rejects.toThrow("pelo menos um dono");
    await expect(alterarPapel(l.dono, l.dono.usuarioId, "operador")).rejects.toThrow("pelo menos um dono");
    const segundo = await entrarNaLoja(l.dono, "dono");
    const r = await Promise.allSettled([removerMembro(l.geral, l.dono.usuarioId), removerMembro(l.geral, segundo.usuarioId)]);
    expect(r.map((x) => x.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect((await listarMembros(l.geral)).filter((m) => m.papel === "dono")).toHaveLength(1);
  });

  it("dono inativo não conta como último dono", async () => {
    const l = await cenario();
    const segundo = await entrarNaLoja(l.dono, "dono");
    await definirSituacaoDoUsuario(l.geral, segundo.usuarioId, "inativo");
    await expect(removerMembro(l.geral, l.dono.usuarioId)).rejects.toThrow("pelo menos um dono");
    await expect(alterarPapel(l.geral, l.dono.usuarioId, "operador")).rejects.toThrow("pelo menos um dono");
    await removerMembro(l.geral, segundo.usuarioId);
    expect((await listarMembros(l.geral)).map((m) => m.usuarioId)).toEqual([l.dono.usuarioId]);
  });

  it("não mexe em quem só é membro de outra loja", async () => {
    const outra = await cenario();
    const alvo = outra.dono.usuarioId;
    await expect(removerMembro(c.geral, alvo)).rejects.toThrow("não tem acesso a esta loja");
    await expect(alterarPapel(c.geral, alvo, "operador")).rejects.toThrow("não tem acesso a esta loja");
    expect((await listarMembros(outra.geral)).map((m) => [m.usuarioId, m.papel])).toEqual([[alvo, "dono"]]);
    expect((await listarMembros(c.geral)).map((m) => m.usuarioId)).not.toContain(alvo);
  });

  it("desativar apaga as sessões, e reativar devolve o acesso", async () => {
    const um = await entrarNaLoja(c.dono, "operador");
    const sessoes = () =>
      comAutenticacao(async (db) => (await db.query('select 1 from autenticacao."session" where "userId" = $1', [um.usuarioId])).rowCount);
    await comAutenticacao((db) =>
      db.query(
        `insert into autenticacao."session" ("expiresAt", "token", "updatedAt", "userId")
         values (now() + interval '1 day', $1, now(), $2), (now() + interval '1 day', $3, now(), $2)`,
        [randomUUID(), um.usuarioId, randomUUID()],
      ),
    );
    expect(await sessoes()).toBe(2);
    await definirSituacaoDoUsuario(c.geral, um.usuarioId, "inativo");
    expect(await sessoes()).toBe(0);
    await definirSituacaoDoUsuario(c.geral, um.usuarioId, "ativo");
    expect(await situacaoDe(um.usuarioId)).toBe("ativo");
    expect(await acessoALoja(um.usuarioId, c.slug)).not.toBeNull();
  });

  it("remover o vínculo e desativar o usuário valem na hora", async () => {
    const um = await entrarNaLoja(c.dono, "operador");
    await removerMembro(c.dono, um.usuarioId);
    expect(await acessoALoja(um.usuarioId, c.slug)).toBeNull();
    const dois = await entrarNaLoja(c.dono, "operador");
    await definirSituacaoDoUsuario(c.geral, dois.usuarioId, "inativo");
    expect(await acessoALoja(dois.usuarioId, c.slug)).toBeNull();
  });

  it("ninguém desativa o acesso geral pela loja", async () => {
    await expect(definirSituacaoDoUsuario(c.geral, c.geral.usuarioId, "inativo")).rejects.toThrow("não pode ser alterada");
  });
});

describe("senha e acesso", () => {
  it("o acesso geral cria a redefinição, válida por 1 hora", async () => {
    const um = await entrarNaLoja(c.dono, "operador");
    const token = await criarRedefinicaoDeSenha(c.geral, um.usuarioId);
    const r = await redefinicao(token);
    expect(r.usuarioId).toBe(um.usuarioId);
    esperarUmaHora(r.segundos);
  });

  it("um link novo apaga os anteriores da conta", async () => {
    const um = await entrarNaLoja(c.dono, "operador");
    const primeiro = await criarRedefinicaoDeSenha(c.geral, um.usuarioId);
    const segundo = await criarRedefinicaoDeSenha(c.geral, um.usuarioId);
    expect(await redefinicao(primeiro)).toBeUndefined();
    expect((await redefinicao(segundo)).usuarioId).toBe(um.usuarioId);
  });

  it("dono e operador não criam redefinição", async () => {
    const um = await entrarNaLoja(c.dono, "operador");
    const operador = await acesso(um.usuarioId, c.slug);
    await expect(criarRedefinicaoDeSenha(c.dono, um.usuarioId)).rejects.toThrow("não tem permissão");
    await expect(criarRedefinicaoDeSenha(operador, um.usuarioId)).rejects.toThrow("não tem permissão");
  });

  it("recupera quem foi desativado e depois removido da loja", async () => {
    const um = await entrarNaLoja(c.dono, "operador");
    await definirSituacaoDoUsuario(c.geral, um.usuarioId, "inativo");
    await removerMembro(c.geral, um.usuarioId);
    const { token } = await recuperarAcesso(`  ${um.email.toUpperCase()} `);
    expect(await situacaoDe(um.usuarioId)).toBe("ativo");
    const r = await redefinicao(token);
    expect(r.usuarioId).toBe(um.usuarioId);
    esperarUmaHora(r.segundos);
    const { rows } = await comAutenticacao((db) =>
      db.query("select loja_id, alvo from public.auditoria where acao = 'usuario.acesso_recuperado' and usuario_id = $1", [um.usuarioId]),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].loja_id).toBeNull();
    // Recupera a conta, não o vínculo.
    expect(await acessoALoja(um.usuarioId, c.slug)).toBeNull();
  });

  it("recupera também o acesso geral", async () => {
    const id = await idDe(c.geralEmail);
    const { token } = await recuperarAcesso(c.geralEmail);
    expect((await redefinicao(token)).usuarioId).toBe(id);
  });

  it("não recupera e-mail sem conta", async () => {
    await expect(recuperarAcesso(novoEmail())).rejects.toThrow("Não existe conta");
  });

  it("a senha do acesso geral vai até 128 caracteres", async () => {
    const dados = { nome: "Geral", email: novoEmail() };
    await expect(criarAcessoGeral({ ...dados, senha: "a".repeat(129) })).rejects.toThrow("Senha muito longa.");
    await expect(criarAcessoGeral({ ...dados, senha: "a".repeat(128) })).resolves.toEqual(expect.any(String));
  });
});
