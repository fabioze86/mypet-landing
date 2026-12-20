import { describe, expect, it } from "vitest";
import { estadoSetas, passoDaPagina } from "./carrossel";

describe("estadoSetas", () => {
  it("no início só avança", () => expect(estadoSetas(0, 1000, 2500)).toEqual({ voltar: false, avancar: true }));
  it("no meio faz os dois", () => expect(estadoSetas(1020, 1000, 2500)).toEqual({ voltar: true, avancar: true }));
  it("no fim só volta (tolerância de arredondamento)", () => expect(estadoSetas(1498, 1000, 2500)).toEqual({ voltar: true, avancar: false }));
  it("sem rolagem não faz nada", () => expect(estadoSetas(0, 1000, 1000)).toEqual({ voltar: false, avancar: false }));
});

describe("passoDaPagina", () => {
  it("anda a largura do trilho mais um espaço entre cards", () => expect(passoDaPagina(1000, 20)).toBe(1020));
});
