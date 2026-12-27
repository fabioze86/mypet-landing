import { z } from "zod";
import type { Acesso, Loja } from "./acesso";
import { registrar } from "./auditoria";
import { comAutenticacao, comLoja } from "./conexao";
import { Email, inserirConvite, validar } from "./convites";
import { ErroDeUso, exigir } from "./permissoes";

const Nome = z.string().trim().min(2, "Informe o nome da loja.").max(80, "Nome muito longo.");
const Slug = z
  .string()
  .trim()
  .min(2, "Identificador muito curto.")
  .max(40, "Identificador muito longo.")
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use só letras minúsculas, números e hífen no identificador.");
const Dominio = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/, "Informe o domínio sem https://, como www.loja.com.br.");

function traduzirDuplicado(erro: unknown): never {
  const e = erro as { code?: string; constraint?: string };
  if (e.code === "23505" && e.constraint === "lojas_slug_key") throw new ErroDeUso("Já existe uma loja com esse identificador.");
  if (e.code === "23505" && e.constraint === "loja_dominios_pkey") throw new ErroDeUso("Esse domínio já está em uso.");
  throw erro;
}

/** Só para acesso geral. Devolve a loja e o código do convite do dono. */
export async function criarLoja(
  usuarioId: string,
  entrada: { nome: string; slug: string; dominio: string; emailDono: string },
): Promise<{ loja: Loja; codigoConvite: string }> {
  const nome = validar(Nome, entrada.nome);
  const slug = validar(Slug, entrada.slug);
  const dominio = validar(Dominio, entrada.dominio);
  const email = validar(Email, entrada.emailDono);
  return comAutenticacao(async (db) => {
    const { rowCount } = await db.query(
      `select 1 from autenticacao."user" where "id" = $1 and "acessoGeral" and "situacao" = 'ativo'`,
      [usuarioId],
    );
    exigir(rowCount ? "geral" : "operador", "loja.criar");
    const { rows } = await db.query<Loja>(
      "insert into public.lojas (nome, slug) values ($1, $2) returning id, slug, nome, situacao",
      [nome, slug],
    );
    const loja = rows[0];
    await db.query("insert into public.loja_dominios (loja_id, dominio, principal) values ($1, $2, true)", [loja.id, dominio]);
    await registrar(db, { lojaId: loja.id, usuarioId, acao: "loja.criada", alvo: slug });
    const codigoConvite = await inserirConvite(db, { lojaId: loja.id, email, papel: "dono", usuarioId });
    return { loja, codigoConvite };
  }).catch(traduzirDuplicado);
}

export async function renomearLoja(acesso: Acesso, novoNome: string): Promise<void> {
  exigir(acesso.papel, "loja.renomear");
  const nome = validar(Nome, novoNome);
  await comLoja(acesso.loja.id, async (db) => {
    await db.query("update public.lojas set nome = $1, atualizada_em = now() where id = $2", [nome, acesso.loja.id]);
    await registrar(db, { lojaId: acesso.loja.id, usuarioId: acesso.usuarioId, acao: "loja.renomeada", alvo: nome });
  });
}

export async function alterarSituacao(acesso: Acesso, situacao: Loja["situacao"]): Promise<void> {
  exigir(acesso.papel, "loja.suspender");
  await comAutenticacao(async (db) => {
    await db.query("update public.lojas set situacao = $1, atualizada_em = now() where id = $2", [situacao, acesso.loja.id]);
    await registrar(db, { lojaId: acesso.loja.id, usuarioId: acesso.usuarioId, acao: `loja.${situacao}` });
  });
}

/** Lê pela mesma via que as telas da loja vão usar nas próximas etapas. */
export async function dominiosDaLoja(lojaId: string): Promise<{ dominio: string; principal: boolean }[]> {
  return comLoja(lojaId, async (db) => {
    const { rows } = await db.query<{ dominio: string; principal: boolean }>(
      "select dominio, principal from public.loja_dominios order by principal desc, dominio",
    );
    return rows;
  });
}

/** Troca a lista inteira; o primeiro domínio é o principal. */
export async function definirDominios(acesso: Acesso, lista: string[]): Promise<void> {
  exigir(acesso.papel, "loja.dominios");
  const dominios = [...new Set(lista.map((d) => validar(Dominio, d)))];
  if (dominios.length === 0) throw new ErroDeUso("Informe pelo menos um domínio.");
  await comAutenticacao(async (db) => {
    await db.query("delete from public.loja_dominios where loja_id = $1", [acesso.loja.id]);
    for (const [i, dominio] of dominios.entries()) {
      await db.query("insert into public.loja_dominios (loja_id, dominio, principal) values ($1, $2, $3)", [
        acesso.loja.id,
        dominio,
        i === 0,
      ]);
    }
    await registrar(db, { lojaId: acesso.loja.id, usuarioId: acesso.usuarioId, acao: "loja.dominios", alvo: dominios.join(", ") });
  }).catch(traduzirDuplicado);
}
