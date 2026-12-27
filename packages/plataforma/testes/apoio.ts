import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { acessoALoja, type Acesso } from "../src/acesso";
import { aceitarConviteComContaNova, criarConvite } from "../src/convites";
import { criarLoja } from "../src/lojas";
import type { Papel } from "../src/permissoes";
import { criarAcessoGeral } from "../src/usuarios";

export const SENHA = "senha-bem-comprida";
export const novoEmail = () => `${randomUUID()}@teste.com`;

export async function comoMigracao<T>(fn: (db: Client) => Promise<T>): Promise<T> {
  const db = new Client({ connectionString: process.env.PLATAFORMA_MIGRACAO_URL });
  await db.connect();
  try {
    return await fn(db);
  } finally {
    await db.end();
  }
}

export async function acesso(usuarioId: string, slug: string): Promise<Acesso> {
  const a = await acessoALoja(usuarioId, slug);
  if (!a) throw new Error("sem acesso");
  return a;
}

export async function entrarNaLoja(convidante: Acesso, papel: Papel) {
  const email = novoEmail();
  const codigo = await criarConvite(convidante, { email, papel });
  await aceitarConviteComContaNova(codigo, { nome: "Pessoa", senha: SENHA });
  const usuarioId = await idDe(email);
  return { email, usuarioId };
}

export async function idDe(email: string): Promise<string> {
  const { comAutenticacao } = await import("../src/conexao");
  return comAutenticacao(async (db) => {
    const { rows } = await db.query<{ id: string }>('select "id" as id from autenticacao."user" where "email" = $1', [email]);
    return rows[0].id;
  });
}

/** Loja nova com um acesso geral e um dono. */
export async function cenario() {
  const geralEmail = novoEmail();
  const geralId = await criarAcessoGeral({ nome: "Geral", email: geralEmail, senha: SENHA });
  const slug = `loja-${randomUUID().slice(0, 8)}`;
  const donoEmail = novoEmail();
  const { loja, codigoConvite } = await criarLoja(geralId, {
    nome: "Loja de teste",
    slug,
    dominio: `${slug}.com.br`,
    emailDono: donoEmail,
  });
  await aceitarConviteComContaNova(codigoConvite, { nome: "Dono", senha: SENHA });
  const donoId = await idDe(donoEmail);
  return {
    loja,
    slug,
    geral: await acesso(geralId, slug),
    geralEmail,
    dono: await acesso(donoId, slug),
    donoEmail,
  };
}
