import { describe, expect, it } from "vitest";
import { resolveRelated } from "./related";
import type { IndexEntry } from "./site-index";

const index: IndexEntry[] = [
  { path: "/seo-para-ecommerce", title: "SEO", description: "d1", section: "Serviços" },
  { path: "/guias/publicado", title: "Guia", description: "d2", section: "Guias" },
];

describe("resolveRelated", () => {
  it("mantém a ordem e ignora caminhos fora do índice (rascunhos)", () => {
    expect(resolveRelated(["/guias/rascunho", "/guias/publicado", "/seo-para-ecommerce"], index)).toEqual([
      { path: "/guias/publicado", title: "Guia", description: "d2" },
      { path: "/seo-para-ecommerce", title: "SEO", description: "d1" },
    ]);
  });
});
