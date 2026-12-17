import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FormBusca } from "./form-busca";

describe("/busca", () => {
  it("tem formulário de busca com o termo preenchido", () => {
    render(<FormBusca q="laço" />);
    const campo = screen.getByRole("searchbox", { name: "Buscar produtos" });
    expect(campo).toHaveValue("laço");
    expect(campo.closest("form")).toHaveAttribute("action", "/busca");
    expect(screen.getByRole("button", { name: "Buscar" })).toBeInTheDocument();
  });
});
