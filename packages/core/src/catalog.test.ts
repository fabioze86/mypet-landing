import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("next/cache", () => ({
  cacheLife: () => {},
  cacheTag: () => {},
}));

const calls: Record<string, unknown> = {};
let variantRows: unknown[] = [];
let maybeSingleData: unknown = { stock_qty: 7 };
let rangeRows: unknown[] | null = null;
let productRole = "simple";

type QueryBuilder = {
  select: (...args: unknown[]) => QueryBuilder;
  eq: (...args: unknown[]) => QueryBuilder;
  neq: (...args: unknown[]) => QueryBuilder;
  ilike: (...args: unknown[]) => QueryBuilder;
  in: (...args: unknown[]) => QueryBuilder;
  order: (...args: unknown[]) => QueryBuilder;
  not: (...args: unknown[]) => QueryBuilder;
  is: (...args: unknown[]) => QueryBuilder;
  range: (...args: unknown[]) => Promise<{ data: unknown[]; count: number; error: null }>;
  single: () => Promise<{ data: unknown; error: null }>;
  maybeSingle: () => Promise<{ data: unknown; error: null }>;
  then: (resolve: (value: { data: unknown[]; error: null }) => void) => void;
};

vi.mock("./supabase", () => {
  return {
    getCatalogClient: () => {
      let currentTable = "";
      const builder = {} as QueryBuilder;
      const accumulate = (name: string) => (...args: unknown[]) => {
        calls[name] = [...((calls[name] as unknown[][] | undefined) ?? []), args];
        return builder;
      };
      const chain = (name: string) => (...args: unknown[]) => {
        calls[name] = args;
        return builder;
      };
      builder.select = accumulate("select");
      builder.eq = accumulate("eq");
      builder.neq = chain("neq");
      builder.ilike = chain("ilike");
      builder.or = chain("or");
      builder.in = accumulate("in");
      builder.order = chain("order");
      builder.not = chain("not");
      builder.is = chain("is");
      builder.range = (...args: unknown[]) => {
        calls["range"] = args;
        return Promise.resolve({
          data: rangeRows ?? [
            {
              id: "p1",
              name: "RAÇÃO X",
              reference: "100",
              brand: "NAPI",
              category_id: "cat-1",
              categories: { id: "cat-1", name: "Banho & Tosa", slug: "banho-tosa" },
              product_assets: [{ url: "https://img/1", type: "main_image" }],
              product_badges: null,
            },
          ],
          count: 50,
          error: null,
        });
      };
      builder.maybeSingle = () => Promise.resolve({ data: maybeSingleData, error: null });
      builder.single = () => Promise.resolve({
        data: {
          id: "p1",
          name: "Ração X",
          reference: "100",
          brand: "NAPI",
          description: "Descrição",
          barcode: null,
          weight_kg: null,
          width_cm: null,
          height_cm: null,
          length_cm: null,
          product_role: productRole,
          parent_product_id: null,
          variant_axis: null,
          category_id: "cat-1",
          categories: { id: "cat-1", name: "Banho & Tosa", slug: "banho-tosa" },
          product_assets: [
            { url: "https://img/1", type: "main_image", sort_order: 0 },
            { url: "https://img/g1", type: "gallery_image", sort_order: 1 },
          ],
          product_bullets: [{ text: "Tecido macio", sort_order: 1 }],
          product_attribute_values: [{ value: "15", attributes: { name: "Unidades por kit" } }],
          product_badges: null,
          product_channel_links: [
            { channel: "mypetbrasil", description: "Desc canal", meta_description: "Meta canal", keywords: "k1, k2", title: "Título canal" },
          ],
        },
        error: null,
      });
      builder.then = (resolve) => {
        const data =
          currentTable === "products"
            ? variantRows
            : [
                { id: "cat-1", parent_id: null, slug: "caes", name: "Cães", level: 1, sort_order: 0 },
                { id: "cat-2", parent_id: "cat-1", slug: "caes-racao", name: "Ração", level: 2, sort_order: 1 },
              ];
        resolve({ data, error: null });
      };
      return {
        from: (...args: unknown[]) => {
          currentTable = args[0] as string;
          calls["from"] = args;
          calls["fromAll"] = [...((calls["fromAll"] as unknown[] | undefined) ?? []), args[0]];
          return builder;
        },
      };
    },
  };
});

import { queryCatalog, isProductInChannel, getCategories, getProductById, getChannelCategories, queryCatalogByChannelCategory, getRelatedProducts } from "./catalog";
import * as catalog from "./catalog";

beforeEach(() => {
  for (const k of Object.keys(calls)) delete calls[k];
  variantRows = [];
  maybeSingleData = { stock_qty: 7 };
  rangeRows = null;
  productRole = "simple";
});

