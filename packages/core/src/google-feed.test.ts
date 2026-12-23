import { describe, expect, it } from "vitest";
import { categoriaGoogle, corta, feedXml, foraDoFeed, gtinValido, textoLimpo, type ItemFeed } from "./google-feed";

const item: ItemFeed = {
  id: "REF1",
  title: "Peitoral Seda",
  description: "Peitoral para cães.",
  link: "https://loja.com.br/peitoral-seda/p",
  imageLink: "https://img/1.jpg",
  additionalImageLinks: [],
  price: 50,
  availability: "in_stock",
  gtin: null,
  brand: null,
  googleProductCategory: 6250,
  productType: "Cães > Coleiras e peitorais",
  itemGroupId: null,
};

describe("gtinValido", () => {
  it("aceita EAN-13, EAN-8 e GTIN-14 com dígito verificador certo", () => {
    expect(gtinValido("7891000100103")).toBe("7891000100103");
    expect(gtinValido("12345670")).toBe("12345670");
    expect(gtinValido(" 7891000100103 ")).toBe("7891000100103");
  });
  it("recusa dígito errado, só zeros, tamanho errado e vazio", () => {
    expect(gtinValido("7890000000001")).toBeNull();
    expect(gtinValido("0000000000000")).toBeNull();
    expect(gtinValido("12345")).toBeNull();
    expect(gtinValido("SEM-EAN")).toBeNull();
    expect(gtinValido(null)).toBeNull();
  });
});

describe("categoriaGoogle e foraDoFeed", () => {
  it("usa a taxonomia do Google a partir da categoria do hub", () => {
    expect(categoriaGoogle("caes-coleiras-e-peitorais", "PEITORAL SEDA")).toBe(6250);
    expect(categoriaGoogle("caes-coleiras-e-peitorais", "GUIA RETRATIL")).toBe(6249);
    expect(categoriaGoogle(null, "QUALQUER")).toBe(2);
  });
  it("tira medicamento veterinário do feed, mas não o colar elizabetano", () => {
    expect(foraDoFeed("veterinaria-vermifugos")).toBe(true);
    expect(foraDoFeed("veterinaria-colar-elizabetano")).toBe(false);
    expect(foraDoFeed(null)).toBe(false);
  });
});

describe("texto", () => {
  it("tira HTML e corta no limite sem quebrar palavra", () => {
    expect(textoLimpo("<p>Linha&nbsp;1</p><br>Linha 2")).toBe("Linha 1\n\nLinha 2");
    expect(corta("palavra ".repeat(30).trim(), 50).length).toBeLessThanOrEqual(50);
    expect(corta("curto", 50)).toBe("curto");
  });
});

describe("feedXml", () => {
  const loja = { name: "Loja & Cia", domain: "loja.com.br" };

  it("monta o RSS com o namespace g: e escapa o texto", () => {
    const xml = feedXml([{ ...item, title: "Kit <30> & mais" }], loja);
    expect(xml).toContain('xmlns:g="http://base.google.com/ns/1.0"');
    expect(xml).toContain("<title>Loja &amp; Cia</title>");
    expect(xml).toContain("<g:title>Kit &lt;30&gt; &amp; mais</g:title>");
    expect(xml).toContain("<g:price>50.00 BRL</g:price>");
    expect(xml).toContain("<g:condition>new</g:condition>");
  });

  it("sem GTIN e sem marca declara identifier_exists=no", () => {
    expect(feedXml([item], loja)).toContain("<g:identifier_exists>no</g:identifier_exists>");
    expect(feedXml([{ ...item, brand: "Comfort" }], loja)).not.toContain("identifier_exists");
  });

  it("promoção: price é o preço cheio e sale_price o promocional", () => {
    const xml = feedXml([{ ...item, price: 40, listPrice: 50 }], loja);
    expect(xml).toContain("<g:price>50.00 BRL</g:price>");
    expect(xml).toContain("<g:sale_price>40.00 BRL</g:sale_price>");
  });

  it("sem promoção não emite sale_price", () => {
    expect(feedXml([{ ...item, listPrice: null }], loja)).not.toContain("sale_price");
  });
});
