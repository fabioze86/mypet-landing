// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { RelatedShelf } from "./related-shelf";
import { comTema } from "./test-utils";

afterEach(cleanup);

describe("RelatedShelf", () => {
  it("renderiza título e itens", () => {
    render(comTema(<RelatedShelf title="Combina com" items={["a", "b"]} getKey={(i) => i} renderItem={(i) => <p>{i}</p>} />));
    expect(screen.getByRole("heading", { name: "Combina com" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });
  it("menos de 2 itens: não renderiza", () => {
    const { container } = render(comTema(<RelatedShelf title="Combina com" items={["a"]} getKey={(i) => i} renderItem={(i) => <p>{i}</p>} />));
    expect(container).toBeEmptyDOMElement();
  });
});
