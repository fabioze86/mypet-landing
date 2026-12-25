import { describe, it, expect } from "vitest";
import {
  parsePage,
  pageRange,
  totalPages,
  pickActiveBadge,
  mainImage,
  mapProduct,
  PLACEHOLDER_IMAGE,
  buildCategoryTree,
  flattenCategoryTree,
  collectCategorySubtreeIds,
  getCategoryPath,
  topLevelCategories,
  buildSearchOrFilter,
  productImages,
  bulletsFrom,
  attributesFrom,
  unidadesPorKitFrom,
  UNIDADES_POR_KIT,
  mapVariant,
  type RawProductRow,
  type CategoryNode,
} from "./catalog-utils";
import * as catalogUtils from "./catalog-utils";

describe("parsePage", () => {
  it("retorna 1 para indefinido ou inválido", () => {
    expect(parsePage(undefined)).toBe(1);
    expect(parsePage("abc")).toBe(1);
    expect(parsePage("0")).toBe(1);
    expect(parsePage("-3")).toBe(1);
  });
  it("converte string numérica válida", () => {
    expect(parsePage("4")).toBe(4);
  });
});

describe("pageRange", () => {
  it("calcula o range zero-based do Supabase", () => {
    expect(pageRange(1, 24)).toEqual({ from: 0, to: 23 });
    expect(pageRange(3, 24)).toEqual({ from: 48, to: 71 });
  });
});

describe("totalPages", () => {
  it("arredonda para cima e nunca retorna menos que 1", () => {
    expect(totalPages(0, 24)).toBe(1);
    expect(totalPages(24, 24)).toBe(1);
    expect(totalPages(25, 24)).toBe(2);
  });
});

describe("pickActiveBadge", () => {
  it("retorna null quando não há badges", () => {
    expect(pickActiveBadge(null)).toBeNull();
    expect(pickActiveBadge([])).toBeNull();
  });
  it("escolhe o de maior priority entre os vigentes", () => {
    const badge = pickActiveBadge([
      { code: "novidade", label: "Novidade", kind: "manual", priority: 1, starts_at: null, ends_at: null },
      { code: "escolha_mypet", label: "Escolha da My Pet", kind: "manual", priority: 10, starts_at: null, ends_at: null },
    ]);
    expect(badge).toEqual({ code: "escolha_mypet", label: "Escolha da My Pet" });
  });
  it("ignora badges fora da janela de validade", () => {
    const now = new Date("2026-06-26T12:00:00Z");
    const badge = pickActiveBadge(
      [{ code: "promocao", label: "Promoção", kind: "promocao", priority: 5, starts_at: "2026-07-01T00:00:00Z", ends_at: null }],
      now,
    );
    expect(badge).toBeNull();
  });
});

describe("mainImage", () => {
  it("usa a url de main_image", () => {
    expect(mainImage([{ url: "https://img/x", type: "main_image" }])).toBe("https://img/x");
  });
  it("cai no placeholder quando não há imagem", () => {
    expect(mainImage(null)).toBe(PLACEHOLDER_IMAGE);
    expect(mainImage([])).toBe(PLACEHOLDER_IMAGE);
  });
});

describe("mapProduct", () => {
  it("mapeia campos do Hub para a forma da UI", () => {
    const row: RawProductRow = {
      id: "abc",
      name: "RAÇÃO PREMIUM 15KG",
      reference: "15675",
      brand: "PLAST PET",
      category_id: "cat-1",
      categories: { id: "cat-1", name: "Cães", slug: "caes" },
      product_assets: [{ url: "https://img/x", type: "main_image" }],
      product_badges: [{ code: "novidade", label: "Novidade", kind: "manual", priority: 1, starts_at: null, ends_at: null }],
    };
    expect(mapProduct(row)).toEqual({
      id: "abc",
      name: "RAÇÃO PREMIUM 15KG",
      sku: "15675",
      brand: "PLAST PET",
      img: "https://img/x",
      badge: { code: "novidade", label: "Novidade" },
      salePrice: null,
      priceLabel: null,
      category: { id: "cat-1", name: "Cães", slug: "caes" },
      slug: null,
    });
  });
  it("traz o slug do vínculo com o canal (com ou sem alias ch)", () => {
    const base: RawProductRow = {
      id: "abc", name: "X", reference: null, brand: null, category_id: null, categories: null,
      product_assets: null, product_badges: null,
    };
    expect(mapProduct({ ...base, product_channel_links: [{ channel: "azpetshop", slug: "areia-2kg" }] }).slug).toBe("areia-2kg");
    expect(mapProduct({ ...base, ch: [{ channel: "azpetshop", slug: "areia-4kg" }] }).slug).toBe("areia-4kg");
  });
  it("usa placeholder, sku vazio e categoria nula quando faltam dados", () => {
    const row: RawProductRow = {
      id: "z", name: "CAMA", reference: null, brand: null, category_id: null, categories: null,
      product_assets: null, product_badges: null,
    };
    const p = mapProduct(row);
    expect(p.img).toBe(PLACEHOLDER_IMAGE);
    expect(p.sku).toBe("");
    expect(p.badge).toBeNull();
    expect(p.category).toBeNull();
  });
});

