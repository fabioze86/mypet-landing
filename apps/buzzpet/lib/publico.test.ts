import { afterEach, describe, expect, it } from "vitest";
import { CHAVE_PUBLICO, SCRIPT_PUBLICO, lerPublico } from "./publico";

describe("publico", () => {
  afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.publico;
  });

  it("padrão é pet shop; só 'tutor' vira tutor", () => {
    expect(lerPublico(null)).toBe("pet");
    expect(lerPublico("qualquer")).toBe("pet");
    expect(lerPublico("tutor")).toBe("tutor");
  });

  it("o script inline aplica o valor salvo no <html>", () => {
    localStorage.setItem(CHAVE_PUBLICO, "tutor");
    new Function(SCRIPT_PUBLICO)();
    expect(document.documentElement.dataset.publico).toBe("tutor");
  });

  it("o script inline cai em pet shop sem valor salvo", () => {
    new Function(SCRIPT_PUBLICO)();
    expect(document.documentElement.dataset.publico).toBe("pet");
  });
});
