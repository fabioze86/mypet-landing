import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { IlustracaoLacos, IlustracaoPote } from "./ilustracao";

describe("ilustracao", () => {
  it("duas ilustracoes não repetem ids no DOM", () => {
    const { container } = render(<><IlustracaoLacos /><IlustracaoLacos /><IlustracaoPote /></>);
    const ids = [...container.querySelectorAll("[id]")].map((e) => e.id);
    expect(ids.length).toBeGreaterThan(10);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("cada url(#...) aponta para um id existente", () => {
    const { container } = render(<><IlustracaoLacos /><IlustracaoPote /></>);
    const refs = [...container.innerHTML.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]);
    expect(refs.length).toBeGreaterThan(0);
    for (const r of refs) expect(container.querySelector(`[id="${r}"]`)).not.toBeNull();
  });
});
