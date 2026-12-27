import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { acessoALoja, listarLojas } from "../src/acesso";
import { comAutenticacao, comLoja, fecharConexoes } from "../src/conexao";
import { aceitarConviteComContaNova, aceitarConviteLogado, criarConvite, lerConvite } from "../src/convites";
import { alterarSituacao, criarLoja, definirDominios, dominiosDaLoja, renomearLoja } from "../src/lojas";
import { alterarPapel, listarMembros, removerMembro } from "../src/membros";
import { pode, type Acao, type PapelEfetivo } from "../src/permissoes";
import { definirSituacaoDoUsuario } from "../src/usuarios";
import { acesso, cenario, entrarNaLoja, novoEmail, SENHA } from "./apoio";

let c: Awaited<ReturnType<typeof cenario>>;
beforeAll(async () => {
  c = await cenario();
});
afterAll(fecharConexoes);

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
