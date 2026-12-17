import { describe, expect, it } from "vitest";
import { LOJA } from "./loja-config";

describe("LOJA", () => {
  it("a barra de aviso não promete frete grátis (a regra não existe no checkout)", () => {
    const texto = `${LOJA.avisoTopo.destaque} ${LOJA.avisoTopo.resto}`;
    expect(texto).not.toMatch(/frete\s+gr[aá]tis/i);
  });

  it("toda foto da galeria tem src local em /home/ e texto alternativo", () => {
    for (const f of LOJA.galeria) {
      expect(f.src.startsWith("/home/")).toBe(true);
      expect(f.alt.trim().length).toBeGreaterThan(0);
    }
  });
});
