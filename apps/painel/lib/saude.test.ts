import { afterEach, describe, expect, it, vi } from "vitest";
import { bancoResponde } from "@mypet/plataforma/conexao";
import { painelSaudavel } from "./saude";

vi.mock("@mypet/plataforma/conexao", () => ({ bancoResponde: vi.fn() }));
afterEach(() => vi.restoreAllMocks());

const BOA = { PAINEL_URL: "https://painel.exemplo.com.br", PAINEL_SEGREDO: "s".repeat(32) };

async function conferir(env: Record<string, string | undefined>, banco = true) {
  vi.mocked(bancoResponde).mockResolvedValue(banco);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  return { ok: await painelSaudavel(env), registrado: log.mock.calls.flat().join(" ") };
}

describe("painelSaudavel", () => {
  it.each(["https://painel.exemplo.com.br", "http://localhost:4110", "http://127.0.0.1:4110/"])("aceita %s", async (url) => {
    expect((await conferir({ ...BOA, PAINEL_URL: url })).ok).toBe(true);
  });

  it.each([
    ["sem segredo", { PAINEL_SEGREDO: undefined }, "PAINEL_SEGREDO"],
    ["com segredo curto", { PAINEL_SEGREDO: "curto-demais" }, "PAINEL_SEGREDO"],
    ["sem endereço", { PAINEL_URL: undefined }, "PAINEL_URL"],
    ["com endereço inválido", { PAINEL_URL: "painel.exemplo.com.br" }, "PAINEL_URL"],
    ["sem https fora do computador", { PAINEL_URL: "http://painel.exemplo.com.br" }, "https"],
    ["com nome parecido com localhost", { PAINEL_URL: "http://localhost.exemplo.com" }, "https"],
  ])("reprova %s e registra o motivo sem o valor", async (_, mudanca, motivo) => {
    const { ok, registrado } = await conferir({ ...BOA, ...mudanca });
    expect(ok).toBe(false);
    expect(registrado).toContain(motivo);
    for (const valor of Object.values(mudanca)) if (valor) expect(registrado).not.toContain(valor);
  });

  it("reprova quando o banco não responde", async () => {
    expect((await conferir(BOA, false)).ok).toBe(false);
  });
});