const SAMPLE_CATEGORIES: CategoryNode[] = [
  { id: "c1", parentId: null, slug: "caes", name: "Cães", level: 1, sortOrder: 0 },
  { id: "c2", parentId: "c1", slug: "caes-racao", name: "Ração", level: 2, sortOrder: 0 },
  { id: "c3", parentId: "c2", slug: "caes-racao-seca", name: "Ração Seca", level: 3, sortOrder: 0 },
  { id: "c4", parentId: null, slug: "gatos", name: "Gatos", level: 1, sortOrder: 1 },
];

describe("buildCategoryTree", () => {
  it("agrupa categorias planas em árvore por parentId, preservando a ordem de entrada", () => {
    const tree = buildCategoryTree(SAMPLE_CATEGORIES);
    expect(tree).toEqual([
      {
        id: "c1", parentId: null, slug: "caes", name: "Cães", level: 1, sortOrder: 0,
        children: [
          {
            id: "c2", parentId: "c1", slug: "caes-racao", name: "Ração", level: 2, sortOrder: 0,
            children: [
              { id: "c3", parentId: "c2", slug: "caes-racao-seca", name: "Ração Seca", level: 3, sortOrder: 0, children: [] },
            ],
          },
        ],
      },
      { id: "c4", parentId: null, slug: "gatos", name: "Gatos", level: 1, sortOrder: 1, children: [] },
    ]);
  });

  it("retorna lista vazia para entrada vazia", () => {
    expect(buildCategoryTree([])).toEqual([]);
  });
});

describe("flattenCategoryTree", () => {
  it("achata em profundidade — cada categoria aparece logo após o pai, antes dos irmãos do pai", () => {
    const flat = flattenCategoryTree(buildCategoryTree(SAMPLE_CATEGORIES));
    expect(flat.map((c) => c.id)).toEqual(["c1", "c2", "c3", "c4"]);
  });

  it("não inclui o campo children no resultado achatado", () => {
    const flat = flattenCategoryTree(buildCategoryTree(SAMPLE_CATEGORIES));
    for (const node of flat) {
      expect(node).not.toHaveProperty("children");
    }
  });

  it("retorna lista vazia para árvore vazia", () => {
    expect(flattenCategoryTree([])).toEqual([]);
  });
});

describe("collectCategorySubtreeIds", () => {
  it("devolve o próprio id e todos os descendentes, em profundidade", () => {
    expect(collectCategorySubtreeIds(SAMPLE_CATEGORIES, "c1")).toEqual(["c1", "c2", "c3"]);
  });

  it("devolve só o próprio id quando não há filhos", () => {
    expect(collectCategorySubtreeIds(SAMPLE_CATEGORIES, "c4")).toEqual(["c4"]);
  });
});

describe("getCategoryPath", () => {
  it("devolve o caminho da raiz até o nó, em ordem", () => {
    expect(getCategoryPath(SAMPLE_CATEGORIES, "c3")).toEqual([
      SAMPLE_CATEGORIES[0],
      SAMPLE_CATEGORIES[1],
      SAMPLE_CATEGORIES[2],
    ]);
  });

  it("devolve array de 1 item para uma categoria de nível 1", () => {
    expect(getCategoryPath(SAMPLE_CATEGORIES, "c1")).toEqual([SAMPLE_CATEGORIES[0]]);
  });
});

describe("topLevelCategories", () => {
  it("retorna só as categorias de nível raiz (parentId null), preservando a ordem", () => {
    expect(topLevelCategories(SAMPLE_CATEGORIES)).toEqual([
      SAMPLE_CATEGORIES[0],
      SAMPLE_CATEGORIES[3],
    ]);
  });

  it("retorna lista vazia quando não há categorias de raiz", () => {
    const onlyChildren: CategoryNode[] = [
      { id: "x1", parentId: "root", slug: "x1", name: "X1", level: 2, sortOrder: 0 },
    ];
    expect(topLevelCategories(onlyChildren)).toEqual([]);
  });
});

