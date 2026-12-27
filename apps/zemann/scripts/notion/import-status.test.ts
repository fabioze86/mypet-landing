// @vitest-environment node
import { expect, it } from "vitest";
import { importStatus } from "./page-to-article";

it.each([
  ["guia", { draft: false }, "a", "Publicado"],
  ["guia", { draft: true }, "a", "Em revisão"],
  ["guia", { draft: true }, "vendor-ou-seller-na-amazon", "Rascunho"],
  ["case", { draft: false, authorized: true }, "a", "Publicado"],
  ["case", { draft: false, authorized: false }, "a", "Em revisão"],
] as const)("%s %o %s → %s", (kind, data, slug, expected) => {
  expect(importStatus(kind, data, slug)).toBe(expected);
});
