import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LOJA } from "@/lib/loja-config";
import { Logo } from "./logo";

describe("Logo", () => {
  it("tem nome acessível com a marca e o descritor", () => {
    render(<Logo />);
    expect(screen.getByRole("img", { name: `${LOJA.marca} ${LOJA.descritor}` })).toBeInTheDocument();
  });

  it("sobre fundo escuro, a tinta vira creme", () => {
    const { container } = render(<Logo sobreEscuro />);
    expect(container.querySelector("text")?.getAttribute("fill")).toBe("#F7F4EE");
  });
});
