import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import { Client } from "pg";
import { migrar } from "../src/migrar";
import { prepararBanco } from "../src/preparar";

const PORTA = 55433;
const url = (usuario: string, senha: string, banco: string) => `postgres://${usuario}:${senha}@127.0.0.1:${PORTA}/${banco}`;

/** Sobe um Postgres 17 de verdade para a suíte: a RLS não pode ser provada com simulação. */
export default async function iniciar() {
  const pasta = await mkdtemp(join(tmpdir(), "plataforma-pg-"));
  const servidor = new EmbeddedPostgres({
    databaseDir: join(pasta, "dados"),
    user: "postgres",
    password: "postgres",
    port: PORTA,
    persistent: false,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    onLog: () => {},
    onError: () => {},
  });
  await servidor.initialise();
  await servidor.start();
  await servidor.createDatabase("plataforma");

  const admin = new Client({ connectionString: url("postgres", "postgres", "plataforma") });
  await admin.connect();
  await prepararBanco(admin, { migracao: "m", app: "a", auth: "u" });
  await admin.end();

  process.env.PLATAFORMA_MIGRACAO_URL = url("plataforma_migracao", "m", "plataforma");
  process.env.PLATAFORMA_APP_URL = url("plataforma_app", "a", "plataforma");
  process.env.PLATAFORMA_AUTH_URL = url("plataforma_auth", "u", "plataforma");

  const dono = new Client({ connectionString: process.env.PLATAFORMA_MIGRACAO_URL });
  await dono.connect();
  await migrar(dono);
  await dono.end();

  return async () => {
    await servidor.stop();
    // No Windows os arquivos podem demorar a ser liberados; sobra na pasta temporária não é falha.
    await rm(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {});
  };
}
