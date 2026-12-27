import { createInterface } from "node:readline/promises";
import { fecharConexoes } from "../conexao";
import { criarAcessoGeral } from "../usuarios";

// A senha vem por variável para não ficar no histórico de comandos nem na lista de processos.
const senha = process.env.SENHA_ACESSO_GERAL;
if (!senha) throw new Error("Variável SENHA_ACESSO_GERAL ausente.");
const terminal = createInterface({ input: process.stdin, output: process.stdout });
try {
  const nome = process.env.NOME_ACESSO_GERAL ?? (await terminal.question("Nome: "));
  const email = process.env.EMAIL_ACESSO_GERAL ?? (await terminal.question("E-mail: "));
  await criarAcessoGeral({ nome, email, senha });
  console.log("Acesso geral criado.");
} finally {
  terminal.close();
  await fecharConexoes();
}
