// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi, beforeEach } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { StickyBuyBar } from "./sticky-buy-bar";
import { comTema } from "./test-utils";

let callback: (entries: { isIntersecting: boolean }[]) => void = () => {};
beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", vi.fn(function (cb: typeof callback) { callback = cb; return { observe: vi.fn(), disconnect: vi.fn() }; }));
});

function Cena() {
  const ref = useRef<HTMLDivElement>(null);
  return (<><div ref={ref}>alvo</div><StickyBuyBar targetRef={ref}><span>barra</span></StickyBuyBar></>);
}

afterEach(cleanup);

describe("StickyBuyBar", () => {
  it("aparece quando o alvo sai da tela e some quando volta", () => {
    render(comTema(<Cena />));
    expect(screen.queryByText("barra")).toBeNull();
    act(() => callback([{ isIntersecting: false }]));
    expect(screen.getByText("barra")).toBeInTheDocument();
    act(() => callback([{ isIntersecting: true }]));
    expect(screen.queryByText("barra")).toBeNull();
  });

  it("enquanto está na tela, reserva espaço no fim do body para não cobrir o rodapé no celular", () => {
    const { container } = render(comTema(<Cena />));
    const css = () => [...container.querySelectorAll("style")].map((s) => s.textContent).join("");
    const regra = /@media \(max-width: 768px\) \{ body \{ padding-bottom: calc\(72px \+ env\(safe-area-inset-bottom\)\); \} \}/;
    expect(css()).not.toMatch(regra);
    act(() => callback([{ isIntersecting: false }]));
    expect(css()).toMatch(regra);
    act(() => callback([{ isIntersecting: true }]));
    expect(css()).not.toMatch(regra);
  });
});
