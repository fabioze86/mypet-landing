import { describe, it, expect } from "vitest";
import {
  categoriaGoogle,
  escapaXml,
  feedXml,
  foraDoFeed,
  gtinValido,
  montarItensDoFeed,
  textoLimpo,
  type LinhaCatalogo,
} from "./feed-google";

const DOMINIO = "www.azpetshop.com.br";

function linha(over: Partial<LinhaCatalogo> = {}): LinhaCatalogo {
  return {
    id: "11111111-1111-1111-1111-111111111111",
    name: "MORDEDOR BOLA TPR M-125",
    reference: "REF1",
    brand: "NAPI",
    description: null,
    barcode: "7891000315507",
    productRole: "simple",
    parentId: null,
    stockQty: 5,
    category: { slug: "caes-brinquedos", name: "Brinquedos" },
    images: ["https://imagedelivery.net/x/a/public"],
    salePrice: 19.9,
    channelTitle: "Mordedor Bola para Cães Napi",
    channelDescription: "Bola de borracha.",
    channelSlug: "mordedor-bola-napi",
    ...over,
  };
}

describe("gtinValido", () => {
  it("aceita GTIN-13 e GTIN-8 com dígito certo", () => {
    expect(gtinValido("7891000315507")).toBe("7891000315507");
    expect(gtinValido("96385074")).toBe("96385074");
    expect(gtinValido(" 7891000315507 ")).toBe("7891000315507");
  });
  it("recusa dígito errado, tamanho errado, letras e zeros", () => {
    expect(gtinValido("7891000315508")).toBeNull();
    expect(gtinValido("12345")).toBeNull();
    expect(gtinValido("789100031550A")).toBeNull();
    expect(gtinValido("0000000000000")).toBeNull();
    expect(gtinValido(null)).toBeNull();
  });
});

describe("categoriaGoogle", () => {
  it.each([
    ["caes-higiene-tapete-higienico", "TAPETE HIGIENICO C/30", 6846],
    ["caes-higiene-acessorios", "FRALDA DESCARTAVEL P", 499900],
    ["gatos-banheiros-e-areias", "AREIA MY PET MANDIOCA 4KG", 4999],
    ["gatos-banheiros-e-areias", "BANDEJA GATO AZUL", 5000],
    ["caes-brinquedos", "MORDEDOR", 5010],
    ["gatos-brinquedos", "VARINHA", 5001],
    ["caes-petiscos-e-snacks-bifinhos-e-snacks-macios", "BIFINHO", 5011],
    ["gatos-petiscos", "SACHE", 5002],
    ["caes-comedouros-e-bebedouros", "COMEDOURO INOX", 6252],
    ["caes-moda-e-conforto-camas-e-colchonetes", "CAMA", 4434],
    ["caes-moda-e-conforto-lacos-e-gravatas", "LACO", 5004],
    ["guias-coleiras-e-peitorais-guias", "GUIA RETRATIL", 6249],
    ["guias-coleiras-e-peitorais-peitorais", "CONJUNTO GUIA E PEITORAL", 6250],
    ["guias-coleiras-e-peitorais-focinheiras", "FOCINHEIRA", 5144],
    ["banho-tosa-shampoos-profissionais-pro", "SHAMPOO 5L", 6406],
    ["caes-higiene-colonias-e-perfumes", "COLONIA", 503733],
    ["caes-escovas-pentes-e-rasqueadeiras", "RASQUEADEIRA", 6385],
    ["veterinaria-colar-elizabetano", "COLAR", 5145],
    ["roedores-alimentos-acessorios-higiene-e-gaiolas", "GAIOLA", 5013],
    ["aquarismo-equipamentos-e-filtragem", "FILTRO", 5020],
    ["caes-qualquer-outra", "X", 5],
    [null, "X", 2],
  ])("%s / %s → %i", (slug, nome, id) => {
    expect(categoriaGoogle(slug, nome)).toBe(id);
  });
});

describe("foraDoFeed", () => {
  it("tira medicamentos e mantém o colar elizabetano", () => {
    expect(foraDoFeed("veterinaria-antiparasitarios")).toBe(true);
    expect(foraDoFeed("veterinaria-vermifugos")).toBe(true);
    expect(foraDoFeed("veterinaria-medicamentos-veterinarios")).toBe(true);
    expect(foraDoFeed("veterinaria-colar-elizabetano")).toBe(false);
    expect(foraDoFeed("caes-brinquedos")).toBe(false);
    expect(foraDoFeed(null)).toBe(false);
  });
});

describe("textoLimpo", () => {
  it("tira HTML e mantém parágrafos", () => {
    expect(textoLimpo("<p>Linha 1</p><p>Linha&nbsp;2<br>fim</p>")).toBe("Linha 1\nLinha 2\nfim");
    expect(textoLimpo(null)).toBe("");
  });
});

