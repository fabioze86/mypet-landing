import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Cabecalho } from "./cabecalho";

vi.mock("@/lib/categorias-server", () => ({ getArvoreLoja: async () => [] }));
vi.mock("./busca-header", () => ({ BuscaHeader: () => <div data-testid="busca" /> }));
vi.mock("./cesta-header", () => ({ CestaHeader: () => null }));
vi.mock("./menu-mobile", () => ({ MenuMobile: () => null }));
vi.mock("./menu-departamentos", () => ({ MenuDepartamentos: () => null }));

// O jsdom não avalia media query: o teste garante que cada busca aparece só no seu layout.
describe("Cabecalho", () => {
  it("tem uma busca só no desktop e outra só fora dele", async () => {
    render(await Cabecalho());
    const [desktop, mobile] = screen.getAllByTestId("busca").map((b) => b.parentElement);
    expect(desktop).toHaveClass("hidden", "desktop:block");
    expect(mobile).toHaveClass("desktop:hidden");
    expect(mobile).not.toHaveClass("hidden");
  });
});
