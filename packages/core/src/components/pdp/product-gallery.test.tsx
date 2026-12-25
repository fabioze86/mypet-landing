// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
});
