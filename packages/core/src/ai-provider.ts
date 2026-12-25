import { google } from "@ai-sdk/google";
import { createVertex } from "@ai-sdk/google-vertex";
import { openai } from "@ai-sdk/openai";
import { anthropic } from "@ai-sdk/anthropic";
import type { JSONValue, LanguageModel } from "ai";
import { isAssistantProvider, type AssistantProvider } from "./ai-models";

export { SELECTABLE_MODELS, isAssistantProvider, isSelectableModel } from "./ai-models";
export type { AssistantProvider } from "./ai-models";

const DEFAULT_MODEL_BY_PROVIDER: Record<AssistantProvider, string> = {
  google: "gemini-3.5-flash-lite",
  "google-vertex": "gemini-3.5-flash-lite",
  openai: "gpt-6-luna",
  anthropic: "claude-haiku-4-5",
};

const DEFAULT_FALLBACK_CHAIN: AssistantProvider[] = ["google-vertex", "openai"];

// Raciocínio por modelo: o mínimo que cada um aceita. Os tokens de raciocínio
// contam no limite da resposta; com o padrão do provedor (médio) a resposta
// poderia sair cortada ou vazia.
const REASONING_BY_MODEL: Record<string, string> = {
  "gemini-3.5-flash-lite": "minimal",
  "gemini-3.8-flash": "low",
  "gpt-6-luna": "none",
};

export type AssistantProviderOptions = Record<string, Record<string, JSONValue>>;

export function reasoningOptions(
  provider: AssistantProvider,
  modelId: string,
  level: string | undefined = REASONING_BY_MODEL[modelId],
): AssistantProviderOptions {
  if (!level) return {};
  switch (provider) {
    case "google":
      return { google: { thinkingConfig: { thinkingLevel: level } } };
    case "google-vertex":
      return { googleVertex: { thinkingConfig: { thinkingLevel: level } } };
    case "openai":
      // forceReasoning: a versão instalada do SDK só reconhece gpt-5* como
      // modelo de raciocínio e, sem isto, ignoraria o reasoningEffort.
      return { openai: { forceReasoning: true, reasoningEffort: level } };
    default:
      return {};
  }
}

// Sem credencial, cada pergunta perderia tempo tentando autenticar no Google
// antes de cair na reserva: nesse caso o Vertex nem entra na cadeia.
function hasVertexCredentials(): boolean {
  return Boolean(process.env.GOOGLE_VERTEX_CREDENTIALS || process.env.GOOGLE_APPLICATION_CREDENTIALS);
}

// Na Vercel não há arquivo de service account: GOOGLE_VERTEX_CREDENTIALS traz o
// JSON inteiro. Sem ela, vale o ADC padrão (GOOGLE_APPLICATION_CREDENTIALS =
// caminho do arquivo, uso local).
function vertexModel(id: string): LanguageModel {
  const location = process.env.GOOGLE_VERTEX_LOCATION || "global";
  const json = process.env.GOOGLE_VERTEX_CREDENTIALS;
  if (!json) return createVertex({ location })(id);

  let credentials: { project_id?: string };
  try {
    credentials = JSON.parse(json);
  } catch {
    throw new Error("GOOGLE_VERTEX_CREDENTIALS não é um JSON válido de service account.");
  }
  return createVertex({
    location,
    project: process.env.GOOGLE_VERTEX_PROJECT ?? credentials.project_id,
    googleAuthOptions: { credentials },
  })(id);
}

function buildModel(provider: AssistantProvider, id: string): LanguageModel {
  switch (provider) {
    case "google":
      return google(id);
    case "google-vertex":
      return vertexModel(id);
    case "openai":
      return openai(id);
    case "anthropic":
      return anthropic(id);
  }
}

export type AssistantModelCandidate = {
  provider: AssistantProvider;
  model: LanguageModel;
  providerOptions: AssistantProviderOptions;
};
export type AssistantModelOverride = { provider: AssistantProvider; model: string };

export function buildCandidate(
  provider: AssistantProvider,
  modelId: string = DEFAULT_MODEL_BY_PROVIDER[provider],
  reasoning?: string,
): AssistantModelCandidate {
  return {
    provider,
    model: buildModel(provider, modelId),
    providerOptions: reasoningOptions(provider, modelId, reasoning),
  };
}

// Sem AI_PROVIDER, tenta Gemini no Vertex AI e cai para a OpenAI se ele falhar.
// `override` (painel admin) força um único provedor/modelo específico, sem fallback.
export function getAssistantModelChain(override?: AssistantModelOverride): AssistantModelCandidate[] {
  if (override) {
    return [buildCandidate(override.provider, override.model)];
  }

  const providerEnv = process.env.AI_PROVIDER;

  if (providerEnv) {
    if (!isAssistantProvider(providerEnv)) {
      throw new Error(
        `AI_PROVIDER desconhecido: "${providerEnv}". Use "google", "google-vertex", "openai" ou "anthropic".`,
      );
    }
    return [buildCandidate(providerEnv, process.env.AI_MODEL || undefined)];
  }

  const chain: AssistantModelCandidate[] = [];
  for (const provider of DEFAULT_FALLBACK_CHAIN) {
    if (provider === "google-vertex" && !hasVertexCredentials()) continue;
    try {
      chain.push(buildCandidate(provider));
    } catch (error) {
      // Configuração inválida de um provedor não pode derrubar a reserva.
      console.error(`[ai-provider] "${provider}" fora da cadeia:`, error instanceof Error ? error.message : error);
    }
  }
  if (chain.length === 0) throw new Error("Nenhum provedor de IA configurado.");
  return chain;
}
