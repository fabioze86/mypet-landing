// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { ProductGallery } from "./product-gallery";
import { comTema } from "./test-utils";

afterEach(cleanup);

describe("ProductGallery", () => {
  it("uma foto: sem miniaturas", () => {
    render(comTema(<ProductGallery images={["a.jpg"]} alt="Kit" />));
    expect(screen.queryByRole("button", { name: /Ver foto/ })).toBeNull();
    expect(screen.getAllByAltText("Kit")).toHaveLength(2); // foto grande + trilho do celular (o CSS escolhe)
  });

  it("várias fotos: miniaturas trocam a foto grande", () => {
    render(comTema(<ProductGallery images={["a.jpg", "b.jpg"]} alt="Kit" />));
    const miniaturas = screen.getAllByRole("button", { name: /Ver foto/ });
    expect(miniaturas).toHaveLength(2);
    fireEvent.click(miniaturas[1]);
    expect(miniaturas[1]).toHaveAttribute("aria-current", "true");
  });

  it("celular: deslizar o trilho move o ponto ativo", () => {
    const { container } = render(comTema(<ProductGallery images={["a.jpg", "b.jpg"]} alt="Kit" />));
    // O CSS base esconde o trilho (só aparece no celular), por isso não dá para buscar por role.
    const trilho = container.querySelector(".pdp-g-track")!;
    const ativos = () => [...container.querySelectorAll(".pdp-g-dots span")].map((p) => p.getAttribute("data-ativo"));
    expect(ativos()).toEqual(["true", null]);
    fireEvent.scroll(trilho); // jsdom sem layout: clientWidth 0 não muda nada
    expect(ativos()).toEqual(["true", null]);
    Object.defineProperty(trilho, "clientWidth", { value: 360, configurable: true });
    Object.defineProperty(trilho, "scrollLeft", { value: 350, configurable: true });
    fireEvent.scroll(trilho);
    expect(ativos()).toEqual([null, "true"]);
  });

  it("trilho do celular é focável e cada foto tem texto alternativo", () => {
    const { container } = render(comTema(<ProductGallery images={["a.jpg", "b.jpg"]} alt="Kit" />));
    expect(container.querySelector(".pdp-g-track")).toHaveAttribute("tabindex", "0");
    expect(screen.getByAltText("Kit, foto 2")).toBeInTheDocument();
  });

  it("zoom só com mouse, não com toque", () => {
    const { container } = render(comTema(<ProductGallery images={["a.jpg"]} alt="Kit" />));
    const area = container.querySelector(".pdp-g-main")!;
    const foto = area.querySelector("img")!;
    area.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 }) as DOMRect;
    // O jsdom não tem PointerEvent: o pointerType precisa ser definido à mão.
    const mover = (pointerType: string) => {
      const evento = createEvent.pointerMove(area);
      Object.defineProperties(evento, { pointerType: { value: pointerType }, clientX: { value: 50 }, clientY: { value: 50 } });
      fireEvent(area, evento);
    };
    mover("touch");
    expect(foto.style.transform).toBe("");
    mover("mouse");
    expect(foto.style.transform).toBe("scale(2)");
    fireEvent.pointerLeave(area);
    expect(foto.style.transform).toBe("");
  });
});
