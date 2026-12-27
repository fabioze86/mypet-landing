import { Client } from "pg";
import { prepararBanco } from "../preparar";

function obrigatoria(nome: string): string {
  const valor = process.env[nome];
  if (!valor) throw new Error(`Variável ${nome} ausente.`);
  return valor;
}

const admin = new Client({ connectionString: obrigatoria("PLATAFORMA_ADMIN_URL") });
await admin.connect();
try {
  await prepararBanco(admin, {
    migracao: obrigatoria("SENHA_MIGRACAO"),
    app: obrigatoria("SENHA_APP"),
    auth: obrigatoria("SENHA_AUTH"),
  });
  console.log("Usuários do banco prontos.");
} finally {
  await admin.end();
}