describe("montarItensDoFeed", () => {
  it("produto simples com os campos da página", () => {
    const [item] = montarItensDoFeed([linha()], DOMINIO);
    expect(item).toMatchObject({
      id: "REF1",
      title: "Mordedor Bola para Cães Napi",
      description: "Bola de borracha.",
      link: "https://www.azpetshop.com.br/produtos/mordedor-bola-napi",
      imageLink: "https://imagedelivery.net/x/a/public",
      price: 19.9,
      availability: "in_stock",
      gtin: "7891000315507",
      brand: "NAPI",
      googleProductCategory: 5010,
      productType: "Brinquedos para cachorro",
      itemGroupId: null,
    });
  });

  it("entra sem estoque (out_of_stock) e fica fora sem preço", () => {
    const itens = montarItensDoFeed(
      [
        linha({ id: "a", reference: "A", stockQty: 0 }),
        linha({ id: "b", reference: "B", stockQty: null }),
        linha({ id: "c", reference: "C", salePrice: null }),
        linha({ id: "d", reference: "D", salePrice: 0 }),
      ],
      DOMINIO,
    );
    expect(itens.map((i) => [i.id, i.availability])).toEqual([
      ["A", "out_of_stock"],
      ["B", "out_of_stock"],
    ]);
  });

  it("sem título do canal usa o nome legível; sem descrição monta uma", () => {
    const [item] = montarItensDoFeed(
      [linha({ channelTitle: null, channelDescription: null, description: null })],
      DOMINIO,
    );
    expect(item.title).toBe("Mordedor Bola Tpr M-125");
    expect(item.description).toBe("Mordedor Bola Tpr M-125, da marca NAPI.");
  });

  it("marca genérica não sai; sem GTIN e sem marca declara identifier_exists=no", () => {
    const [item] = montarItensDoFeed([linha({ brand: "Marca própria", barcode: "123" })], DOMINIO);
    expect(item.brand).toBeNull();
    expect(item.gtin).toBeNull();
    expect(feedXml([item], { name: "AZ", domain: DOMINIO })).toContain(
      "<g:identifier_exists>no</g:identifier_exists>",
    );
  });

  it("sem foto: item entra sem image_link (o Merchant Center mostra no diagnóstico)", () => {
    const [item] = montarItensDoFeed([linha({ images: ["/placeholder-produto.svg"] })], DOMINIO);
    expect(item.imageLink).toBeNull();
  });

  it("variação aponta para a página do pai com ?variante e herda dados do pai", () => {
    const pai = linha({
      id: "pai",
      reference: "PAI",
      productRole: "parent",
      salePrice: null,
      channelSlug: "colonia-x",
      category: { slug: "caes-higiene-colonias-e-perfumes", name: "Colônias" },
      channelDescription: "Colônia suave.",
    });
    const variacao = linha({
      id: "var1",
      reference: "VAR1",
      productRole: "variant",
      parentId: "pai",
      name: "COLONIA X 120ML",
      channelTitle: null,
      channelDescription: null,
      channelSlug: null,
      brand: null,
      category: null,
      images: [],
    });
    const itens = montarItensDoFeed([pai, variacao], DOMINIO);
    expect(itens).toHaveLength(1);
    expect(itens[0]).toMatchObject({
      id: "VAR1",
      link: "https://www.azpetshop.com.br/produtos/colonia-x?variante=var1",
      itemGroupId: "PAI",
      brand: "NAPI",
      description: "Colônia suave.",
      imageLink: "https://imagedelivery.net/x/a/public",
      googleProductCategory: 503733,
    });
  });

  it("variação sem o pai no canal fica fora", () => {
    const itens = montarItensDoFeed([linha({ productRole: "variant", parentId: "sumiu" })], DOMINIO);
    expect(itens).toEqual([]);
  });

  it("medicamento fica fora", () => {
    const itens = montarItensDoFeed(
      [linha({ category: { slug: "veterinaria-vermifugos", name: "Vermífugos" } })],
      DOMINIO,
    );
    expect(itens).toEqual([]);
  });

  it("referência repetida cai para o uuid (g:id único)", () => {
    const itens = montarItensDoFeed(
      [linha({ id: "x1", reference: "R" }), linha({ id: "x2", reference: "R" })],
      DOMINIO,
    );
    expect(itens.map((i) => i.id)).toEqual(["R", "x2"]);
  });
});

describe("feedXml", () => {
  it("gera RSS com namespace g: e preço em BRL", () => {
    const xml = feedXml(montarItensDoFeed([linha()], DOMINIO), { name: "AZ Pet Shop", domain: DOMINIO });
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('xmlns:g="http://base.google.com/ns/1.0"');
    expect(xml).toContain("<g:price>19.90 BRL</g:price>");
    expect(xml).toContain("<g:condition>new</g:condition>");
    expect(xml).toContain("<g:google_product_category>5010</g:google_product_category>");
    expect(xml).not.toContain("identifier_exists");
  });

  it("escapa caracteres especiais e tira controle", () => {
    expect(escapaXml(`A & B <c> "d" 'e'\u0007`)).toBe("A &amp; B &lt;c&gt; &quot;d&quot; &apos;e&apos;");
  });
});
