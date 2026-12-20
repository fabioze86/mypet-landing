import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CabecalhoVisual } from "./cabecalho";

vi.mock("@mypet/core/components/cart-provider", () => ({ useCart: () => ({ totalItems: 2 }) }));

const MENU = [
  { slug: "lacos", nome: "Laços", href: "/categoria/lacos" },
  { slug: "dia-a-dia", nome: "Dia a dia", href: "#dia-a-dia", filhos: [{ slug: "camas", nome: "Camas", href: "/categoria/camas" }] },
];

describe("CabecalhoVisual", () => {
  it("tem aviso, chave de público, logo, busca, carrinho com contagem e menu", () => {
    render(<CabecalhoVisual menu={MENU} />);
    expect(screen.getByText(/Despacho em até 2 dias úteis/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sou pet shop" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /página inicial/ })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Carrinho com 2 itens" })).toHaveAttribute("href", "/cotacao");
    expect(screen.getByRole("link", { name: "Laços" })).toHaveAttribute("href", "/categoria/lacos");
  });

  it("Dia a dia abre o painel com as categorias de sempre", () => {
    render(<CabecalhoVisual menu={MENU} />);
    const botao = screen.getByRole("button", { name: "Dia a dia" });
    expect(botao).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(botao);
    expect(botao).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Camas" })).toHaveAttribute("href", "/categoria/camas");
  });

  it("a busca envia para /busca com o campo q", () => {
    render(<CabecalhoVisual menu={MENU} />);
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
    const campo = screen.getByRole("searchbox", { name: "Buscar produtos" });
    expect(campo).toHaveAttribute("name", "q");
    expect(campo.closest("form")).toHaveAttribute("action", "/busca");
  });

  it("Escape fecha a busca e o painel do menu", () => {
    render(<CabecalhoVisual menu={MENU} />);
    const buscar = screen.getByRole("button", { name: "Buscar" });
    fireEvent.click(buscar);
    fireEvent.keyDown(screen.getByRole("searchbox"), { key: "Escape" });
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(buscar).toHaveAttribute("aria-expanded", "false");
    const dia = screen.getByRole("button", { name: "Dia a dia" });
    fireEvent.click(dia);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(dia).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("link", { name: "Camas" })).toBeNull();
  });

  it("a versão curta não tem menu nem chave", () => {
    render(<CabecalhoVisual menu={MENU} curto />);
    expect(screen.queryByRole("navigation", { name: "Menu principal" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Sou pet shop" })).toBeNull();
  });
});
