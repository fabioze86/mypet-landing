// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { createNotion } from "./notion-client";
import { fromRichText, toNotionBlock, toRichText } from "./notion-format";

const json = (body: unknown, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });
const rich = (content: string, annotations = {}, href: string | null = null) => ({
  type: "text", plain_text: content, href, annotations,
});
const setup = (...responses: Response[]) => {
  const fetch = vi.fn<typeof globalThis.fetch>();
  for (const response of responses) fetch.mockResolvedValueOnce(response);
  const sleep = vi.fn(async () => {});
  return { fetch, sleep, notion: createNotion({ token: "t", dataSourceId: "ds", fetch, sleep }) };
};

describe("texto formatado", () => {
  it("link do próprio site vira caminho interno, e o contrário", () => {
    expect(fromRichText([rich("x", {}, "https://www.zemann.com.br/guias/a")])).toEqual([{ text: "x", href: "/guias/a" }]);
    expect(fromRichText([rich("x", {}, "https://zemann.com.br")])).toEqual([{ text: "x", href: "/" }]);
    expect(fromRichText([rich("x", {}, "https://zemann.com.br.outro.com/a")])[0].href).toBe("https://zemann.com.br.outro.com/a");
    expect(toRichText([{ text: "x", href: "/guias/a" }])[0]).toMatchObject({
      text: { link: { url: "https://www.zemann.com.br/guias/a" } },
    });
  });

  it("divide texto acima de 2000 caracteres", () => {
    expect(toRichText([{ text: "a".repeat(4500) }])).toHaveLength(3);
  });

  it.each([[{ strikethrough: true }], [{ underline: true }], [{ color: "red" }]])("recusa %o", (annotations) => {
    expect(() => fromRichText([rich("x", annotations)])).toThrow(/"x"/);
  });

  it("recusa menção", () => {
    expect(() => fromRichText([{ ...rich("@Ana"), type: "mention" }])).toThrow(/menção/);
  });
});

describe("cliente", () => {
  it("pagina e lê blocos com filhos e tabela", async () => {
    const { notion, fetch } = setup(
      json({
        results: [{ id: "1", type: "quote", has_children: true, quote: { rich_text: [rich("a")] } }],
        has_more: true, next_cursor: "c",
      }),
      json({ results: [{ id: "3", type: "table", has_children: true, table: { has_column_header: true } }], has_more: false }),
      json({ results: [{ id: "2", type: "paragraph", has_children: false, paragraph: { rich_text: [rich("b")] } }], has_more: false }),
      json({ results: [{ id: "4", type: "table_row", has_children: false, table_row: { cells: [[rich("c")]] } }], has_more: false }),
    );
    expect(await notion.readBlocks("p")).toEqual([
      { type: "quote", spans: [{ text: "a" }], children: [{ type: "paragraph", spans: [{ text: "b" }], children: [] }] },
      { type: "table", rows: [[[{ text: "c" }]]] },
    ]);
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it("bloco sem suporte dá erro com o nome", async () => {
    const { notion } = setup(json({ results: [{ id: "1", type: "image", has_children: false, image: {} }], has_more: false }));
    await expect(notion.readBlocks("p")).rejects.toThrow(/imagem/);
  });

  it("espera o Retry-After e tenta de novo", async () => {
    const { notion, sleep } = setup(json({}, 429, { "retry-after": "2" }), json({ results: [], has_more: false }));
    expect(await notion.listPages()).toEqual([]);
    expect(sleep).toHaveBeenCalledWith(2000);
  });

  it("não repete criação de página depois de erro 5xx", async () => {
    const { notion, fetch } = setup(json({ message: "falhou" }, 503));
    const props = {
      title: "T", slug: "s", kind: "guia" as const, description: "", answer: "", cta: "", related: "", publishedAt: "",
      updatedAt: "", client: "", problem: "", solution: "", impact: "", authorized: false, version: "",
    };
    await expect(notion.createPage(props, "Rascunho", null, [])).rejects.toThrow(/503/);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("markPublished só mexe no status quando pedido", async () => {
    const { notion, fetch } = setup(json({}));
    await notion.markPublished("p", { url: "https://x", publishedAt: "2026-12-27", updatedAt: "2026-12-27", version: "v", setStatus: false });
    const body = JSON.parse(fetch.mock.calls[0][1]!.body as string);
    expect(body.properties).not.toHaveProperty("Status");
    expect(body.properties["Versão no git"].rich_text[0].text.content).toBe("v");
  });

  it("tabela leva as linhas como filhas", () => {
    expect(toNotionBlock({ type: "table", rows: [[[{ text: "a" }], [{ text: "b" }]]] })).toMatchObject({
      type: "table", table: { table_width: 2, has_column_header: true, children: [{ type: "table_row" }] },
    });
  });
});
