import { describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));

const query = {
  select: vi.fn(),
  eq: vi.fn(),
  then: vi.fn(),
};
query.select.mockReturnValue(query);
query.eq.mockReturnValue(query);

vi.mock("./supabase", () => ({
  getHubClient: () => ({ from: vi.fn(() => query) }),
}));

import {
  applySurcharge,
  formatRegion,
  getRegionalPricing,
  parseRegion,
  resolveSurcharge,
  type RegionalPriceRule,
} from "./pricing";

describe("regional pricing", () => {
  it("prioriza a exceção exata sobre a regra nacional", () => {
    expect(resolveSurcharge([
      { channel: "mypetbrasil", uf: null, area: null, surchargePct: 3 },
      { channel: "mypetbrasil", uf: "RJ", area: "interior", surchargePct: 8 },
    ], "RJ", "interior")).toBe(8);
  });

  it("usa zero sem regra nacional e arredonda a centavos", () => {
    expect(resolveSurcharge([], "BA", "capital")).toBe(0);
    expect(applySurcharge(19.99, 8)).toBe(21.59);
  });

  it("rejeita região fora das 27 UFs", () => {
    expect(parseRegion("XX:capital")).toBeNull();
  });

  it("aceita apenas regiões válidas e formata a área", () => {
    expect(parseRegion("RJ:interior")).toEqual({ uf: "RJ", area: "interior" });
    expect(parseRegion("rj:interior")).toBeNull();
    expect(parseRegion("RJ:Interior")).toBeNull();
    expect(parseRegion("RJ:interior:extra")).toBeNull();
    expect(formatRegion({ uf: "RJ", area: "interior" })).toBe("RJ — Interior");
  });

  it("consulta e mapeia regras regionais", async () => {
    query.then.mockImplementationOnce((resolve: (result: unknown) => void) =>
      resolve({ data: [{ channel: "mypetbrasil", uf: "RJ", area: "interior", surcharge_pct: "8.5" }], error: null }),
    );
    await expect(getRegionalPricing("mypetbrasil")).resolves.toEqual<RegionalPriceRule[]>([
      { channel: "mypetbrasil", uf: "RJ", area: "interior", surchargePct: 8.5 },
    ]);
    expect(query.select).toHaveBeenCalledWith("channel, uf, area, surcharge_pct");
    expect(query.eq).toHaveBeenCalledWith("channel", "mypetbrasil");
  });

  it("rejects when the pricing rules query fails instead of returning a cacheable zero-rule result", async () => {
    query.then.mockImplementationOnce((resolve: (result: unknown) => void) =>
      resolve({ data: null, error: { message: "offline" } }),
    );
    await expect(getRegionalPricing("mypetbrasil")).rejects.toThrow(
      "Não foi possível carregar as regras de preço regional",
    );
  });
});
