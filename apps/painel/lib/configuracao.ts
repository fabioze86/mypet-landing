/** Variáveis do login, lidas só na hora de usar: o build não depende delas. Os erros não repetem o valor. */
type Ambiente = Record<string, string | undefined>;

const NESTE_COMPUTADOR = ["localhost", "127.0.0.1"];

export function lerUrlDoPainel(env: Ambiente = process.env): string {
  const url = env.PAINEL_URL;
  if (!url) throw new Error("Variável PAINEL_URL ausente.");
  const lida = URL.parse(url);
  if (!lida?.hostname) throw new Error("PAINEL_URL precisa ser um endereço completo, com https://.");
  if (lida.protocol !== "https:" && !(lida.protocol === "http:" && NESTE_COMPUTADOR.includes(lida.hostname))) {
    throw new Error("PAINEL_URL precisa usar https fora do próprio computador.");
  }
  return url.replace(/\/$/, "");
}

export function lerSegredo(env: Ambiente = process.env): string {
  const segredo = env.PAINEL_SEGREDO;
  if (!segredo || segredo.length < 32) throw new Error("PAINEL_SEGREDO precisa de 32 caracteres ou mais.");
  return segredo;
}
