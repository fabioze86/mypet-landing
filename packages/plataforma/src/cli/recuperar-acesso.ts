import { createInterface } from "node:readline/promises";
import { fecharConexoes } from "../conexao";
import { recuperarAcesso } from "../recuperacao";

// Conferido antes de tudo: sem o endereço não há link, e a conta não deve ser reativada à toa.
const painel = process.env.PAINEL_URL;
if (!painel) throw new Error("Variável PAINEL_URL ausente.");
const desligarDuasEtapas = process.env.DESLIGAR_DUAS_ETAPAS === "sim";
const terminal = createInterface({ input: process.stdin, output: process.stdout });
try {
  const email = process.env.EMAIL_RECUPERAR ?? (await terminal.question("E-mail: "));
  const { token, desligouDuasEtapas } = await recuperarAcesso(email, { desligarDuasEtapas });
  console.log("Conta reativada, senha antiga anulada e sessões abertas encerradas.");
  if (!desligarDuasEtapas) console.log("Duas etapas sem alteração. Para desligar, use DESLIGAR_DUAS_ETAPAS=sim.");
  else if (desligouDuasEtapas) console.log("Duas etapas desligadas e bloqueio removido: é preciso cadastrar de novo.");
  else console.log("Não havia cadastro de duas etapas nesta conta.");
  console.log(`${painel.replace(/\/+$/, "")}/redefinir-senha?token=${token}`);
  console.log("O link vale por 1 hora.");
} finally {
  terminal.close();
  await fecharConexoes();
}
