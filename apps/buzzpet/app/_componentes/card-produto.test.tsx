import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CatalogProduct } from "@mypet/core/catalog-utils";
import { CardProduto } from "./card-produto";

const addItem = vi.fn();
const push = vi.fn();
vi.mock("@mypet/core/components/cart-provider", () => ({ useCart: () => ({ addItem }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const base: CatalogProduct = {
  id: "p1", name: "Laço (20) Fuxico - 30 UN", sku: "L20", brand: null, img: "/x.webp",
  badge: null, category: null, salePrice: 36, priceLabel: null, stockQty: 10, slug: "laco-fuxico-30",
};

beforeEach(() => {
  addItem.mockClear();
  push.mockClear();
});

describe("CardProduto", () => {
  it("liga ao produto pelo slug e mostra Pix, cartão e a peça para o pet shop", () => {
    render(<CardProduto produto={base} />);
    expect(screen.getByRole("link", { name: /Laço \(20\) Fuxico/ })).toHaveAttribute("href", "/produtos/laco-fuxico-30");
    // formatBRL usa espaço não separável; o DOM normaliza para espaço comum, então compara pelo número.
    expect(screen.getByText(/^R\$\s34,20$/)).toBeInTheDocument();
    expect(screen.getByText(/^ou R\$\s36,00 no cartão$/)).toBeInTheDocument();
    expect(screen.getByText(/a peça no Pix \(pacote de 30\)/)).toHaveClass("so-pet");
    expect(screen.getByText("5% off no Pix")).toBeInTheDocument();
  });

  it("Adicionar põe 1 no carrinho e fica na página", () => {
    render(<CardProduto produto={base} />);
    fireEvent.click(screen.getByRole("button", { name: "Adicionar ao carrinho: Laço (20) Fuxico - 30 UN" }));
    expect(addItem).toHaveBeenCalledWith(expect.objectContaining({ id: "p1", unitPrice: 36 }), 1);
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /Adicionar ao carrinho/ })).toHaveTextContent("Adicionado");
  });

  it("Compra rápida é o botão compacto: põe 1 no carrinho e abre o carrinho", () => {
    render(<CardProduto produto={base} />);
    fireEvent.click(screen.getByRole("button", { name: "Compra rápida: Laço (20) Fuxico - 30 UN" }));
    expect(addItem).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith("/cotacao");
  });

  it("com variações, os dois botões viram Escolher opções", () => {
    render(<CardProduto produto={{ ...base, hasVariants: true }} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("link", { name: "Escolher opções: Laço (20) Fuxico - 30 UN" })).toBeInTheDocument();
    expect(screen.getByText("a partir de")).toBeInTheDocument();
  });

  it("esgotado não tem botão de compra e oferece o WhatsApp", () => {
    render(<CardProduto produto={{ ...base, stockQty: 0 }} />);
    expect(screen.getByText("Esgotado")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("link", { name: /Avisar no WhatsApp/ }).getAttribute("href")).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
  });

  it("sem preço consulta no WhatsApp", () => {
    render(<CardProduto produto={{ ...base, salePrice: null }} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("link", { name: /Consultar preço no WhatsApp/ })).toBeInTheDocument();
  });

  it("mostra o selo do produto", () => {
    render(<CardProduto produto={{ ...base, badge: { code: "promo", label: "-41%" } }} />);
    expect(screen.getByText("-41%")).toBeInTheDocument();
  });
});
