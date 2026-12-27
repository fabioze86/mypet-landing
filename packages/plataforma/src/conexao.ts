import { Pool, type PoolClient } from "pg";

export type Consulta = Pick<PoolClient, "query">;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function criarPool(variavel: string, options?: string): Pool {
  const connectionString = process.env[variavel];
  if (!connectionString) throw new Error(`Variável ${variavel} ausente.`);
  const pool = new Pool({ connectionString, max: 10, connectionTimeoutMillis: 5_000, options });
  // Sem este ouvinte, a queda de uma conexão ociosa derruba o processo.
  pool.on("error", (erro) => console.error("[plataforma] conexão ociosa caiu:", erro.message));
  return pool;
}

let app: Pool | undefined;
let auth: Pool | undefined;

function poolApp(): Pool {
  return (app ??= criarPool("PLATAFORMA_APP_URL"));
}

/** Pool do login. Fora deste pacote, use comAutenticacao. */
export function poolAuth(): Pool {
  return (auth ??= criarPool("PLATAFORMA_AUTH_URL", "-c search_path=autenticacao,public"));
}

async function emTransacao<T>(pool: Pool, preparar: string | null, fn: (db: Consulta) => Promise<T>): Promise<T> {
  const cliente = await pool.connect();
  let quebrada: Error | undefined;
  try {
    await cliente.query("begin");
    if (preparar) await cliente.query("select set_config('app.loja_id', $1, true)", [preparar]);
    const resultado = await fn(cliente);
    await cliente.query("commit");
    return resultado;
  } catch (erro) {
    await cliente.query("rollback").catch((e: Error) => {
      quebrada = e;
    });
    throw erro;
  } finally {
    cliente.release(quebrada);
  }
}

/** Executa fn enxergando só os dados da loja. A loja vale apenas para esta transação. */
export async function comLoja<T>(lojaId: string, fn: (db: Consulta) => Promise<T>): Promise<T> {
  if (!UUID.test(lojaId)) throw new Error("Loja inválida.");
  return emTransacao(poolApp(), lojaId, fn);
}

/** Login, convites, vínculos e criação de loja. Não alcança tabelas de operação da loja. */
export async function comAutenticacao<T>(fn: (db: Consulta) => Promise<T>): Promise<T> {
  return emTransacao(poolAuth(), null, fn);
}

/** Usada pela verificação de saúde. */
export async function bancoResponde(): Promise<boolean> {
  try {
    await poolApp().query("select 1");
    await poolAuth().query("select 1");
    return true;
  } catch (erro) {
    console.error("[plataforma] banco não responde:", (erro as Error).message);
    return false;
  }
}

export async function fecharConexoes(): Promise<void> {
  await Promise.all([app?.end(), auth?.end()]);
  app = undefined;
  auth = undefined;
}
