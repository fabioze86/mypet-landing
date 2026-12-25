import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@ai-sdk/google", () => ({
  google: vi.fn((modelId: string) => ({ provider: "google", modelId })),
}));
vi.mock("@ai-sdk/google-vertex", () => ({
  createVertex: vi.fn(
    (settings: unknown) => (modelId: string) => ({ provider: "google-vertex", modelId, settings }),
  ),
}));
vi.mock("@ai-sdk/openai", () => ({
  openai: vi.fn((modelId: string) => ({ provider: "openai", modelId })),
}));
vi.mock("@ai-sdk/anthropic", () => ({
  anthropic: vi.fn((modelId: string) => ({ provider: "anthropic", modelId })),
}));

import { getAssistantModelChain, isSelectableModel, type AssistantModelCandidate } from "./ai-provider";

const resumo = (chain: AssistantModelCandidate[]) =>
  chain.map((c) => [c.provider, (c.model as { modelId: string }).modelId]);

beforeEach(() => {
  vi.unstubAllEnvs();
  // o ambiente de quem roda os testes não pode mudar a cadeia
  for (const name of ["AI_PROVIDER", "AI_MODEL", "GOOGLE_VERTEX_CREDENTIALS", "GOOGLE_APPLICATION_CREDENTIALS", "GOOGLE_VERTEX_LOCATION", "GOOGLE_VERTEX_PROJECT"]) {
    vi.stubEnv(name, undefined);
  }
});

describe("getAssistantModelChain", () => {
  it("por padrão tenta Gemini no Vertex e cai para a OpenAI em seguida", () => {
    vi.stubEnv("GOOGLE_VERTEX_CREDENTIALS", JSON.stringify({ project_id: "proj-sa" }));
    expect(resumo(getAssistantModelChain())).toEqual([
      ["google-vertex", "gemini-3.5-flash-lite"],
      ["openai", "gpt-6-luna"],
    ]);
  });

  it("sem credencial do Vertex, a cadeia padrão fica só com a OpenAI", () => {
    expect(resumo(getAssistantModelChain())).toEqual([["openai", "gpt-6-luna"]]);
  });

  it("credencial inválida do Vertex não derruba a reserva", () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    vi.stubEnv("GOOGLE_VERTEX_CREDENTIALS", "segredo-nao-json");
    expect(resumo(getAssistantModelChain())).toEqual([["openai", "gpt-6-luna"]]);
  });

  it("com AI_PROVIDER definido, usa só esse provedor, sem fallback", () => {
    vi.stubEnv("AI_PROVIDER", "anthropic");
    vi.stubEnv("AI_MODEL", "claude-opus-4-8");
    expect(getAssistantModelChain()).toEqual([
      { provider: "anthropic", model: { provider: "anthropic", modelId: "claude-opus-4-8" }, providerOptions: {} },
    ]);
  });

  it("usa o modelo padrão e a região global quando AI_MODEL e GOOGLE_VERTEX_LOCATION não são definidos", () => {
    vi.stubEnv("AI_PROVIDER", "google-vertex");
    const [candidate] = getAssistantModelChain();
    expect(candidate.model).toMatchObject({ modelId: "gemini-3.5-flash-lite", settings: { location: "global" } });
  });

  it("cada modelo da cadeia leva o próprio nível de raciocínio", () => {
    vi.stubEnv("GOOGLE_VERTEX_CREDENTIALS", JSON.stringify({ project_id: "proj-sa" }));
    expect(getAssistantModelChain().map((c) => c.providerOptions)).toEqual([
      { googleVertex: { thinkingConfig: { thinkingLevel: "minimal" } } },
      { openai: { forceReasoning: true, reasoningEffort: "none" } },
    ]);
  });

  it("com GOOGLE_VERTEX_CREDENTIALS, autentica o Vertex pelo JSON da service account (sem arquivo)", () => {
    vi.stubEnv("AI_PROVIDER", "google-vertex");
    vi.stubEnv(
      "GOOGLE_VERTEX_CREDENTIALS",
      JSON.stringify({ type: "service_account", project_id: "proj-sa", private_key: "k", client_email: "sa@x" }),
    );
    const [candidate] = getAssistantModelChain();
    expect(candidate.model).toEqual({
      provider: "google-vertex",
      modelId: "gemini-3.5-flash-lite",
      settings: {
        location: "global",
        project: "proj-sa",
        googleAuthOptions: {
          credentials: { type: "service_account", project_id: "proj-sa", private_key: "k", client_email: "sa@x" },
        },
      },
    });
  });

  it("GOOGLE_VERTEX_PROJECT tem precedência sobre o project_id da service account", () => {
    vi.stubEnv("AI_PROVIDER", "google-vertex");
    vi.stubEnv("GOOGLE_VERTEX_PROJECT", "proj-env");
    vi.stubEnv("GOOGLE_VERTEX_CREDENTIALS", JSON.stringify({ project_id: "proj-sa" }));
    const [candidate] = getAssistantModelChain();
    expect(candidate.model).toMatchObject({ settings: { project: "proj-env" } });
  });

  it("GOOGLE_VERTEX_CREDENTIALS inválido gera erro sem expor o conteúdo", () => {
    vi.stubEnv("AI_PROVIDER", "google-vertex");
    vi.stubEnv("GOOGLE_VERTEX_CREDENTIALS", "segredo-nao-json");
    expect(() => getAssistantModelChain()).toThrow("GOOGLE_VERTEX_CREDENTIALS não é um JSON válido");
    expect(() => getAssistantModelChain()).not.toThrow(/segredo/);
  });

  it("lança erro para um provedor forçado desconhecido", () => {
    vi.stubEnv("AI_PROVIDER", "cohere");
    expect(() => getAssistantModelChain()).toThrow(
      'AI_PROVIDER desconhecido: "cohere". Use "google", "google-vertex", "openai" ou "anthropic".',
    );
  });

  it("com override (painel admin), usa só o provedor/modelo indicados, sem fallback e ignorando AI_PROVIDER", () => {
    vi.stubEnv("AI_PROVIDER", "anthropic");
    expect(resumo(getAssistantModelChain({ provider: "openai", model: "gpt-6-luna" }))).toEqual([["openai", "gpt-6-luna"]]);
  });
});

describe("isSelectableModel", () => {
  it("aceita um modelo da lista permitida do provedor", () => {
    expect(isSelectableModel("openai", "gpt-6-luna")).toBe(true);
  });

  it("não oferece modelos aposentados", () => {
    expect(isSelectableModel("openai", "gpt-4o-mini")).toBe(false);
    expect(isSelectableModel("google", "gemini-2.5-flash")).toBe(false);
  });

  it("rejeita um modelo fora da lista permitida", () => {
    expect(isSelectableModel("openai", "gpt-4-turbo-super-caro")).toBe(false);
  });
});
