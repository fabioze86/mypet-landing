import { describe, it, expect } from "vitest";
import { SITES, FEATURE_REGISTRY, showsListPrice, checkoutOptions, productPath, type SiteId, type Features } from "./features";

describe("features registry", () => {
  it("declara os sites esperados", () => {
    const ids = Object.keys(SITES).sort();
    expect(ids).toEqual(["azpetshop", "buzzpet", "distribuidora", "distribuidoraInstagram", "distribuidoraPetshop", "madpet", "mypet"]);
  });

  it("cada site preenche todas as chaves de Features", () => {
    const featureKeys = FEATURE_REGISTRY.map((f) => f.id).sort();
    for (const siteId of Object.keys(SITES) as SiteId[]) {
      const site = SITES[siteId];
      const siteKeys = Object.keys(site.features).sort();
      expect(siteKeys).toEqual(featureKeys);
    }
  });

  it("cada valor ativo em SITES existe nas opções do FEATURE_REGISTRY", () => {
    for (const siteId of Object.keys(SITES) as SiteId[]) {
      const site = SITES[siteId];
      for (const [featureId, value] of Object.entries(site.features) as [keyof Features, string][]) {
        const def = FEATURE_REGISTRY.find((f) => f.id === featureId);
        expect(def, `sem FeatureDefinition para "${featureId}"`).toBeTruthy();
        const valid = def!.options.some((o) => o.value === value);
        expect(valid, `valor "${value}" inválido para "${featureId}"`).toBe(true);
      }
    }
  });

  it("apps B2B em cotação; azpetshop e distribuidoraInstagram em carrinho", () => {
    expect(SITES.mypet.features.commerce).toBe("quote");
    expect(SITES.distribuidora.features.commerce).toBe("quote");
    expect(SITES.madpet.features.commerce).toBe("quote");
    expect(SITES.azpetshop.features.commerce).toBe("cart");
    expect(SITES.distribuidoraInstagram.features.commerce).toBe("cart");
  });
});

describe("showsListPrice", () => {
  it("true no modo carrinho", () => {
    expect(showsListPrice({ commerce: "cart" })).toBe(true);
  });
  it("false no modo cotação", () => {
    expect(showsListPrice({ commerce: "quote" })).toBe(false);
  });
});

describe("checkoutOptions", () => {
  it("whatsapp (ou ausente) só oferece o WhatsApp", () => {
    expect(checkoutOptions({ commerce: "cart" })).toEqual({ online: false, whatsapp: true });
    expect(checkoutOptions({ commerce: "cart", checkout: "whatsapp" })).toEqual({ online: false, whatsapp: true });
  });

  it("online só oferece o pagamento", () => {
    expect(checkoutOptions({ commerce: "cart", checkout: "online" })).toEqual({ online: true, whatsapp: false });
  });

  it("ambos oferece os dois", () => {
    expect(checkoutOptions({ commerce: "cart", checkout: "ambos" })).toEqual({ online: true, whatsapp: true });
  });

  it("todos os sites no WhatsApp até a azpetshop ter credenciais de pagamento", () => {
    expect(SITES.azpetshop.features.checkout).toBe("whatsapp");
    for (const id of ["mypet", "distribuidora", "madpet", "distribuidoraInstagram"] as const) {
      expect(SITES[id].features.checkout).toBe("whatsapp");
    }
  });

  it("registra a feature checkout com as três opções", () => {
    const def = FEATURE_REGISTRY.find((f) => f.id === "checkout");
    expect(def?.options.map((o) => o.value)).toEqual(["whatsapp", "online", "ambos"]);
  });
});

describe("productPath", () => {
  it("usa o slug quando o site está em productUrl slug e o produto tem slug", () => {
    expect(productPath({ id: "u1", slug: "areia-fina-2kg" }, { productUrl: "slug" })).toBe("/produtos/areia-fina-2kg");
  });
  it("cai para o id sem slug ou com o site em id", () => {
    expect(productPath({ id: "u1", slug: null }, { productUrl: "slug" })).toBe("/produtos/u1");
    expect(productPath({ id: "u1", slug: "x" }, { productUrl: "id" })).toBe("/produtos/u1");
    expect(productPath({ id: "u1", slug: "x" }, {})).toBe("/produtos/u1");
  });
  it("azpetshop e distribuidoraPetshop usam slug", () => {
    for (const id of Object.keys(SITES) as SiteId[]) {
      expect(SITES[id].features.productUrl).toBe(id === "azpetshop" || id === "buzzpet" || id === "distribuidoraPetshop" ? "slug" : "id");
    }
  });
});
