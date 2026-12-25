// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ProductTabs } from "./product-tabs";
import { comTema } from "./test-utils";

afterEach(cleanup);

describe("ProductTabs", () => {
  it("duas abas; trocar mostra o painel certo", () => {
    render(comTema(<ProductTabs description="Texto da descrição" specs={[{ label: "Código", value: "1" }]} />));
    const abas = screen.getAllByRole("tab");
    expect(abas.map((a) => a.textContent)).toEqual(["Descrição", "Especificações"]);
    expect(screen.getByText("Texto da descrição")).toBeVisible();
    fireEvent.click(abas[1]);
    expect(abas[1]).toHaveAttribute("aria-selected", "true");
    const painel = (nome: string) => document.getElementById(`painel-${nome}`)!;
    expect(painel("especificacoes")).not.toHaveAttribute("hidden");
    expect(painel("descricao")).toHaveAttribute("hidden");
  });

  it("sanfona: fechar o item aberto recolhe só no celular; a aba do desktop continua selecionada", () => {
    render(comTema(<ProductTabs description="Texto da descrição" specs={[{ label: "Código", value: "1" }]} />));
    // O toggle só aparece no celular (display: none no desktop), então não dá para buscar por papel.
    const sanfona = document.querySelector(".pdp-tabs-toggle")!;
    const painel = document.getElementById("painel-descricao")!;
    expect(sanfona).toHaveAttribute("aria-controls", "painel-descricao");
    fireEvent.click(sanfona);
    expect(sanfona).toHaveAttribute("aria-expanded", "false");
    expect(painel).toHaveClass("pdp-tabs-fechado");
    expect(painel).not.toHaveAttribute("hidden");
    expect(screen.getByRole("tab", { name: "Descrição" })).toHaveAttribute("aria-selected", "true");
    fireEvent.click(sanfona);
    expect(sanfona).toHaveAttribute("aria-expanded", "true");
    expect(painel).not.toHaveClass("pdp-tabs-fechado");
  });

  it("sem descrição: só Especificações", () => {
    render(comTema(<ProductTabs description={null} specs={[{ label: "Código", value: "1" }]} />));
    expect(screen.getAllByRole("tab").map((a) => a.textContent)).toEqual(["Especificações"]);
  });

  it("sem nada: não renderiza", () => {
    const { container } = render(comTema(<ProductTabs description="  " specs={[]} />));
    expect(container).toBeEmptyDOMElement();
  });
});
