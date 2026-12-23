import { describe, it, expect } from "vitest";
import {
  productJsonLd,
  productGroupJsonLd,
  breadcrumbJsonLd,
  canonicalUrl,
  organizationJsonLd,
  jsonLdScript,
  metaDescription,
  nomeLegivel,
  faqPageJsonLd,
  type PdpProductForSeo,
} from "./seo";
import type { ClientConfig } from "./theme";

describe("canonicalUrl", () => {
  it("monta a URL absoluta a partir de domain e path", () => {
    expect(canonicalUrl("mypetbrasil.com.br", "/produtos/p1")).toBe(
      "https://mypetbrasil.com.br/produtos/p1",
    );
  });
});

describe("productJsonLd", () => {
  const base: PdpProductForSeo = {
    id: "p1",
    name: "Ração X",
    brand: "NAPI",
    description: "Ração premium",
    img: "https://img/p1.jpg",
    productRole: "simple",
    variants: [],
  };

  it("retorna null quando o produto é parent (usa productGroupJsonLd)", () => {
    expect(productJsonLd({ ...base, productRole: "parent" }, "dominio.com")).toBeNull();
  });

  it("monta Product com todos os campos quando presentes", () => {
    expect(productJsonLd(base, "dominio.com")).toEqual({
      "@context": "https://schema.org",
      "@type": "Product",
      name: "Ração X",
      sku: "p1",
      brand: { "@type": "Brand", name: "NAPI" },
      description: "Ração premium",
      image: "https://img/p1.jpg",
      url: "https://dominio.com/produtos/p1",
    });
  });

  it("omite brand e description quando ausentes", () => {
    const product: PdpProductForSeo = { ...base, brand: null, description: null };
    const result = productJsonLd(product, "dominio.com") as Record<string, unknown>;
    expect(result.brand).toBeUndefined();
    expect(result.description).toBeUndefined();
    expect(result.image).toBe("https://img/p1.jpg");
  });
});

describe("productJsonLd offers", () => {
  const base: PdpProductForSeo = {
    id: "p1",
    name: "Produto",
    brand: "NAPI",
    description: "desc",
    img: "https://img/p1.jpg",
    productRole: "simple",
    variants: [],
  };
  it("sem offers por padrão (compat)", () => {
    const r = productJsonLd(base, "d.com") as Record<string, unknown>;
    expect(r.offers).toBeUndefined();
  });
  it("inclui offers InStock quando offers:true, com preço e estoque", () => {
    const r = productJsonLd(
      { ...base, sku: "REF1", barcode: "7891000100103", salePrice: 94.9, stockQty: 5 },
      "d.com",
      { offers: true },
    ) as Record<string, any>;
    expect(r.sku).toBe("REF1");
    expect(r.gtin).toBe("7891000100103");
    expect(r.offers.priceCurrency).toBe("BRL");
    expect(r.offers.price).toBe("94.90");
    expect(r.offers.availability).toBe("https://schema.org/InStock");
    expect(r.offers.itemCondition).toBe("https://schema.org/NewCondition");
  });
  it("EAN com dígito verificador errado não vai para o JSON-LD (o Google reprova o item)", () => {
    const r = productJsonLd({ ...base, barcode: "7890000000001" }, "d.com") as Record<string, unknown>;
    expect(r.gtin).toBeUndefined();
    expect(r.gtin13).toBeUndefined();
  });
  it("OutOfStock quando estoque 0", () => {
    const r = productJsonLd(
      { ...base, salePrice: 10, stockQty: 0 },
      "d.com",
      { offers: true },
    ) as Record<string, any>;
    expect(r.offers.availability).toBe("https://schema.org/OutOfStock");
  });
  it("preço zero não emite offers", () => {
    const r = productJsonLd({ ...base, salePrice: 0, stockQty: 5 }, "d.com", { offers: true }) as Record<string, unknown>;
    expect(r.offers).toBeUndefined();
  });
  it("sem preço não emite offers mesmo com offers:true", () => {
    const r = productJsonLd({ ...base, stockQty: 5 }, "d.com", { offers: true }) as Record<string, unknown>;
    expect(r.offers).toBeUndefined();
  });
});

describe("breadcrumbJsonLd", () => {
  it("monta itemListElement com posição 1-indexada", () => {
    const items = [
      { name: "Início", path: "/" },
      { name: "Ração", path: "/categoria/racao" },
      { name: "Ração X", path: "/produtos/p1" },
    ];
    expect(breadcrumbJsonLd(items, "dominio.com")).toEqual({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Início", item: "https://dominio.com/" },
        { "@type": "ListItem", position: 2, name: "Ração", item: "https://dominio.com/categoria/racao" },
        { "@type": "ListItem", position: 3, name: "Ração X", item: "https://dominio.com/produtos/p1" },
      ],
    });
  });
});

