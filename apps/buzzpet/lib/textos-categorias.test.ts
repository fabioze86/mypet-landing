import { describe, it, expect } from "vitest";
import { TEXTOS } from "./textos-categorias";

const palavras = (t: string) => t.trim().split(/\s+/).length;

describe("perguntas frequentes das categorias", () => {
  const todas = Object.entries(TEXTOS).flatMap(([slug, t]) => (t.perguntas ?? []).map((q) => ({ slug, ...q })));

  it("areia e tapete higiênico têm perguntas", () => {
    expect(TEXTOS["areia-para-gato"].perguntas?.length).toBeGreaterThanOrEqual(4);
    expect(TEXTOS["tapete-higienico"].perguntas?.length).toBeGreaterThanOrEqual(4);
  });

  it("toda pergunta termina com ? e a resposta fica entre 35 e 70 palavras", () => {
    for (const q of todas) {
      expect(q.pergunta.endsWith("?"), q.pergunta).toBe(true);
      const n = palavras(q.resposta);
      expect(n >= 35 && n <= 70, `${q.slug}: "${q.pergunta}" tem ${n} palavras`).toBe(true);
    }
  });

  it("sem travessão no texto (padrão de copy da loja)", () => {
    for (const q of todas) expect(`${q.pergunta} ${q.resposta}`).not.toMatch(/—/);
  });
});
