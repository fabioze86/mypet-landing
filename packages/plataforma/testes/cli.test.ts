import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterAll, describe, expect, it } from "vitest";
import { comAutenticacao, fecharConexoes } from "../src/conexao";
import { cenario } from "./apoio";

afterAll(fecharConexoes);

async function recuperar(email: string): Promise<string> {
  const { stdout } = await promisify(execFile)(process.execPath, ["--import", "tsx", "src/cli/recuperar-acesso.ts"], {
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    env: { ...process.env, EMAIL_RECUPERAR: email, PAINEL_URL: "http://localhost:4110/", DESLIGAR_DUAS_ETAPAS: "sim" },
  });
  return stdout;
}

describe("comando recuperar-acesso", () => {
  it("só diz que desligou as duas etapas quando havia cadastro", async () => {
    const c = await cenario();
    const semCadastro = await recuperar(c.donoEmail);
    expect(semCadastro).toContain("Não havia cadastro de duas etapas");
    expect(semCadastro).not.toContain("Duas etapas desligadas");
    expect(semCadastro).toMatch(/http:\/\/localhost:4110\/redefinir-senha\?token=\S+/);

    await comAutenticacao((db) =>
      db.query(`insert into autenticacao."twoFactor" ("secret", "backupCodes", "userId") values ('x', 'x', $1)`, [c.dono.usuarioId]),
    );
    expect(await recuperar(c.donoEmail)).toContain("Duas etapas desligadas");
  });
});
