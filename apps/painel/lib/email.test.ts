import { createServer, type Socket } from "node:net";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { enviarConvite } from "./email";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("enviarConvite", () => {
  it("desiste de um SMTP que aceita a conexão e não responde", async () => {
    const abertas: Socket[] = [];
    const servidor = createServer((conexao) => abertas.push(conexao));
    await new Promise<void>((r) => servidor.listen(0, "127.0.0.1", r));
    vi.stubEnv("SMTP_HOST", "127.0.0.1");
    vi.stubEnv("SMTP_PORT", String((servidor.address() as AddressInfo).port));
    vi.stubEnv("SMTP_USER", "u");
    vi.stubEnv("SMTP_PASS", "s");
    vi.stubEnv("EMAIL_REMETENTE", "painel@exemplo.com.br");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await enviarConvite("a@exemplo.com.br", "Loja", "http://localhost/convite/x", 300)).toBe(false);
      expect(abertas).toHaveLength(1);
      expect(log).toHaveBeenCalledWith("[painel] convite não enviado:", expect.any(String));
    } finally {
      for (const conexao of abertas) conexao.destroy();
      servidor.close();
    }
  });
});
