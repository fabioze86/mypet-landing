import { describe, expect, it, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { CartProvider } from "@mypet/core/components/cart-provider";
import type { ItemVitrine } from "@/lib/vitrine";
import { BotaoCesta } from "./botao-cesta";

const item = (over: Partial<ItemVitrine> = {}): ItemVitrine => ({
  id: "11111111-1111-4111-8111-111111111111", nome: "Coleira Nylon", marca: "DG", slug: "coleira-nylon", img: "/c.jpg",
  categoriaId: "c1", preco: 5.79, precoDe: 7, descontoPct: 17, emEstoque: true, temVariacoes: false, ...over,
});
const renderizar = (i: ItemVitrine) => render(<CartProvider storageKey="teste_cesta"><BotaoCesta item={i} /></CartProvider>);

beforeEach(() => localStorage.clear());

describe("BotaoCesta", () => {
  it("adiciona com o preço da vitrine e vira seletor de quantidade", () => {
    renderizar(item());
    fireEvent.click(screen.getByRole("button", { name: "Adicionar Coleira Nylon à cesta" }));
    expect(screen.getByRole("group", { name: "Quantidade de Coleira Nylon" })).toHaveTextContent("1");
    fireEvent.click(screen.getByRole("button", { name: "Aumentar" }));
    expect(screen.getByRole("group", { name: "Quantidade de Coleira Nylon" })).toHaveTextContent("2");
    const cesta = JSON.parse(localStorage.getItem("teste_cesta") ?? "{}");
    expect(cesta.items[0]).toMatchObject({ id: item().id, qty: 2, unitPrice: 5.79, listPrice: 7, name: "Coleira Nylon" });
  });

  it("diminuir até zero tira da cesta", () => {
    renderizar(item());
    fireEvent.click(screen.getByRole("button", { name: "Adicionar Coleira Nylon à cesta" }));
    fireEvent.click(screen.getByRole("button", { name: "Diminuir" }));
    expect(screen.getByRole("button", { name: "Adicionar Coleira Nylon à cesta" })).toBeInTheDocument();
  });

  it("produto com variações leva à página do produto", () => {
    renderizar(item({ temVariacoes: true }));
    expect(screen.getByRole("link", { name: "Escolher opção de Coleira Nylon" })).toHaveAttribute("href", "/coleira-nylon/p");
  });

  it("sem estoque fica desativado", () => {
    renderizar(item({ emEstoque: false }));
    expect(screen.getByLabelText("Indisponível")).toHaveAttribute("aria-disabled", "true");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("variações sem estoque também ficam desativadas (não vão à cesta nem à página)", () => {
    renderizar(item({ emEstoque: false, temVariacoes: true }));
    expect(screen.getByLabelText("Indisponível")).toHaveAttribute("aria-disabled", "true");
    expect(screen.queryByRole("link")).toBeNull();
  });
});