describe("jsonLdScript", () => {
  it("neutraliza uma sequência </script> sem alterar o conteúdo semântico", () => {
    const payload = { name: "</script><script>alert(1)</script>" };
    const html = jsonLdScript(payload);
    expect(html).not.toContain("</script>");
    expect(JSON.parse(html)).toEqual(payload);
  });
});

describe("organizationJsonLd", () => {
  it("monta Organization com nome, url e logo (imagem OG gerada)", () => {
    const config = { name: "My Pet Brasil", domain: "mypetbrasil.com.br" } as ClientConfig;
    expect(organizationJsonLd(config)).toEqual({
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "My Pet Brasil",
      url: "https://mypetbrasil.com.br",
      logo: "https://mypetbrasil.com.br/opengraph-image",
    });
  });

  it("inclui dados legais quando informados", () => {
    const config = { name: "AZ Pet Shop", domain: "www.azpetshop.com.br" } as ClientConfig;
    const ld = organizationJsonLd(config, {
      legalName: "Empresa Ltda",
      taxID: "11222333000181",
      email: "contato@x.com",
      telephone: "+5511999990000",
      address: { streetAddress: "Rua A, 1", addressLocality: "São Paulo", addressRegion: "SP", postalCode: "01000-000" },
    });
    expect(ld).toMatchObject({
      legalName: "Empresa Ltda",
      taxID: "11222333000181",
      email: "contato@x.com",
      telephone: "+5511999990000",
      address: { "@type": "PostalAddress", addressCountry: "BR", addressLocality: "São Paulo" },
    });
  });
});

describe("metaDescription", () => {
  it("usa o fallback quando vazio", () => {
    expect(metaDescription("", "fallback")).toBe("fallback");
    expect(metaDescription(null, "fallback")).toBe("fallback");
  });
  it("remove HTML e colapsa espaços", () => {
    expect(metaDescription("<p>Olá  <b>mundo</b></p>", "fb")).toBe("Olá mundo");
  });
  it("trunca em ~155 chars com reticências", () => {
    const out = metaDescription("x".repeat(200), "fb");
    expect(out.endsWith("…")).toBe(true);
    expect(out.length).toBeLessThanOrEqual(156);
  });
});

describe("productGroupJsonLd com offers", () => {
  const variant = (id: string, salePrice: number | null, stockQty: number | null) => ({
    id, name: `V ${id}`, sku: id, barcode: null, img: "https://img/v.jpg",
    axis: [{ eixo: "Tamanho", valor: id }], salePrice, priceLabel: null, stockQty,
  });
  const parent: PdpProductForSeo = {
    id: "p1", name: "Peitoral", brand: null, description: null, img: "https://img/p.jpg",
    productRole: "parent", variants: [variant("P", 39.9, 3), variant("M", null, 0)],
  };

  it("sem a opção, as variações não levam preço (sites B2B continuam iguais)", () => {
    const ld = productGroupJsonLd(parent, "loja.com")!;
    expect(ld.hasVariant[0]).not.toHaveProperty("offers");
  });

  it("com offers: true, variação com preço leva Offer e a sem preço não", () => {
    const ld = productGroupJsonLd(parent, "loja.com", { offers: true })!;
    expect(ld.hasVariant[0]).toMatchObject({
      offers: { price: "39.90", priceCurrency: "BRL", availability: "https://schema.org/InStock" },
    });
    expect(ld.hasVariant[1]).not.toHaveProperty("offers");
  });
});

describe("productJsonLd: marca genérica e política de devolução", () => {
  const base: PdpProductForSeo = {
    id: "p1",
    name: "Produto",
    brand: "MARCA PRÓPRIA",
    description: null,
    img: "https://img/p1.jpg",
    productRole: "simple",
    variants: [],
    salePrice: 10,
    stockQty: 3,
  };

  it("não publica marca genérica como Brand", () => {
    for (const brand of ["MARCA PRÓPRIA", "Marca propria", "SEM MARCA", "GENERICO", "  "]) {
      const r = productJsonLd({ ...base, brand }, "d.com") as Record<string, unknown>;
      expect(r.brand).toBeUndefined();
    }
  });

  it("põe hasMerchantReturnPolicy na oferta quando returnPolicy é informada", () => {
    const r = productJsonLd(base, "d.com", { offers: true, returnPolicy: { days: 7 } }) as Record<string, any>;
    expect(r.offers.hasMerchantReturnPolicy).toEqual({
      "@type": "MerchantReturnPolicy",
      applicableCountry: "BR",
      returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
      merchantReturnDays: 7,
      returnMethod: "https://schema.org/ReturnByMail",
      returnFees: "https://schema.org/FreeReturn",
    });
  });

  it("variações do ProductGroup também levam a política", () => {
    const group = productGroupJsonLd(
      {
        ...base,
        productRole: "parent",
        variants: [
          { id: "v1", name: "P", sku: "S1", barcode: null, img: "/v1.jpg", axis: [{ eixo: "tamanho", valor: "P" }], salePrice: 10, stockQty: 1 },
        ] as PdpProductForSeo["variants"],
      },
      "d.com",
      { offers: true, returnPolicy: { days: 7 } },
    ) as Record<string, any>;
    expect(group.hasVariant[0].offers.hasMerchantReturnPolicy.merchantReturnDays).toBe(7);
  });
});

