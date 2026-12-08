import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { CartProvider } from "@mypet/core/components/cart-provider";
import type { ItemVitrine } from "@/lib/vitrine";
import { Prateleira } from "./prateleira";

const item: ItemVitrine = {
  id: "11111111-1111-4111-8111-111111111111", nome: "Coleira", marca: "DG", slug: "coleira", img: "/c.jpg",
  categoriaId: null, preco: 10, precoDe: null, descontoPct: null, emEstoque: true, temVariacoes: false,
};

describe("Prateleira", () => {
  it("não renderiza nada sem itens", () => {
    const { container } = render(<Prateleira sobretitulo="s" titulo="t" itens={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("mostra título, link 'Ver todos' e os cards", () => {
    render(<CartProvider storageKey="teste_prat"><Prateleira sobretitulo="Aproveite" titulo="Ofertas" itens={[item]} href="/ofertas" /></CartProvider>);
    expect(screen.getByRole("heading", { name: "Ofertas" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver todos" })).toHaveAttribute("href", "/ofertas");
    expect(screen.getByText("Coleira")).toBeInTheDocument();
  });
});
