// @vitest-environment node
import matter from "gray-matter";
import { describe, expect, it } from "vitest";
import { CASES_DIR, GUIDES_DIR, parseCaseMeta, parseGuideMeta, readRawContent, type FaqItem } from "../../lib/content";
import { mdxToBlocks } from "./mdx-to-blocks";
import { buildArticle, hashRaw, propsFromFile, sameContent } from "./page-to-article";
import type { Block, PageProps } from "./types";

const blocks: Block[] = [{ type: "paragraph", spans: [{ text: "Corpo." }], children: [] }];
const props: PageProps = {
  title: "Título", slug: "meu-guia", kind: "guia", description: "Descrição.", answer: "Resposta.",
  cta: "", related: "", publishedAt: "", updatedAt: "", client: "", problem: "", solution: "", impact: "",
  authorized: false, version: "",
};
const opts = { today: "2026-12-27", previous: null };
const build = (change: Partial<PageProps>, previous: string | null = null) =>
  buildArticle({ ...props, ...change }, blocks, { ...opts, previous });

describe("textos reais: frontmatter igual depois da ida e volta", () => {
  const files = [
    ...readRawContent(GUIDES_DIR).map((file) => ({ kind: "guia" as const, file })),
    ...readRawContent(CASES_DIR).map((file) => ({ kind: "case" as const, file })),
  ].filter(({ file }) => !file.raw.includes("REVISÃO"));

  it.each(files.map((entry) => [entry.file.slug, entry] as const))("%s", (_slug, { kind, file }) => {
    const parse = kind === "guia" ? parseGuideMeta : parseCaseMeta;
    const body = mdxToBlocks(file.body, (file.data.faq ?? []) as FaqItem[]);
    const article = buildArticle({ ...propsFromFile(kind, file), authorized: kind === "case" }, body, opts);
    const expected = { ...parse(file.slug, file.data), draft: false, updatedAt: opts.today };
    expect(parse(file.slug, matter(article.raw).data)).toEqual(expected);
  });
});

describe("buildArticle", () => {
  it("preenche as datas na primeira publicação", () => {
    expect(build({})).toMatchObject({ publishedAt: "2026-12-27", updatedAt: "2026-12-27" });
  });

  it("sem data no Notion, aproveita a do arquivo já publicado", () => {
    const previous = build({}).raw.replace('publishedAt: "2026-12-27"', 'publishedAt: "2026-12-20"');
    expect(build({}, previous).publishedAt).toBe("2026-12-20");
  });

  it("aspas e dois-pontos no texto não quebram o frontmatter", () => {
    const title = 'Buy Box: o "dono" # do anúncio';
    expect(matter(build({ title }).raw).data.title).toBe(title);
  });

  it.each([
    [{ slug: "" }, /slug/i],
    [{ slug: "Com Espaço" }, /slug/i],
    [{ slug: "../fora" }, /slug/i],
    [{ kind: null }, /Tipo/],
    [{ title: "a".repeat(61) }, /Nome.*61 caracteres/],
    [{ description: "" }, /Descrição/],
    [{ kind: "case" as const }, /Autorizado/],
    [{ answer: "REVISÃO: conferir" }, /REVISÃO/],
    [{ related: "guias/x" }, /Relacionados/],
  ])("recusa %o", (change, message) => {
    expect(() => build(change)).toThrow(message);
  });
});

describe("versão", () => {
  it("não muda com a quebra de linha do Windows", () => {
    expect(hashRaw("a\r\nb")).toBe(hashRaw("a\nb"));
  });

  it("sameContent ignora só updatedAt do frontmatter", () => {
    const raw = build({}).raw;
    expect(sameContent(raw, raw.replace('updatedAt: "2026-12-27"', 'updatedAt: "2026-12-28"'))).toBe(true);
    expect(sameContent(raw, raw.replace("Corpo.", "Outro."))).toBe(false);
  });
});
