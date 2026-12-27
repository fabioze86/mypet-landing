import { Client } from "pg";
import { migrar } from "../migrar";

const connectionString = process.env.PLATAFORMA_MIGRACAO_URL;
if (!connectionString) throw new Error("Variável PLATAFORMA_MIGRACAO_URL ausente.");
const cliente = new Client({ connectionString });
await cliente.connect();
try {
  const feitas = await migrar(cliente);
  console.log(feitas.length ? `Aplicadas: ${feitas.join(", ")}` : "Nada a aplicar.");
} finally {
  await cliente.end();
}
