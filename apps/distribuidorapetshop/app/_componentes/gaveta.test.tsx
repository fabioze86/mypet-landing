import { afterEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Gaveta } from "./gaveta";

afterEach(() => {
  document.body.style.overflow = "";
});

function abrir() {
  render(
    <Gaveta rotulo="Filtrar">
      <a href="/a">Primeiro filtro</a>
      <a href="/b">Último filtro</a>
    </Gaveta>,
  );
  const botao = screen.getByRole("button", { name: "Filtrar" });
  botao.focus();
  fireEvent.click(botao);
  return botao;
}

describe("Gaveta de filtros", () => {
  it("botão expõe aria-expanded e aria-controls apontando para o diálogo", () => {
    const botao = abrir();
    expect(botao).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("dialog")).toHaveAttribute("id", botao.getAttribute("aria-controls")!);
  });

  it("ao abrir, o foco vai para dentro e a rolagem do body é bloqueada", () => {
    abrir();
    expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement);
    expect(document.body.style.overflow).toBe("hidden");
  });

  it("Esc fecha, devolve o foco ao botão e restaura a rolagem", () => {
    const botao = abrir();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(botao).toHaveFocus();
    expect(botao).toHaveAttribute("aria-expanded", "false");
    expect(document.body.style.overflow).toBe("");
  });

  it("Tab no último item volta ao primeiro e Shift+Tab no primeiro vai ao último", () => {
    abrir();
    const ultimo = screen.getByRole("link", { name: "Último filtro" });
    ultimo.focus();
    fireEvent.keyDown(ultimo, { key: "Tab" });
    const primeiro = screen.getAllByRole("button", { name: "Fechar" })[1];
    expect(primeiro).toHaveFocus();
    fireEvent.keyDown(primeiro, { key: "Tab", shiftKey: true });
    expect(ultimo).toHaveFocus();
  });
});