const selectContains = (needle: string) =>
  ((calls["select"] as unknown[][] | undefined) ?? []).some((args) => String(args[0]).includes(needle));

describe("queryCatalog", () => {
  it("aplica busca, marca, canal, paginação e mapeia os itens", async () => {
    const result = await queryCatalog({ q: "ração", brand: "NAPI", page: 2, channel: "mypetbrasil" });
    expect(calls["or"]).toEqual(["name.ilike.*ração*,brand.ilike.*ração*,reference.ilike.*ração*"]);
    expect(calls["eq"]).toContainEqual(["status", "active"]);
    expect(calls["neq"]).toEqual(["product_role", "variant"]);
    expect(calls["eq"]).toContainEqual(["brand", "NAPI"]);
    expect(calls["eq"]).toContainEqual(["product_channel_links.channel", "mypetbrasil"]);
    expect(selectContains("product_channel_links")).toBe(true);
    expect(calls["range"]).toEqual([24, 47]);
    expect(result.total).toBe(50);
    expect(result.totalPages).toBe(3);
    expect(result.items[0]).toMatchObject({
      id: "p1",
      sku: "100",
      img: "https://img/1",
      category: { id: "cat-1", name: "Banho & Tosa", slug: "banho-tosa" },
    });
    for (const item of result.items) expect(item.hasVariants).toBeUndefined();
  });
});

describe("filtro de foto", () => {
  it("photo=with exige foto via inner join e não usa anti-join", async () => {
    await queryCatalog({ page: 1, channel: "mypetbrasil", photo: "with" });
    expect(selectContains("product_assets!inner(url, type)")).toBe(true);
    expect(calls["is"]).toBeUndefined();
  });

  it("photo=without filtra quem não tem asset e respeita o pageSize", async () => {
    const result = await queryCatalog({ page: 1, channel: "mypetbrasil", photo: "without", pageSize: 200 });
    expect(selectContains("product_assets!inner")).toBe(false);
    expect(calls["is"]).toEqual(["product_assets", null]);
    expect(calls["range"]).toEqual([0, 199]);
    expect(result.totalPages).toBe(1);
  });

  it("sem photo mantém a consulta antiga", async () => {
    await queryCatalog({ page: 1, channel: "mypetbrasil" });
    expect(selectContains("product_assets!inner")).toBe(false);
    expect(calls["is"]).toBeUndefined();
  });

  it("categoria do canal também aplica o anti-join", async () => {
    await queryCatalogByChannelCategory({ channel: "ffa_fabrica", categoryId: "c1", page: 1, photo: "without" });
    expect(calls["is"]).toEqual(["product_assets", null]);
  });
});

describe("preço inicial de produto-pai", () => {
  it("usa a variação mais barata e identifica o valor como inicial", async () => {
    variantRows = [
      {
        id: "v1",
        parent_product_id: "p1",
        name: "Ração X 2 kg",
        reference: "100-2",
        brand: "NAPI",
        category_id: "cat-1",
        product_assets: [],
        product_badges: null,
        product_channel_prices: [{ channel: "ffa_fabrica", sale_price: "59.90" }],
      },
      {
        id: "v2",
        parent_product_id: "p1",
        name: "Ração X 10 kg",
        reference: "100-10",
        brand: "NAPI",
        category_id: "cat-1",
        product_assets: [],
        product_badges: null,
        product_channel_prices: [{ channel: "ffa_fabrica", sale_price: "119.90" }],
      },
    ];

    const result = await queryCatalog({ page: 1, channel: "ffa_fabrica" });

    expect(result.items[0]).toMatchObject({
      salePrice: 59.9,
      priceLabel: "A partir de R$ 59,90",
      hasVariants: true,
    });
  });

  it("divide os ids em blocos para a URL não estourar", async () => {
    rangeRows = Array.from({ length: 250 }, (_, i) => ({
      id: `p${i}`,
      name: `Produto ${i}`,
      reference: String(i),
      brand: null,
      category_id: null,
      categories: null,
      product_assets: null,
      product_badges: null,
    }));
    variantRows = [
      { parent_product_id: "p249", reference: "249A", product_channel_prices: [{ sale_price: "12.50" }] },
    ];

    const r = await queryCatalog({ page: 1, pageSize: 1000, channel: "azpetshop" });

    const blocos = (calls["in"] as unknown[][])
      .filter((args) => args[0] === "parent_product_id")
      .map((args) => args[1] as string[]);
    expect(blocos.map((ids) => ids.length)).toEqual([100, 100, 50]);
    expect(blocos.flat()).toEqual(r.items.map((item) => item.id));
    expect(r.items.find((item) => item.id === "p249")?.hasVariants).toBe(true);
  });
});

