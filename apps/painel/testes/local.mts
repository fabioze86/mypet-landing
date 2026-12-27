import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { renomearLoja } from "../../../packages/plataforma/src/lojas";
import { cenario, SENHA } from "../../../packages/plataforma/testes/apoio";
import iniciarPostgres from "../../../packages/plataforma/testes/postgres";

// Painel no computador, com banco temporário e duas lojas de exemplo. Os dados somem ao fechar.
// Só atende neste computador: a senha de teste é conhecida.
const pararPostgres = await iniciarPostgres();
async function subirPainel() {
  const [a, b] = [await cenario(), await cenario()];
  await renomearLoja(a.geral, "Distribuidora Pet Shop");
  await renomearLoja(b.geral, "Outra loja");
  console.log(`\nSenha de todos: ${SENHA}\nAcesso geral: ${a.geralEmail}\nDono de "Distribuidora Pet Shop": ${a.donoEmail}\nDono de "Outra loja": ${b.donoEmail}\n`);

  const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
  return spawn(process.execPath, [next, "dev", "-p", "4109", "-H", "127.0.0.1"], {
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    env: { ...process.env, PAINEL_URL: "http://localhost:4109", PAINEL_SEGREDO: randomBytes(32).toString("hex") },
    stdio: "inherit",
  });
}

// Se a preparação falhar, o Postgres não pode ficar rodando.
const servidor = await subirPainel().catch(async (erro) => {
  console.error(erro);
  await pararPostgres();
  process.exit(1);
});
process.on("SIGINT", () => servidor.kill());
servidor.on("exit", async () => {
  await pararPostgres();
  process.exit(0);
});
