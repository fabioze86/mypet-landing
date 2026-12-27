import { createInterface } from "node:readline/promises";
import { fecharConexoes } from "../conexao";
import { recuperarAcesso } from "../recuperacao";

// Conferido antes de tudo: sem o endereço não há link, e a conta não deve ser reativada à toa.
const painel = process.env.PAINEL_URL;
if (!painel) throw new Error("Variável PAINEL_URL ausente.");
const terminal = createInterface({ input: process.stdin, output: process.stdout });
try {
  const email = process.env.EMAIL_RECUPERAR ?? (await terminal.question("E-mail: "));
  const token = await recuperarAcesso(email);
  console.log(`${painel.replace(/\/+$/, "")}/redefinir-senha?token=${token}`);
  console.log("O link vale por 1 hora.");
} finally {
  terminal.close();
  await fecharConexoes();
}
