import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { NoLoja } from "@/lib/categorias";
import { MenuMobile } from "./menu-mobile";

const nav = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

let ouvintes: Array<(e: { matches: boolean }) => void> = [];
beforeEach(() => {
  nav.pathname = "/";
  ouvintes = [];
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: false,
    addEventListener: (_: string, fn: (e: { matches: boolean }) => void) => ouvintes.push(fn),
    removeEventListener: (_: string, fn: (e: { matches: boolean }) => void) => {
      ouvintes = ouvintes.filter((o) => o !== fn);
    },
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  document.body.style.overflow = "";
});

const no = (slug: string, nome: string): NoLoja => ({ id: slug, slug, nome, nivel: 1, paiId: null, qtd: 1, filhos: [] });
const ARVORE = [no("caes", "Cães"), no("gatos", "Gatos")];

function abrir() {
  render(<MenuMobile arvore={ARVORE} />);
  const botao = screen.getByRole("button", { name: "Abrir menu de departamentos" });
  botao.focus();
  fireEvent.click(botao);
  return botao;
}

describe("MenuMobile", () => {
  it("some só no desktop, onde a barra de departamentos assume", () => {
    render(<MenuMobile arvore={ARVORE} />);
    expect(screen.getByRole("button", { name: "Abrir menu de departamentos" }).parentElement).toHaveClass("desktop:hidden");
  });

  it("ao abrir, o foco vai para dentro da gaveta e a rolagem do body é bloqueada", () => {
    abrir();
    const dialogo = screen.getByRole("dialog");
    expect(dialogo).toContainElement(document.activeElement as HTMLElement);
    expect(document.body.style.overflow).toBe("hidden");
  });

  it("Esc fecha, devolve o foco ao botão e restaura a rolagem", () => {
    const botao = abrir();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(botao).toHaveFocus();
    expect(document.body.style.overflow).toBe("");
  });

  it("Tab no último item volta para o primeiro e Shift+Tab no primeiro vai ao último", () => {
    abrir();
    const dialogo = screen.getByRole("dialog");
    const ultimo = screen.getByRole("link", { name: "Gatos" });
    ultimo.focus();
    fireEvent.keyDown(ultimo, { key: "Tab" });
    const primeiro = screen.getAllByRole("button", { name: "Fechar menu" })[0];
    expect(primeiro).toHaveFocus();
    fireEvent.keyDown(primeiro, { key: "Tab", shiftKey: true });
    expect(ultimo).toHaveFocus();
    expect(dialogo).toContainElement(ultimo);
  });

  it("fecha e restaura a rolagem quando a mídia desktop passa a casar", () => {
    abrir();
    expect(document.body.style.overflow).toBe("hidden");
    expect(window.matchMedia).toHaveBeenCalledWith("(min-width: 64rem) and (hover: hover)");
    act(() => ouvintes.forEach((o) => o({ matches: true })));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body.style.overflow).toBe("");
  });

  it("remove o listener de mídia ao desmontar", () => {
    const { unmount } = render(<MenuMobile arvore={ARVORE} />);
    expect(ouvintes).toHaveLength(1);
    unmount();
    expect(ouvintes).toHaveLength(0);
  });

  it("fecha ao mudar de rota", () => {
    const { rerender } = render(<MenuMobile arvore={ARVORE} />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir menu de departamentos" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    nav.pathname = "/caes";
    rerender(<MenuMobile arvore={ARVORE} />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("MenuMobile no shell estático", () => {
  it("renderiza o botão de abrir sem depender de Suspense externo", () => {
    render(<MenuMobile arvore={ARVORE} />);
    expect(screen.getByRole("button", { name: "Abrir menu de departamentos" })).toBeInTheDocument();
  });
});
