import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { MarkedText } from "./marked-text";

describe("MarkedText", () => {
  it("destaca [PREENCHER] e [CONFERIR] e mantém o resto do texto", () => {
    const { container } = render(<p><MarkedText text="Antes [PREENCHER: dado] meio [CONFERIR: regra] fim." /></p>);
    const marks = [...container.querySelectorAll("mark")].map((m) => m.textContent);
    expect(marks).toEqual(["[PREENCHER: dado]", "[CONFERIR: regra]"]);
    expect(container.textContent).toBe("Antes [PREENCHER: dado] meio [CONFERIR: regra] fim.");
  });

  it("texto sem marcador sai intacto", () => {
    const { container } = render(<p><MarkedText text="Sem pendência." /></p>);
    expect(container.querySelector("mark")).toBeNull();
    expect(container.textContent).toBe("Sem pendência.");
  });
});
