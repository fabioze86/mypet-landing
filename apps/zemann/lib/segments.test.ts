import { describe, expect, it } from "vitest";
import { PAGES } from "./pages";
import { SEGMENT_LIST } from "./segments";
import { SERVICES, isServiceKey } from "./services";

describe("SEGMENTS", () => {
  it("caminhos únicos, sem colidir com páginas fixas e serviços", () => {
    const taken = [...Object.values(PAGES), ...Object.values(SERVICES)].map((item) => item.path);
    const paths = SEGMENT_LIST.map((segment) => segment.path);
    expect(new Set(paths).size).toBe(paths.length);
    for (const path of paths) {
      expect(path).toMatch(/^\/[a-z-]+$/);
      expect(taken).not.toContain(path);
    }
  });

  it("title com até 51 caracteres (60 com o sufixo | Zemann) e descrição até 155", () => {
    for (const segment of SEGMENT_LIST) {
      expect(segment.title.length, segment.key).toBeLessThanOrEqual(51);
      expect(segment.description.length, segment.key).toBeLessThanOrEqual(155);
    }
  });

  it("FAQ com 4 a 6 perguntas terminadas em interrogação e serviços existentes", () => {
    for (const segment of SEGMENT_LIST) {
      expect(segment.faq.length, segment.key).toBeGreaterThanOrEqual(4);
      expect(segment.faq.length, segment.key).toBeLessThanOrEqual(6);
      for (const item of segment.faq) expect(item.q.endsWith("?"), item.q).toBe(true);
      for (const item of segment.services) expect(isServiceKey(item.key), item.key).toBe(true);
    }
  });

  it("sem promessa de resultado nem selo", () => {
    for (const segment of SEGMENT_LIST) {
      const text = JSON.stringify(segment).toLowerCase();
      for (const word of ["garant", "certificad", "parceiro oficial", "parceira oficial"]) {
        expect(text, `${segment.key}: ${word}`).not.toContain(word);
      }
    }
  });
});
