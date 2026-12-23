import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { NoLoja } from "@/lib/categorias";
import { MenuDepartamentos } from "./menu-departamentos";

const no = (slug: string, nome: string, filhos: NoLoja[] = []): NoLoja => ({ id: slug, slug, nome, nivel: 1, paiId: null, qtd: 1, filhos });
const ARVORE = [
  no("guias-coleiras-e-peitorais", "Guias, Coleiras e Peitorais", [no("guias-coleiras-e-peitorais-peitorais", "Peitorais"), no("guias-coleiras-e-peitorais-coleiras", "Coleiras")]),
  no("caes", "Cães", [no("caes-moda-e-conforto", "Moda e Conforto", [no("caes-moda-e-conforto-roupinhas", "Roupinhas")])]),
];

describe("MenuDepartamentos", () => {
  it("lista Ofertas e os departamentos com links de categoria", () => {
    render(<MenuDepartamentos arvore={ARVORE} />);
    const nav = screen.getByRole("navigation", { name: "Departamentos" });
    expect(within(nav).getByRole("link", { name: "Ofertas" })).toHaveAttribute("href", "/busca?oferta=1");
    expect(within(nav).getByRole("link", { name: "Cães" })).toHaveAttribute("href", "/caes");
  });

  it("o painel do departamento tem os níveis 2 e 3 e 'Ver todos'", () => {
    render(<MenuDepartamentos arvore={ARVORE} />);
    expect(screen.getByRole("link", { name: "Moda e Conforto" })).toHaveAttribute("href", "/caes-moda-e-conforto");
    expect(screen.getByRole("link", { name: "Roupinhas" })).toHaveAttribute("href", "/caes-moda-e-conforto-roupinhas");
    expect(screen.getByRole("link", { name: "+ Ver todos os produtos de Cães" })).toHaveAttribute("href", "/caes");
  });
});

describe("MenuDepartamentos painel", () => {
  it("abre preso à barra inteira, não ao item: preso ao item ele passava da borda da tela", () => {
    render(<MenuDepartamentos arvore={ARVORE} />);
    const barra = screen.getByRole("navigation", { name: "Departamentos" }).querySelector(":scope > ul");
    const painel = screen.getByRole("link", { name: "Moda e Conforto" }).closest("div.absolute");
    expect(painel?.closest(".relative")).toBe(barra);
  });
});

describe("MenuDepartamentos teclado", () => {
  it("Esc dentro do painel tira o foco do item e fecha o painel", () => {
    render(<MenuDepartamentos arvore={ARVORE} />);
    const sub = screen.getByRole("link", { name: "Moda e Conforto" });
    sub.focus();
    fireEvent.keyDown(sub, { key: "Escape" });
    expect(sub).not.toHaveFocus();
    expect(screen.getByRole("link", { name: "Cães" })).toHaveFocus();
    expect(sub.closest("div.absolute")).toHaveClass("invisible!");
  });
});
