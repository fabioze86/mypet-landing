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

/** Só o query do cliente, desligado ao fim da transação: a conexão volta ao pool e passa a outra loja. */
function consultaDaTransacao(cliente: PoolClient) {
  let ativa = true;
  const query = (...args: unknown[]) => {
    if (ativa) return (cliente.query as (...a: unknown[]) => unknown).apply(cliente, args);
    const erro = new Error("Consulta usada fora da transação.");
    const retorno = args.at(-1);
    // Quem passou callback não recebe promessa: o erro vai por ele.
    if (typeof retorno === "function") return void process.nextTick(retorno as (e: Error) => void, erro);
    return Promise.reject(erro);
  };
  return {
    db: { query: query as Consulta["query"] },
    desativar: () => {
      ativa = false;
    },
  };
}

async function emTransacao<T>(pool: Pool, preparar: string | null, fn: (db: Consulta) => Promise<T>): Promise<T> {
  const cliente = await pool.connect();
  let quebrada: Error | undefined;
  // Fora do pool o cliente fica sem ouvinte, e a queda da conexão derrubaria o processo.
  const aoCair = (erro: Error) => {
    quebrada = erro;
    console.error("[plataforma] conexão em uso caiu:", erro.message);
  };
  cliente.on("error", aoCair);
  const { db, desativar } = consultaDaTransacao(cliente);
  try {
    await cliente.query("begin");
    if (preparar) await cliente.query("select set_config('app.loja_id', $1, true)", [preparar]);
    let resultado: T;
    try {
      resultado = await fn(db);
    } finally {
      desativar();
    }
    // Com uma consulta falha, o Postgres responde ROLLBACK ao commit sem dar erro.
    const { command } = await cliente.query("commit");
    if (command === "ROLLBACK") throw new Error("Transação desfeita: uma consulta falhou dentro dela.");
    return resultado;
  } catch (erro) {
    await cliente.query("rollback").catch((e: Error) => {
      quebrada = e;
    });
    throw erro;
  } finally {
    cliente.removeListener("error", aoCair);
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

/** Usada pela verificação de saúde. Consulta tabelas reais: um banco sem as migrations não passa. */
export async function bancoResponde(): Promise<boolean> {
  try {
    await poolApp().query("select 1 from public.lojas limit 1");
    await poolAuth().query('select 1 from autenticacao."user" limit 1');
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
