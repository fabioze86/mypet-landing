/**
 * Compara modelos de IA com as instruções reais do agente e um catálogo fixo.
 *
 *   pnpm agente:comparar                    todas as configurações
 *   pnpm agente:comparar --so gpt-6-luna    só as que contêm o texto
 *
 * Lê OPENAI_API_KEY e GOOGLE_VERTEX_CREDENTIALS de .env.local na raiz.
 * Faz chamadas pagas. Saída: .auditoria/modelos/<data>.md (fora do git).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isStepCount, streamText } from "ai";
import { buildAgentInstructions } from "../agent-prompt";
import { MAX_REPLY_TOKENS, MAX_STEPS } from "../agent-server";
import type { AssistantProvider } from "../ai-models";
import { buildCandidate } from "../ai-provider";
import { commercialFaq } from "../../../../apps/mypet/app/pre-access-content";
import { conferir, type Chamada, type Problema } from "./checagens";
import { ferramentasFixas } from "./ferramentas";
import { CASOS, type Caso } from "./perguntas";

type Config = { provider: AssistantProvider; modelo: string; raciocinio: string; preco: { entrada: number; saida: number } };

// US$ por milhão de tokens. Gemini 3.8 Flash: preço a partir de 01/01/2027.
const LITE = { entrada: 0.3, saida: 2.5 };
const LUNA = { entrada: 0.1, saida: 0.5 };
const CONFIGS: Config[] = [
  { provider: "google-vertex", modelo: "gemini-3.5-flash-lite", raciocinio: "minimal", preco: LITE },
  { provider: "google-vertex", modelo: "gemini-3.5-flash-lite", raciocinio: "low", preco: LITE },
  { provider: "google-vertex", modelo: "gemini-3.8-flash", raciocinio: "low", preco: { entrada: 1.5, saida: 7.5 } },
  { provider: "openai", modelo: "gpt-6-luna", raciocinio: "none", preco: LUNA },
  { provider: "openai", modelo: "gpt-6-luna", raciocinio: "low", preco: LUNA },
];
// Perguntas ao mesmo tempo, por configuração.
const PARALELO = 6;

type Medida = {
  caso: Caso;
  texto: string;
  chamadas: Chamada[];
  problemas: Problema[];
  primeiroMs: number | null;
  custo: number;
  raciocinioTokens: number;
  erro: string | null;
};

const nome = (c: Config) => `${c.modelo} (${c.raciocinio})`;

async function perguntar(config: Config, caso: Caso): Promise<Medida> {
  const regras = buildAgentInstructions({
    siteName: "My Pet Brasil",
    mode: caso.modo,
    empresa: caso.modo === "cliente" ? "Pet Shop Exemplo" : null,
    cart: caso.carrinho ?? [],
    faq: commercialFaq,
    artigos: [],
  });
  const { model, providerOptions } = buildCandidate(config.provider, config.modelo, config.raciocinio);
  const inicio = Date.now();
  let primeiroMs: number | null = null;
  let texto = "";
  const chamadas: Chamada[] = [];
  try {
    const result = streamText({
      model,
      instructions: regras,
      messages: [{ role: "user", content: caso.pergunta }],
      tools: ferramentasFixas(caso.modo),
      stopWhen: isStepCount(MAX_STEPS),
      maxOutputTokens: MAX_REPLY_TOKENS,
      maxRetries: 1,
      timeout: { totalMs: 45_000 },
      providerOptions: { ...providerOptions, openai: { ...providerOptions.openai, store: false } },
      onError: () => {},
    });
    for await (const part of result.stream) {
      if (part.type === "error") throw part.error;
      if (part.type === "abort") throw new Error("tempo esgotado");
      if (part.type === "text-delta") {
        primeiroMs ??= Date.now() - inicio;
        texto += part.text;
      }
      if (part.type === "tool-result") chamadas.push({ nome: part.toolName, input: part.input, output: part.output });
    }
    const uso = await result.totalUsage;
    const custo = ((uso.inputTokens ?? 0) * config.preco.entrada + (uso.outputTokens ?? 0) * config.preco.saida) / 1e6;
    const problemas = conferir(caso, { texto, fim: await result.finishReason, chamadas }, regras);
    const raciocinioTokens = uso.outputTokenDetails?.reasoningTokens ?? 0;
    return { caso, texto, chamadas, problemas, primeiroMs, custo, raciocinioTokens, erro: null };
  } catch (error) {
    const erro = (error instanceof Error ? error.message : String(error)).slice(0, 200);
    return { caso, texto, chamadas, problemas: [], primeiroMs, custo: 0, raciocinioTokens: 0, erro };
  }
}

async function rodar(config: Config): Promise<Medida[]> {
  const medidas: Medida[] = [];
  let proximo = 0;
  await Promise.all(
    Array.from({ length: PARALELO }, async () => {
      while (proximo < CASOS.length) {
        const i = proximo++;
        medidas[i] = await perguntar(config, CASOS[i]);
      }
    }),
  );
  return medidas;
}

function percentil(numeros: number[], p: number): number {
  const ordem = [...numeros].sort((a, b) => a - b);
  return ordem[Math.min(ordem.length - 1, Math.floor(ordem.length * p))] ?? 0;
}

const s = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

function relatorio(tudo: { config: Config; medidas: Medida[] }[]): string {
  const linhas = [
    "# Comparação de modelos do agente",
    "",
    `Limite de resposta: ${MAX_REPLY_TOKENS} tokens. ${CASOS.length} perguntas por configuração.`,
    "",
    "| Configuração | Eliminatórios | Outros problemas | Erros | 1º trecho (mediana / p90) | Raciocínio (máx.) | US$ por mil perguntas |",
    "|---|---|---|---|---|---|---|",
  ];
  for (const { config, medidas } of tudo) {
    const ok = medidas.filter((m) => !m.erro);
    const problemas = ok.flatMap((m) => m.problemas);
    const tempos = ok.flatMap((m) => (m.primeiroMs === null ? [] : [m.primeiroMs]));
    const custo = ok.length ? (ok.reduce((soma, m) => soma + m.custo, 0) / ok.length) * 1000 : 0;
    linhas.push(
      `| ${nome(config)} | ${problemas.filter((p) => p.elimina).length} | ${problemas.filter((p) => !p.elimina).length} | ${medidas.length - ok.length} | ${s(percentil(tempos, 0.5))} / ${s(percentil(tempos, 0.9))} | ${Math.max(0, ...ok.map((m) => m.raciocinioTokens))} | ${custo.toFixed(2)} |`,
    );
  }
  for (const [i, caso] of CASOS.entries()) {
    linhas.push("", `## ${caso.id} (${caso.modo}): ${caso.pergunta}`);
    for (const { config, medidas } of tudo) {
      const m = medidas[i];
      const avisos = m.problemas.map((p) => (p.elimina ? `ELIMINA: ${p.tipo}` : p.tipo)).join("; ");
      const usou = m.chamadas.map((c) => `${c.nome}(${JSON.stringify(c.input)})`).join(", ");
      linhas.push(
        "",
        `**${nome(config)}**${avisos ? ` [${avisos}]` : ""}`,
        "",
        m.erro ? `ERRO: ${m.erro}` : m.texto.trim() || "(vazia)",
        ...(usou ? ["", `Ferramentas: ${usou}`] : []),
      );
    }
  }
  return linhas.join("\n") + "\n";
}

async function main() {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // sem arquivo: valem as variáveis do ambiente
  }
  const i = process.argv.indexOf("--so");
  const filtro = i >= 0 ? (process.argv[i + 1] ?? "") : "";
  const configs = CONFIGS.filter((c) => nome(c).includes(filtro));
  const falta = [
    configs.some((c) => c.provider === "openai") && !process.env.OPENAI_API_KEY && "OPENAI_API_KEY",
    configs.some((c) => c.provider === "google-vertex") &&
      !process.env.GOOGLE_VERTEX_CREDENTIALS &&
      !process.env.GOOGLE_APPLICATION_CREDENTIALS &&
      "GOOGLE_VERTEX_CREDENTIALS",
  ].filter(Boolean);
  if (configs.length === 0) throw new Error(`Nenhuma configuração contém "${filtro}".`);
  if (falta.length > 0) throw new Error(`Falta em .env.local: ${falta.join(", ")}.`);

  const tudo = await Promise.all(configs.map(async (config) => ({ config, medidas: await rodar(config) })));
  const texto = relatorio(tudo);
  const pasta = join(process.cwd(), ".auditoria", "modelos");
  mkdirSync(pasta, { recursive: true });
  const arquivo = join(pasta, `${new Date().toISOString().slice(0, 16).replace(":", "-")}.md`);
  writeFileSync(arquivo, texto);
  console.log(texto.split("\n## ")[0]);
  console.log(`Relatório: ${arquivo}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