describe("nomeLegivel", () => {
  it("tira a caixa alta e separa a unidade", () => {
    expect(nomeLegivel("AREIA BIONATURE WISECAT FINA 2KG")).toBe("Areia Bionature Wisecat Fina 2 kg");
  });
  it("mantém conectivos em minúsculo, tamanhos e códigos em maiúsculo", () => {
    expect(nomeLegivel("COLEIRA NEON PP 35CM VERDE")).toBe("Coleira Neon PP 35 cm Verde");
    expect(nomeLegivel("COMED MELANINA 260ML (C-01)")).toBe("Comed Melanina 260 ml (C-01)");
    expect(nomeLegivel("TAPETE HIG BENETTO 28 UNID 55X60")).toBe("Tapete Hig Benetto 28 Unid 55x60");
    expect(nomeLegivel("SHAMPOO PARA CAES 5L")).toBe("Shampoo para Caes 5 L");
    expect(nomeLegivel("AREIA 1,5KG")).toBe("Areia 1,5 kg");
  });
  it("não mexe em nome que já tem minúsculas", () => {
    expect(nomeLegivel("Tapete Higiênico Benetto 30un")).toBe("Tapete Higiênico Benetto 30un");
  });
});

describe("URL do produto no schema", () => {
  const base: PdpProductForSeo = {
    id: "p1", name: "X", brand: null, description: null, img: "/x.jpg", productRole: "simple", variants: [],
  };
  it("usa o slug quando informado", () => {
    const r = productJsonLd({ ...base, slug: "areia-2kg" }, "d.com") as Record<string, unknown>;
    expect(r.url).toBe("https://d.com/produtos/areia-2kg");
  });
  it("cai para o id sem slug", () => {
    const r = productJsonLd(base, "d.com") as Record<string, unknown>;
    expect(r.url).toBe("https://d.com/produtos/p1");
  });
});

describe("faqPageJsonLd", () => {
  it("monta FAQPage com Question e Answer", () => {
    expect(faqPageJsonLd([{ pergunta: "Pode ir no vaso?", resposta: "Depende do fabricante." }])).toEqual({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        { "@type": "Question", name: "Pode ir no vaso?", acceptedAnswer: { "@type": "Answer", text: "Depende do fabricante." } },
      ],
    });
  });
});

describe("opts.path", () => {
  const simples = {
    id: "p1", name: "Peitoral Seda", brand: "Distribuidora", description: null, img: "https://img.test/p1.jpg",
    productRole: "simple" as const, variants: [], sku: "PS1", salePrice: 29.9, stockQty: 3, slug: "peitoral-seda",
  };

  it("productJsonLd usa o caminho informado", () => {
    const ld = productJsonLd(simples, "www.distribuidorapetshop.com.br", { offers: true, path: "/peitoral-seda/p" });
    expect(ld?.url).toBe("https://www.distribuidorapetshop.com.br/peitoral-seda/p");
  });

  it("productGroupJsonLd usa o caminho nas variações", () => {
    const pai = {
      ...simples, productRole: "parent" as const,
      variants: [{ id: "v1", name: "Peitoral Seda P", sku: "PS1P", barcode: null, img: "https://img.test/v1.jpg", axis: [{ eixo: "Tamanho", valor: "P" }], salePrice: 29.9, priceLabel: "R$ 29,90", stockQty: 2 }],
    };
    const ld = productGroupJsonLd(pai, "www.distribuidorapetshop.com.br", { path: "/peitoral-seda/p" });
    expect(ld?.url).toBe("https://www.distribuidorapetshop.com.br/peitoral-seda/p");
    expect(ld?.hasVariant[0].url).toBe("https://www.distribuidorapetshop.com.br/peitoral-seda/p?variante=v1");
  });

  it("sem path, mantém /produtos/<slug>", () => {
    expect(productJsonLd(simples, "www.azpetshop.com.br")?.url).toBe("https://www.azpetshop.com.br/produtos/peitoral-seda");
  });
});
