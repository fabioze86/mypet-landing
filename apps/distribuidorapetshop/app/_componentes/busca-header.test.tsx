import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { BuscaHeader } from "./busca-header";

afterEach(() => vi.restoreAllMocks());

describe("BuscaHeader", () => {
  it("é um formulário GET para /busca com o campo q", () => {
    render(<BuscaHeader />);
    const campo = screen.getByRole("combobox", { name: "Buscar produtos" });
    expect(campo).toHaveAttribute("name", "q");
    expect(campo.closest("form")).toHaveAttribute("action", "/busca");
  });

  it("mostra sugestões a partir de 2 letras", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ itens: [{ nome: "Peitoral Seda", href: "/peitoral-seda/p", img: "/p.jpg", preco: 29.9 }] })),
    );
    render(<BuscaHeader />);
    fireEvent.change(screen.getByRole("combobox", { name: "Buscar produtos" }), { target: { value: "pe" } });
    vi.advanceTimersByTime(300);
    expect(await screen.findByRole("link", { name: /Peitoral Seda/ })).toHaveAttribute("href", "/peitoral-seda/p");
    expect(globalThis.fetch).toHaveBeenCalledWith("/api/sugestoes?q=pe", expect.anything());
    vi.useRealTimers();
  });
});
