import { describe, expect, it } from "vitest";
import type { NoLoja } from "./categorias";
import { montarItensDoFeed, type LinhaCatalogo } from "./feed-google";

const DOMINIO = "www.distribuidorapetshop.com.br";

const no = (id: string, slug: string, nome: string, filhos: NoLoja[] = [], paiId: string | null = null): NoLoja => ({
  id, slug, nome, nivel: paiId ? 2 : 1, paiId, qtd: 1, filhos,
});
const ARVORE: NoLoja[] = [
  no("c1", "caes", "Cães", [no("c2", "caes-coleiras-e-peitorais", "Coleiras e peitorais", [], "c1")]),
];

const linha = (over: Partial<LinhaCatalogo> = {}): LinhaCatalogo => ({
  id: "p1",
  name: "PEITORAL SEDA AZUL",
  reference: "REF1",
  brand: "Comfort",
  description: "Peitoral macio.",
  barcode: "7891000100103",
  productRole: "simple",
  parentId: null,
  stockQty: 10,
  category: { slug: "caes-coleiras-e-peitorais", name: "Coleiras e peitorais" },
  images: ["https://imagedelivery.net/a/1/public", "https://imagedelivery.net/a/2/public"],
  salePrice: 50,
  promoPrice: null,
  channelTitle: null,
  channelDescription: null,
  channelSlug: "peitoral-seda-azul",
  ...over,
});

const montar = (linhas: LinhaCatalogo[]) => montarItensDoFeed(linhas, { dominio: DOMINIO, arvore: ARVORE });

describe("montarItensDoFeed (Distribuidora Pet Shop)", () => {
  it("produto simples: link /slug/p, preço, estoque, categoria e caminho na árvore da loja", () => {
    const [i] = montar([linha()]);
    expect(i).toMatchObject({
      id: "REF1",
      link: "https://www.distribuidorapetshop.com.br/peitoral-seda-azul/p",
      price: 50,
      listPrice: null,
      availability: "in_stock",
      gtin: "7891000100103",
      brand: "Comfort",
      googleProductCategory: 6250,
      productType: "Cães > Coleiras e peitorais",
      imageLink: "https://imagedelivery.net/a/1/public",
      additionalImageLinks: ["https://imagedelivery.net/a/2/public"],
      itemGroupId: null,
    });
  });

  it("promoção válida: cobra o promocional e guarda o preço cheio (igual à página)", () => {
    const [i] = montar([linha({ salePrice: 50, promoPrice: 40 })]);
    expect(i.price).toBe(40);
    expect(i.listPrice).toBe(50);
  });

  it("promoção maior ou igual ao preço de venda é ignorada (a página também ignora)", () => {
    const [i] = montar([linha({ salePrice: 50, promoPrice: 55 })]);
    expect(i.price).toBe(50);
    expect(i.listPrice).toBeNull();
  });

  it("variação: aponta para a página do pai com a variação marcada e herda o que falta", () => {
    const pai = linha({ id: "pai", reference: "PAI", productRole: "parent", salePrice: null, channelSlug: "peitoral-seda" });
    const v = linha({
      id: "v1", reference: "REF-P", productRole: "variant", parentId: "pai", name: "PEITORAL SEDA P",
      brand: null, category: null, images: [], channelSlug: null, barcode: null,
    });
    const itens = montar([pai, v]);
    expect(itens).toHaveLength(1); // o pai não entra: o preço é de cada variação
    expect(itens[0]).toMatchObject({
      id: "REF-P",
      link: "https://www.distribuidorapetshop.com.br/peitoral-seda/p?variante=v1",
      itemGroupId: "PAI",
      brand: "Comfort",
      productType: "Cães > Coleiras e peitorais",
      imageLink: "https://imagedelivery.net/a/1/public",
      gtin: null,
    });
  });

  it("fica de fora: sem slug (não tem página), sem preço, variação sem pai e medicamento veterinário", () => {
    const itens = montar([
      linha({ id: "a", reference: "A", channelSlug: null }),
      linha({ id: "b", reference: "B", salePrice: null }),
      linha({ id: "c", reference: "C", productRole: "variant", parentId: "inexistente" }),
      linha({ id: "d", reference: "D", category: { slug: "veterinaria-vermifugos", name: "Vermífugos" } }),
    ]);
    expect(itens).toEqual([]);
  });

  it("estoque nulo ou zero sai como out_of_stock (a mesma regra da página)", () => {
    expect(montar([linha({ stockQty: null })])[0].availability).toBe("out_of_stock");
    expect(montar([linha({ stockQty: 0 })])[0].availability).toBe("out_of_stock");
  });

  it("EAN inválido não é publicado", () => {
    expect(montar([linha({ barcode: "7890000000001" })])[0].gtin).toBeNull();
  });

  it("título e descrição do canal têm prioridade; sem descrição usa uma padrão", () => {
    const [comCanal] = montar([linha({ channelTitle: "Peitoral Seda Azul", channelDescription: "<p>Texto do canal</p>" })]);
    expect(comCanal.title).toBe("Peitoral Seda Azul");
    expect(comCanal.description).toBe("Texto do canal");
    const [semTexto] = montar([linha({ description: null })]);
    expect(semTexto.description.length).toBeGreaterThan(0);
  });

  it("referência repetida usa o id do produto para não duplicar o g:id", () => {
    const itens = montar([linha({ id: "a", channelSlug: "a" }), linha({ id: "b", channelSlug: "b" })]);
    expect(itens.map((i) => i.id)).toEqual(["REF1", "b"]);
  });
});
