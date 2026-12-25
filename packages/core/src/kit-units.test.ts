import { describe, expect, it } from "vitest";
import { unidadesDoNome } from "./kit-units";

describe("unidadesDoNome", () => {
  it.each([
    ["GRAVATA 28  M - 15 UN", 15],
    ["Laço (20) Fuxico - 30 UN", 30],
    ["Bandana - Pcte 20 UN Sortida", 20],
    ["JOGO CAMA EUROPA COM LAÇO (C/ 5 UNID)", 5],
    ["Tapete C/30", 30],
    ["Fralda 12 unidades", 12],
    ["Laço 10UND", 10],
    ["Kit 12 laços", 12],
    ["KIT COM 6 BANDANAS", 6],
    ["Lenço 100 PCS", 100],
  ])("%s → %i", (nome, esperado) => {
    expect(unidadesDoNome(nome)).toBe(esperado);
  });

  it.each(["Gravata 28", "Coleira 28 CM", "Areia 4KG", "Kit Gravatas", "Tapete 60X60", "Laço 1 UN"])(
    "%s → null",
    (nome) => {
      expect(unidadesDoNome(nome)).toBeNull();
    },
  );
});
