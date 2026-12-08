// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { clientConfig } from "@/client.config";

const css = readFileSync(fileURLToPath(new URL("../app/globals.css", import.meta.url)), "utf8");

describe("identidade", () => {
  it("o tema do Tailwind usa as mesmas cores da paleta do core", () => {
    const p = clientConfig.palette;
    expect(css).toContain(`--color-marca: ${p.navy};`);
    expect(css).toContain(`--color-marca-escuro: ${p.navyDark};`);
    expect(css).toContain(`--color-marca-claro: ${p.navyLight};`);
    expect(css).toContain(`--color-destaque: ${p.pink};`);
    expect(css).toContain(`--color-destaque-escuro: ${p.pinkDark};`);
    expect(css).toContain(`--color-destaque-claro: ${p.pinkLight};`);
    expect(css).toContain(`--color-oferta: ${p.cyan};`);
  });

  it("loja da Distribuidora no canal distribuidora com regra de 3x", () => {
    expect(clientConfig.catalogChannel).toBe("distribuidora");
    expect(clientConfig.retail?.installments).toEqual({ max: 3, minInstallment: 40 });
  });
});
