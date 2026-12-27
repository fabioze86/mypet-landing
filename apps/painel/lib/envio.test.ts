import { describe, expect, it } from "vitest";
import { executarEnvio, FALHA } from "./envio";

describe("executarEnvio", () => {
  it("devolve a resposta da tarefa", async () => {
    expect(await executarEnvio(async () => ({ erro: "x" }))).toEqual({ erro: "x" });
    expect(await executarEnvio(async () => ({ saindo: true }))).toEqual({ saindo: true });
    expect(await executarEnvio(async () => {})).toEqual({});
  });

  it("transforma falha de rede em mensagem", async () => {
    const resposta = await executarEnvio(async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(resposta).toEqual({ erro: FALHA });
    expect(FALHA).toBe("Não foi possível concluir. Tente de novo.");
  });
});
