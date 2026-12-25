import { describe, expect, it } from "vitest";
import { pdpSpecs } from "./specs";
import type { PdpData } from "./types";

const base: PdpData = {
  id: "p", name: "Kit", sku: "22836", brand: null, barcode: "7890000000001", img: "m", images: ["m"],
  salePrice: 20.9, unidadesPorKit: 15, bullets: [], variants: [],
  attributes: [{ name: "Unidades por kit", value: "15" }, { name: "Material", value: "Algodão" }],
  weight_kg: 0.2, width_cm: 10, height_cm: null, length_cm: 30,
};

describe("pdpSpecs", () => {
  it("lista o que existe, sem repetir unidades por kit", () => {
    expect(pdpSpecs(base)).toEqual([
      { label: "Código", value: "22836" },
      { label: "EAN", value: "7890000000001" },
      { label: "Unidades por kit", value: "15" },
      { label: "Peso", value: "0,2 kg" },
      { label: "Largura", value: "10 cm" },
      { label: "Comprimento", value: "30 cm" },
      { label: "Material", value: "Algodão" },
    ]);
  });

  it("produto mínimo: lista vazia", () => {
    expect(pdpSpecs({ ...base, sku: "", barcode: null, unidadesPorKit: null, attributes: [], weight_kg: null, width_cm: null, length_cm: null })).toEqual([]);
  });
});
