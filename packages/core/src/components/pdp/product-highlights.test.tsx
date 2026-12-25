// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ProductHighlights } from "./product-highlights";
import { RatingSummarySlot, ReviewsSlot } from "./rating-slots";
import { comTema } from "./test-utils";

afterEach(cleanup);

describe("ProductHighlights", () => {
  it("lista os destaques", () => {
    render(comTema(<ProductHighlights bullets={["Macio", "Lavável"]} />));
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });
  it("vazio não renderiza", () => {
    const { container } = render(comTema(<ProductHighlights bullets={[]} />));
    expect(container).toBeEmptyDOMElement();
  });
});

describe("slots de avaliação", () => {
  it("não renderizam nada nesta parte", () => {
    const { container } = render(<><RatingSummarySlot /><ReviewsSlot /></>);
    expect(container).toBeEmptyDOMElement();
  });
});
