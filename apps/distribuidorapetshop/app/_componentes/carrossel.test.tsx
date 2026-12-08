import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Carrossel } from "./carrossel";

afterEach(() => vi.useRealTimers());

describe("Carrossel", () => {
  it("expõe o rótulo e envolve cada filho", () => {
    render(<Carrossel rotulo="Ofertas"><p>a</p><p>b</p></Carrossel>);
    expect(screen.getByRole("region", { name: "Ofertas" })).toBeInTheDocument();
    expect(screen.getByText("a")).toBeInTheDocument();
  });

  it("autoplay avança, mas não com prefers-reduced-motion", () => {
    vi.useFakeTimers();
    const mm = (reduce: boolean) =>
      vi.stubGlobal("matchMedia", () => ({ matches: reduce, addEventListener() {}, removeEventListener() {} }));
    const proto = HTMLElement.prototype;
    const cw = Object.getOwnPropertyDescriptor(proto, "clientWidth");
    const sw = Object.getOwnPropertyDescriptor(proto, "scrollWidth");
    Object.defineProperty(proto, "clientWidth", { configurable: true, get: () => 100 });
    Object.defineProperty(proto, "scrollWidth", { configurable: true, get: () => 300 });
    const scrollTo = vi.fn();
    proto.scrollTo = scrollTo as unknown as typeof proto.scrollTo;
    try {
      mm(false);
      const a = render(<Carrossel rotulo="x" autoplayMs={1000}><p>a</p><p>b</p><p>c</p></Carrossel>);
      vi.advanceTimersByTime(1000);
      expect(scrollTo).toHaveBeenCalled();
      a.unmount();
      scrollTo.mockClear();
      mm(true);
      render(<Carrossel rotulo="x" autoplayMs={1000}><p>a</p><p>b</p><p>c</p></Carrossel>);
      vi.advanceTimersByTime(3000);
      expect(scrollTo).not.toHaveBeenCalled();
    } finally {
      if (cw) Object.defineProperty(proto, "clientWidth", cw); else delete (proto as unknown as Record<string, unknown>).clientWidth;
      if (sw) Object.defineProperty(proto, "scrollWidth", sw); else delete (proto as unknown as Record<string, unknown>).scrollWidth;
      vi.unstubAllGlobals();
    }
  });

  it("não mostra setas com uma única página", () => {
    render(<Carrossel rotulo="x"><p>a</p></Carrossel>);
    expect(screen.queryByRole("button", { name: "Próximo" })).toBeNull();
  });
});
