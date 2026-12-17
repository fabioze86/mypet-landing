import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Carrossel } from "./carrossel";

const cards = (n: number) => Array.from({ length: n }, (_, i) => <article key={i}>Card {i}</article>);

describe("Carrossel", () => {
  it("com até 4 itens vira grade, sem setas", () => {
    render(<Carrossel id="lacos" titulo="Laços" total={3}>{cards(3)}</Carrossel>);
    expect(screen.getByRole("heading", { level: 2, name: "Laços" })).toHaveAttribute("id", "lacos-titulo");
    expect(screen.queryByRole("button", { name: /Avançar/ })).toBeNull();
  });

  it("com mais de 4 itens tem setas; voltar começa desligada", () => {
    render(<Carrossel id="lacos" titulo="Laços" total={6}>{cards(6)}</Carrossel>);
    expect(screen.getByRole("button", { name: "Voltar Laços" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Avançar Laços" })).toBeInTheDocument();
  });

  it("o link Ver tudo leva ao href", () => {
    render(<Carrossel id="lacos" titulo="Laços" href="/categoria/lacos" total={2}>{cards(2)}</Carrossel>);
    expect(screen.getByRole("link", { name: "Ver tudo: Laços" })).toHaveAttribute("href", "/categoria/lacos");
  });

  it("trilho paginado é uma região nomeada e Ver tudo tem 44 px", () => {
    render(<Carrossel id="lacos" titulo="Laços" href="/categoria/lacos" total={6}>{cards(6)}</Carrossel>);
    expect(screen.getByRole("region", { name: "Produtos: Laços" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver tudo: Laços" }).className).toContain("min-h-11");
  });
});
