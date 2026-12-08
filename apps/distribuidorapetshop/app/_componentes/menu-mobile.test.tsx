import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { NoLoja } from "@/lib/categorias";
import { MenuMobile } from "./menu-mobile";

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
});