describe("queryCatalog com filtro de categoria", () => {
  it("filtra por categoryId quando informado", async () => {
    await queryCatalog({ page: 1, channel: "mypetbrasil", categoryId: "cat-9" });
    expect(calls["eq"]).toContainEqual(["category_id", "cat-9"]);
  });

  it("filtra por uma lista de categoryIds (subárvore) quando informado um array", async () => {
    await queryCatalog({ page: 1, channel: "mypetbrasil", categoryId: ["cat-9", "cat-10", "cat-11"] });
    expect(calls["in"]).toContainEqual(["category_id", ["cat-9", "cat-10", "cat-11"]]);
  });
});

describe("getProductById", () => {
  it("inclui category_id e categories no select e no retorno", async () => {
    const product = await getProductById("p1", "mypetbrasil");
    expect(selectContains("category_id")).toBe(true);
    expect(selectContains("categories(id, name, slug)")).toBe(true);
    expect(product).toMatchObject({
      categoryId: "cat-1",
      category: { id: "cat-1", name: "Banho & Tosa", slug: "banho-tosa" },
    });
    expect(product?.channelDescription).toBe("Desc canal");
    expect(product?.channelMetaDescription).toBe("Meta canal");
    expect(product?.channelKeywords).toBe("k1, k2");
    expect(product?.channelTitle).toBe("Título canal");
    expect(product?.stockQty).toBe(7);
  });

  it("traz galeria, destaques, atributos e unidades por kit", async () => {
    const product = await getProductById("p1", "mypetbrasil");
    expect(selectContains("product_assets(url, type, sort_order)")).toBe(true);
    expect(selectContains("product_bullets(text, sort_order)")).toBe(true);
    expect(selectContains("product_attribute_values(value, attributes(name))")).toBe(true);
    expect(product?.images).toEqual(["https://img/1", "https://img/g1"]);
    expect(product?.bullets).toEqual(["Tecido macio"]);
    expect(product?.attributes).toEqual([{ name: "Unidades por kit", value: "15" }]);
    expect(product?.unidadesPorKit).toBe(15);
  });

  it("variação sem foto própria herda as do pai; com foto, mantém a sua", async () => {
    productRole = "parent";
    const variant = { reference: "1", barcode: null, variant_axis: null, product_channel_prices: [] };
    variantRows = [
      { ...variant, id: "v1", name: "Kit - 10 UN", product_assets: [] },
      { ...variant, id: "v2", name: "Kit - 20 UN", product_assets: [{ url: "https://img/v2", type: "main_image" }] },
    ];
    const product = await getProductById("p1", "mypetbrasil");
    const variantsSelect = (calls["select"] as unknown[][])
      .map((args) => String(args[0]))
      .find((select) => select.includes("variant_axis, stock_qty"));
    expect(variantsSelect).toContain("product_attribute_values(value, attributes(name))");
    expect(product?.variants[0]).toMatchObject({
      img: "https://img/1",
      images: ["https://img/1", "https://img/g1"],
      unidadesPorKit: 10,
    });
    expect(product?.variants[1]).toMatchObject({ img: "https://img/v2", images: ["https://img/v2"], unidadesPorKit: 20 });
  });
});


describe("getCategories", () => {
  it("consulta a tabela categories e mapeia parent_id para parentId", async () => {
    const categories = await getCategories();
    expect(calls["from"]).toEqual(["categories"]);
    expect(categories).toEqual([
      { id: "cat-1", parentId: null, slug: "caes", name: "Cães", level: 1, sortOrder: 0 },
      { id: "cat-2", parentId: "cat-1", slug: "caes-racao", name: "Ração", level: 2, sortOrder: 1 },
    ]);
  });
});

describe("getChannelCategories", () => {
  it("consulta somente as categorias do canal e as mapeia como categorias principais", async () => {
    const categories = await getChannelCategories("ffa_fabrica");

    expect(calls["from"]).toEqual(["channel_categories"]);
    expect(calls["eq"]).toContainEqual(["channel", "ffa_fabrica"]);
    expect(categories).toEqual([
      { id: "cat-1", parentId: null, slug: "caes", name: "Cães", level: 1, sortOrder: 0 },
      { id: "cat-2", parentId: null, slug: "caes-racao", name: "Ração", level: 1, sortOrder: 1 },
    ]);
  });
});

describe("queryCatalogByChannelCategory", () => {
  it("restringe a consulta ao produto associado Ã  categoria e ao canal", async () => {
    const result = await queryCatalogByChannelCategory({ channel: "ffa_fabrica", categoryId: "channel-cat-1", page: 1 });

    expect(calls["eq"]).toContainEqual(["product_channel_categories.channel", "ffa_fabrica"]);
    expect(calls["eq"]).toContainEqual(["product_channel_categories.category_id", "channel-cat-1"]);
    expect(selectContains("product_channel_categories!inner")).toBe(true);
    expect(result.total).toBe(50);
  });
});