describe("filterCategoriesWithProducts", () => {
  it("mantém apenas categorias com produtos e seus ancestrais", () => {
    const filter = (catalogUtils as Record<string, unknown>).filterCategoriesWithProducts as
      | ((categories: CategoryNode[], productCategoryIds: Iterable<string>) => CategoryNode[])
      | undefined;
    const visible = filter?.(SAMPLE_CATEGORIES, ["c3"]) ?? SAMPLE_CATEGORIES;

    expect(visible.map((category) => category.id)).toEqual(["c1", "c2", "c3"]);
  });
});

describe("buildSearchOrFilter", () => {
  it("casa nome, marca e referência", () => {
    expect(buildSearchOrFilter("areia")).toBe(
      "name.ilike.*areia*,brand.ilike.*areia*,reference.ilike.*areia*",
    );
  });
  it("sanitiza caracteres que quebram o filtro or()", () => {
    expect(buildSearchOrFilter("  a,b(c)  ")).toBe(
      "name.ilike.*a b c*,brand.ilike.*a b c*,reference.ilike.*a b c*",
    );
  });
});

describe("formatBRL", () => {
  it("formata em reais no padrão pt-BR, igual ao formatPrice", async () => {
    const { formatBRL, formatPrice } = await import("./catalog-utils");
    const normalize = (s: string) => s.replace(/\s/g, " ");
    expect(normalize(formatBRL(899))).toBe("R$ 899,00");
    expect(normalize(formatBRL(1234.5))).toBe("R$ 1.234,50");
    expect(formatBRL(89.9)).toBe(formatPrice(89.9));
  });
});

describe("productImages", () => {
  it("principal primeiro, galeria por sort_order", () => {
    expect(
      productImages([
        { url: "g2", type: "gallery_image", sort_order: 2 },
        { url: "m", type: "main_image", sort_order: 0 },
        { url: "g1", type: "gallery_image", sort_order: 1 },
        { url: "x", type: "video", sort_order: 0 },
      ]),
    ).toEqual(["m", "g1", "g2"]);
  });
  it("sem assets devolve lista vazia", () => {
    expect(productImages(null)).toEqual([]);
  });
});

describe("bulletsFrom", () => {
  it("ordena, descarta vazios e corta em 5", () => {
    const rows = [6, 1, 3, 2, 5, 4].map((n) => ({ text: `b${n}`, sort_order: n }));
    expect(bulletsFrom([...rows, { text: "  ", sort_order: 0 }])).toEqual(["b1", "b2", "b3", "b4", "b5"]);
  });
});

describe("attributesFrom e unidadesPorKitFrom", () => {
  it("lê nome e valor, ignora vazios", () => {
    expect(
      attributesFrom([
        { value: "15", attributes: { name: "Unidades por kit" } },
        { value: "", attributes: { name: "Cor" } },
        { value: "Algodão", attributes: [{ name: "Material" }] },
      ]),
    ).toEqual([
      { name: "Unidades por kit", value: "15" },
      { name: "Material", value: "Algodão" },
    ]);
  });
  it("atributo vence o nome; sem atributo usa o nome; inválido cai no nome", () => {
    expect(unidadesPorKitFrom([{ name: UNIDADES_POR_KIT, value: "12" }], "Kit - 15 UN")).toBe(12);
    expect(unidadesPorKitFrom([], "Kit - 15 UN")).toBe(15);
    expect(unidadesPorKitFrom([{ name: UNIDADES_POR_KIT, value: "abc" }], "Kit - 15 UN")).toBe(15);
    expect(unidadesPorKitFrom([], "Gravata 28")).toBeNull();
  });
  it("atributo 1 quer dizer que não é kit e vence o nome", () => {
    expect(unidadesPorKitFrom([{ name: UNIDADES_POR_KIT, value: "1" }], "Kit - 15 UN")).toBe(1);
  });
});

describe("mapVariant com imagens", () => {
  it("traz images e mantém img como a primeira", () => {
    const v = mapVariant({
      id: "v1", name: "P", reference: "1", barcode: null, variant_axis: null,
      product_assets: [{ url: "g", type: "gallery_image", sort_order: 1 }, { url: "m", type: "main_image", sort_order: 0 }],
    });
    expect(v.images).toEqual(["m", "g"]);
    expect(v.img).toBe("m");
    expect(v.unidadesPorKit).toBeNull();
  });
  it("atributo Unidades por kit vence o nome da variação", () => {
    const v = mapVariant({
      id: "v1", name: "Laço - 30 UN", reference: "1", barcode: null, variant_axis: null, product_assets: null,
      product_attribute_values: [{ value: "12", attributes: { name: UNIDADES_POR_KIT } }],
    });
    expect(v.unidadesPorKit).toBe(12);
  });
});
