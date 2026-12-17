import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CHAVE_PUBLICO } from "@/lib/publico";
import { ChavePublico } from "./chave-publico";

describe("ChavePublico", () => {
  afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.publico;
  });

  it("começa em pet shop e troca para tutor, salvando a escolha", () => {
    render(<ChavePublico />);
    const pet = screen.getByRole("button", { name: "Sou pet shop" });
    const tutor = screen.getByRole("button", { name: "Sou tutor" });
    expect(pet).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(tutor);
    expect(tutor).toHaveAttribute("aria-pressed", "true");
    expect(pet).toHaveAttribute("aria-pressed", "false");
    expect(document.documentElement.dataset.publico).toBe("tutor");
    expect(localStorage.getItem(CHAVE_PUBLICO)).toBe("tutor");
  });

  it("respeita o valor já aplicado no <html>", () => {
    document.documentElement.dataset.publico = "tutor";
    render(<ChavePublico />);
    expect(screen.getByRole("button", { name: "Sou tutor" })).toHaveAttribute("aria-pressed", "true");
  });
});