describe("getProductCategoryIds", () => {
  it("retorna as categorias distintas dos produtos ativos disponíveis no canal", async () => {
    variantRows = [{ category_id: "cat-1" }, { category_id: "cat-1" }, { category_id: null }];
    const getProductCategoryIds = (catalog as Record<string, unknown>).getProductCategoryIds as
      | ((channel: string) => Promise<string[]>)
      | undefined;
    const categoryIds = await (getProductCategoryIds?.("ffa_fabrica") ?? Promise.resolve([]));

    expect(categoryIds).toEqual(["cat-1"]);
    expect(calls["from"]).toEqual(["products"]);
    expect(calls["eq"]).toContainEqual(["status", "active"]);
    expect(calls["eq"]).toContainEqual(["product_channel_links.channel", "ffa_fabrica"]);
  });
});

describe("getCategoriesWithProducts", () => {
  it("mantém uma categoria pai visível quando o produto está em sua subcategoria", async () => {
    variantRows = [{ category_id: "cat-2" }];
    const getCategoriesWithProducts = (catalog as Record<string, unknown>).getCategoriesWithProducts as
      | ((channel: string) => Promise<{ id: string }[]>)
      | undefined;
    const categories = await (getCategoriesWithProducts?.("ffa_fabrica") ?? Promise.resolve([]));

    expect(categories.map((category) => category.id)).toEqual(["cat-1", "cat-2"]);
  });
});

describe("alsoInChannel", () => {
  it("queryCatalog filtra pelo segundo canal com alias", async () => {
    await queryCatalog({ page: 1, channel: "mypetbrasil", alsoInChannel: "ffa_fabrica" });
    expect(selectContains("fab:product_channel_links!inner(channel)")).toBe(true);
    expect(calls["eq"]).toContainEqual(["fab.channel", "ffa_fabrica"]);
    // O embed principal também precisa de alias: sem ele o PostgREST aplica
    // "product_channel_links.channel" aos dois embeds e a vitrine fica vazia.
    expect(selectContains("ch:product_channel_links!inner(channel, slug)")).toBe(true);
    expect(calls["eq"]).toContainEqual(["ch.channel", "mypetbrasil"]);
  });

  it("sem alsoInChannel, a consulta não muda", async () => {
    await queryCatalog({ page: 1, channel: "mypetbrasil" });
    expect(selectContains("fab:")).toBe(false);
    expect(
      ((calls["eq"] as unknown[][] | undefined) ?? []).some((args) => args[0] === "fab.channel"),
    ).toBe(false);
  });

  it("isProductInChannel", async () => {
    maybeSingleData = { product_id: "p1" };
    expect(await isProductInChannel("p1", "ffa_fabrica")).toBe(true);
    expect(calls["eq"]).toContainEqual(["channel", "ffa_fabrica"]);
    maybeSingleData = null;
    expect(await isProductInChannel("p2", "ffa_fabrica")).toBe(false);
  });
});

describe("getRelatedProducts", () => {
  const row = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    name: id,
    reference: id,
    brand: null,
    category_id: "cat-1",
    categories: null,
    product_assets: [{ url: `https://img/${id}`, type: "main_image" }],
    product_badges: null,
    product_channel_prices: [{ channel: "buzzpet", sale_price: 10 }],
    stock_qty: 5,
    ...extra,
  });

  it("sem categoria devolve vazio sem consultar", async () => {
    expect(await getRelatedProducts(null, "buzzpet", "p1")).toEqual([]);
    expect(calls["from"]).toBeUndefined();
  });

  it("filtra pela categoria e exclui o próprio produto, sem preço e esgotado", async () => {
    rangeRows = [
      row("p1"),
      row("p2"),
      row("sem-preco", { product_channel_prices: [] }),
      row("esgotado", { stock_qty: 0 }),
      row("pai", { stock_qty: 0 }),
    ];
    variantRows = [{ parent_product_id: "pai", product_channel_prices: [{ sale_price: 8 }] }];
    const items = await getRelatedProducts("cat-1", "buzzpet", "p1", 8);
    expect(items.map((i) => i.id)).toEqual(["p2", "pai"]);
    expect(calls["eq"]).toContainEqual(["category_id", "cat-1"]);
    expect(selectContains("product_assets!inner")).toBe(true);
  });

  it("respeita o limite e pede uma página de limite x 3", async () => {
    rangeRows = [row("p2"), row("p3"), row("p4")];
    const items = await getRelatedProducts("cat-1", "buzzpet", "p1", 2);
    expect(items.map((i) => i.id)).toEqual(["p2", "p3"]);
    expect(calls["range"]).toEqual([0, 5]);
  });
});
