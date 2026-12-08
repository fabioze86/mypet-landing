import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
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

  /** Prepara medidas e scrollTo falsos; devolve o espião e a função que restaura tudo. */
  function prepararAutoplay() {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    const proto = HTMLElement.prototype;
    const cw = Object.getOwnPropertyDescriptor(proto, "clientWidth");
    const sw = Object.getOwnPropertyDescriptor(proto, "scrollWidth");
    const st = Object.getOwnPropertyDescriptor(proto, "scrollTo");
    Object.defineProperty(proto, "clientWidth", { configurable: true, get: () => 100 });
    Object.defineProperty(proto, "scrollWidth", { configurable: true, get: () => 300 });
    const scrollTo = vi.fn();
    proto.scrollTo = scrollTo as unknown as typeof proto.scrollTo;
    const restaurar = () => {
      if (cw) Object.defineProperty(proto, "clientWidth", cw); else delete (proto as unknown as Record<string, unknown>).clientWidth;
      if (sw) Object.defineProperty(proto, "scrollWidth", sw); else delete (proto as unknown as Record<string, unknown>).scrollWidth;
      if (st) Object.defineProperty(proto, "scrollTo", st); else delete (proto as unknown as Record<string, unknown>).scrollTo;
      vi.unstubAllGlobals();
    };
    return { scrollTo, restaurar };
  }

  it("autoplay pausa com o mouse sobre a section e volta ao sair", () => {
    const { scrollTo, restaurar } = prepararAutoplay();
    try {
      render(<Carrossel rotulo="x" autoplayMs={1000}><p>a</p><p>b</p><p>c</p></Carrossel>);
      const secao = screen.getByRole("region", { name: "x" });
      fireEvent.mouseEnter(secao);
      act(() => { vi.advanceTimersByTime(3000); });
      expect(scrollTo).not.toHaveBeenCalled();
      fireEvent.mouseLeave(secao);
      act(() => { vi.advanceTimersByTime(1000); });
      expect(scrollTo).toHaveBeenCalled();
    } finally {
      restaurar();
    }
  });

  it("autoplay não avança enquanto há foco dentro da section", () => {
    const { scrollTo, restaurar } = prepararAutoplay();
    try {
      render(<Carrossel rotulo="x" autoplayMs={1000}><p>a</p><p>b</p><p>c</p></Carrossel>);
      const secao = screen.getByRole("region", { name: "x" });
      const botao = screen.getByRole("button", { name: "Próximo" });
      fireEvent.focus(botao);
      act(() => { vi.advanceTimersByTime(3000); });
      expect(scrollTo).not.toHaveBeenCalled();
      fireEvent.blur(botao, { relatedTarget: secao });
      act(() => { vi.advanceTimersByTime(3000); });
      expect(scrollTo).not.toHaveBeenCalled();
      fireEvent.blur(botao, { relatedTarget: document.body });
      act(() => { vi.advanceTimersByTime(1000); });
      expect(scrollTo).toHaveBeenCalled();
    } finally {
      restaurar();
    }
  });

  it("depois do unmount o autoplay não chama mais scrollTo", () => {
    const { scrollTo, restaurar } = prepararAutoplay();
    try {
      const r = render(<Carrossel rotulo="x" autoplayMs={1000}><p>a</p><p>b</p><p>c</p></Carrossel>);
      act(() => { vi.advanceTimersByTime(1000); });
      expect(scrollTo).toHaveBeenCalled();
      r.unmount();
      scrollTo.mockClear();
      vi.advanceTimersByTime(5000);
      expect(scrollTo).not.toHaveBeenCalled();
    } finally {
      restaurar();
    }
  });

  it("não mostra setas com uma única página", () => {
    render(<Carrossel rotulo="x"><p>a</p></Carrossel>);
    expect(screen.queryByRole("button", { name: "Próximo" })).toBeNull();
  });
});
