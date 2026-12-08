import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { CartProvider } from "@mypet/core/components/cart-provider";
import { lerFiltros } from "@/lib/listagem";
import type { ItemVitrine } from "@/lib/vitrine";
import { Listagem } from "./listagem";

const item = (n: number, over: Partial<ItemVitrine> = {}): ItemVitrine => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, nome: `Peitoral ${String(n).padStart(2, "0")}`, marca: n % 2 ? "Marca A" : "Marca B",
  slug: `peitoral-${n}`, img: "/p.jpg", categoriaId: "c1", preco: 10 + n, precoDe: null, descontoPct: null, emEstoque: true, temVariacoes: false, ...over,
});
const ITENS = Array.from({ length: 30 }, (_, i) => item(i + 1));

const renderizar = (sp: Record<string, string> = {}) =>
  render(
    <CartProvider storageKey="teste_listagem">
      <Listagem titulo="Peitorais" base="/peitorais" itensBase={ITENS} filtros={lerFiltros(sp)} caminho={[{ nome: "Peitorais", href: "/peitorais" }]} />
    </CartProvider>,
  );

describe("Listagem", () => {
  it("H1, contador e 24 cards na primeira página", () => {
    renderizar();
    expect(screen.getByRole("heading", { level: 1, name: "Peitorais" })).toBeInTheDocument();
    expect(screen.getByText("30 produtos")).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(24);
  });

  it("paginação com links rastreáveis", () => {
    renderizar();
    const pag = screen.getByRole("navigation", { name: "Paginação" });
    expect(within(pag).getByRole("link", { name: "2" })).toHaveAttribute("href", "/peitorais?page=2");
    expect(within(pag).getByRole("link", { name: "Próxima página" })).toHaveAttribute("href", "/peitorais?page=2");
  });

  it("filtro de marca aplicado reduz a lista e pode ser removido", () => {
    renderizar({ marca: "Marca A" });
    expect(screen.getByText("15 produtos")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Remover filtro Marca A/ })[0]).toHaveAttribute("href", "/peitorais");
  });

  it("sem resultado mostra mensagem e link para limpar", () => {
    renderizar({ faixa: "acima-300" });
    expect(screen.getByText("Nenhum produto encontrado com esses filtros.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Limpar filtros" })).toHaveAttribute("href", "/peitorais");
  });
});
