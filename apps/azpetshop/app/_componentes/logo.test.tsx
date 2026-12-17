import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LOJA } from "@/lib/loja-config";
import { Logo } from "./logo";

describe("Logo", () => {
  it("tem nome acessível com a marca e o descritor", () => {
    render(<Logo />);
    expect(screen.getByRole("img", { name: `${LOJA.marca} ${LOJA.descritor}` })).toBeInTheDocument();
  });

  it("sobre cobalto, a bandana fica amarela", () => {
    const { container } = render(<Logo sobreCobalto />);
    expect(container.querySelector("path")?.getAttribute("fill")).toBe("#FFD23F");
  });
});
