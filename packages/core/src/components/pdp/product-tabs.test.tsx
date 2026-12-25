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
    expect(screen.getByText("Código")).toBeInTheDocument();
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
