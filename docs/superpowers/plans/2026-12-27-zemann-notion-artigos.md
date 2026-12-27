# Zemann: artigos editados no Notion — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** publicar no zemann.com.br os guias e cases editados no Notion quando o status vira "Aprovado".

**Architecture:** scripts em `apps/zemann/scripts/notion/` convertem blocos do Notion em `.mdx` (via mdast, que cuida do escape) e o contrário. Um workflow do GitHub Actions busca os aprovados, valida, faz o commit na main e devolve o status ao Notion. O site não muda: continua lendo `.mdx`.

**Tech Stack:** TypeScript, tsx, vitest, unified/remark, @mdx-js/mdx, API do Notion por `fetch`, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-27-zemann-notion-artigos-design.md`

## Global Constraints

- Trabalhar direto na main, sem worktree. Push só com ok do Fábio.
- Não alterar `lib/content.ts` nem as páginas do site.
- API do Notion: cabeçalho `Notion-Version: 2025-09-03`.
- Todo erro mostrado no Notion é em português e diz o que corrigir.
- Nada do Notion é descartado em silêncio: bloco ou formatação sem suporte dá erro.
- O repositório é público: log de página recusada mostra só o ID da página, nunca título, slug ou texto.
- `title` até 55 caracteres e `description` até 160 (já validados em `lib/content.ts`).
- Comandos rodam em `C:\Projetos\mypet-landing`, salvo indicação.
- Commits terminam com `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.

## Arquivos

Em `apps/zemann/scripts/notion/`:

| Arquivo | Responsabilidade |
|---|---|
| `types.ts` | Tipos `Span`, `Block`, `PageProps`, `PageRecord` e `ArticleError` |
| `blocks-to-mdx.ts` | Blocos → corpo e FAQ; checagem de segurança do MDX |
| `mdx-to-blocks.ts` | Corpo e FAQ → blocos |
| `page-to-article.ts` | Propriedades ↔ frontmatter, validação e hash |
| `notion-format.ts` | JSON da API ↔ tipos internos |
| `notion-client.ts` | Chamadas HTTP ao Notion |
| `publish.ts` | Regras da rotina, com dependências injetadas |
| `repo.ts` | Arquivos, git, testes e build |
| `publish-cli.ts`, `import-cli.ts` | Entradas de linha de comando |

Também: `.github/workflows/zemann-notion.yml`, `apps/zemann/package.json`, `apps/zemann/vitest.config.ts`, `apps/zemann/.env.example`, `apps/zemann/README.md`.

---

### Task 1: Conversão entre blocos e MDX

**Files:**
- Modify: `apps/zemann/package.json`, `apps/zemann/vitest.config.ts`
- Create: `apps/zemann/scripts/notion/types.ts`, `blocks-to-mdx.ts`, `mdx-to-blocks.ts`
- Test: `apps/zemann/scripts/notion/convert.test.ts`

**Interfaces:**
- Consumes: `readRawContent(dir)`, `GUIDES_DIR`, `CASES_DIR`, `FaqItem` de `lib/content.ts`.
- Produces: `blocksToMdx(blocks: Block[]): { body: string; faq: FaqItem[] }`, `assertSafeMdx(body: string): void`, `mdxToBlocks(body: string, faq: FaqItem[]): Block[]`, tipos de `types.ts`.

- [ ] **Step 1: Instalar dependências e incluir os scripts nos testes**

```bash
pnpm --filter zemann add -D tsx@4.23.9 unified@^11.0.5 remark-parse@^11.0.0 remark-stringify@^11.0.0 remark-mdx@^3.1.1 unist-util-visit@^5.0.0 @mdx-js/mdx@^3.1.1 @types/mdast@^4.0.4
```

Em `apps/zemann/vitest.config.ts`, trocar a linha `include`:

```ts
    include: ["app/**/*.test.{ts,tsx}", "lib/**/*.test.{ts,tsx}", "scripts/**/*.test.ts"],
```

- [ ] **Step 2: Criar `types.ts`**

```ts
export type Span = { text: string; bold?: boolean; italic?: boolean; code?: boolean; href?: string };

export type TextBlockType =
  | "paragraph"
  | "heading_2"
  | "heading_3"
  | "bulleted_list_item"
  | "numbered_list_item"
  | "quote"
  | "callout";

export type Block =
  | { type: TextBlockType; spans: Span[]; children: Block[] }
  | { type: "table"; rows: Span[][][] }
  | { type: "divider" };

export type Kind = "guia" | "case";

export type PageProps = {
  title: string;
  slug: string;
  kind: Kind | null;
  description: string;
  answer: string;
  cta: string;
  related: string;
  publishedAt: string;
  updatedAt: string;
  client: string;
  problem: string;
  solution: string;
  impact: string;
  authorized: boolean;
  version: string;
};

export type PageRecord = { id: string; status: string; props: PageProps };

/** Problema que quem edita consegue corrigir no Notion. A mensagem aparece na página. */
export class ArticleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ArticleError";
  }
}
```

- [ ] **Step 3: Escrever os testes que falham (`convert.test.ts`)**

```ts
// @vitest-environment node
import { evaluate } from "@mdx-js/mdx";
import { createElement } from "react";
import * as runtime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import remarkGfm from "remark-gfm";
import { describe, expect, it } from "vitest";
import { CASES_DIR, GUIDES_DIR, readRawContent, type FaqItem } from "../../lib/content";
import { blocksToMdx } from "./blocks-to-mdx";
import { mdxToBlocks } from "./mdx-to-blocks";
import type { Block, Span, TextBlockType } from "./types";

const b = (type: TextBlockType, spans: Span[] | string, children: Block[] = []): Block => ({
  type,
  spans: typeof spans === "string" ? [{ text: spans }] : spans,
  children,
});

async function html(body: string): Promise<string> {
  const { default: Content } = await evaluate(body, { ...runtime, remarkPlugins: [remarkGfm] });
  const Pendente = (props: { children?: React.ReactNode }) => createElement("mark", null, props.children);
  return renderToStaticMarkup(createElement(Content, { components: { Pendente } })).replace(/\s+/g, " ");
}

describe("textos reais: ida e volta", () => {
  const files = [...readRawContent(GUIDES_DIR), ...readRawContent(CASES_DIR)];

  it("encontra os textos", () => expect(files.length).toBeGreaterThanOrEqual(12));

  it.each(files.map((file) => [file.slug, file] as const))("%s", async (_slug, file) => {
    const faq = (file.data.faq ?? []) as FaqItem[];
    // Notas REVISÃO viram callout e, de propósito, impedem a publicação.
    const blocks = mdxToBlocks(file.body, faq).filter((block) => block.type !== "callout");
    const result = blocksToMdx(blocks);
    expect(result.faq).toEqual(faq);
    expect(await html(result.body)).toBe(await html(file.body));
  });
});

describe("blocksToMdx", () => {
  it("nunca deixa texto virar código", async () => {
    const out = blocksToMdx([b("paragraph", "Use {process.env.X} e <script>alert(1)</script>")]);
    expect(await html(out.body)).toContain("{process.env.X} e &lt;script&gt;");
  });

  it("recusa parágrafo que o MDX leria como import ou export", () => {
    expect(() => blocksToMdx([b("paragraph", 'import x from "node:fs"')])).toThrow(/import/);
    expect(() => blocksToMdx([b("paragraph", "export const x = 1")])).toThrow(/export/);
  });

  it("marcadores viram Pendente, sozinhos ou no meio do texto", () => {
    expect(blocksToMdx([b("paragraph", "[PREENCHER]")]).body).toContain("<Pendente>");
    const out = blocksToMdx([b("paragraph", "Antes [CONFERIR: regra] depois")]);
    expect(out.body).toMatch(/Antes <Pendente>.*CONFERIR: regra.*<\/Pendente> depois/);
  });

  it("tira o espaço de dentro do negrito e mantém o link inteiro", async () => {
    const out = blocksToMdx([
      b("paragraph", [
        { text: "um " },
        { text: "dois ", bold: true },
        { text: "três", href: "/guias/x" },
        { text: " quatro", href: "/guias/x", italic: true },
      ]),
    ]);
    expect(await html(out.body)).toBe(
      '<p>um <strong>dois</strong> <a href="/guias/x">três <em>quatro</em></a></p>',
    );
  });

  it("separa o FAQ do corpo", () => {
    const out = blocksToMdx([
      b("paragraph", "Corpo"),
      b("heading_2", "Perguntas frequentes"),
      b("heading_3", "Pergunta?"),
      b("paragraph", "Resposta."),
    ]);
    expect(out.body.trim()).toBe("Corpo");
    expect(out.faq).toEqual([{ q: "Pergunta?", a: "Resposta." }]);
  });

  it.each([
    ["callout", [b("callout", "REVISÃO: conferir")], /destaque/],
    ["link inseguro", [b("paragraph", [{ text: "x", href: "javascript:alert(1)" }])], /link/i],
    ["parágrafo recuado", [b("paragraph", "x", [b("paragraph", "y")])], /recuado/],
    ["pergunta sem resposta", [b("heading_2", "Perguntas frequentes"), b("heading_3", "P?")], /resposta/],
    [
      "título depois do FAQ",
      [
        b("heading_2", "Perguntas frequentes"),
        b("heading_3", "P?"),
        b("paragraph", "R"),
        b("heading_2", "Outra seção"),
      ],
      /última seção/,
    ],
    [
      "formatação no FAQ",
      [
        b("heading_2", "Perguntas frequentes"),
        b("heading_3", "P?"),
        b("paragraph", [{ text: "R", bold: true }]),
      ],
      /formatação/,
    ],
    ["página vazia", [b("paragraph", "")], /vazia/],
  ] as [string, Block[], RegExp][])("recusa %s", (_name, blocks, message) => {
    expect(() => blocksToMdx(blocks)).toThrow(message);
  });
});

describe("mdxToBlocks", () => {
  it("nota REVISÃO vira callout", () => {
    expect(mdxToBlocks("{/* REVISÃO: Fábio */}", [])).toEqual([b("callout", "REVISÃO: Fábio")]);
  });

  it("recusa sintaxe que não sabe converter", () => {
    expect(() => mdxToBlocks("![foto](/x.png)", [])).toThrow(/image/);
    expect(() => mdxToBlocks("# Título 1", [])).toThrow(/título/i);
  });
});
```

- [ ] **Step 4: Rodar e ver falhar**

Run: `pnpm --filter zemann exec vitest run scripts/notion/convert.test.ts`
Expected: FAIL, `blocks-to-mdx` não encontrado.

- [ ] **Step 5: Criar `blocks-to-mdx.ts`**

```ts
import type { List, ListItem, PhrasingContent, Root, RootContent, TableRow } from "mdast";
import remarkGfm from "remark-gfm";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import remarkStringify from "remark-stringify";
import { unified } from "unified";
import { visit } from "unist-util-visit";
import type { FaqItem } from "../../lib/content";
import { ArticleError, type Block, type Span } from "./types";

const FAQ_TITLE = "perguntas frequentes";
const MARKER = /(\[(?:PREENCHER|CONFERIR)(?::[^\]]*)?\])/;
const SAFE_LINK = /^(https?:\/\/|mailto:|\/(?!\/))/i;

const plain = (spans: Span[]) => spans.map((span) => span.text).join("");
const oneLine = (spans: Span[]) => spans.map((span) => ({ ...span, text: span.text.replace(/\s*\n\s*/g, " ") }));

// Markdown não aceita espaço colado por dentro da marca (**assim **).
function splitEdges(span: Span): Span[] {
  if (!span.bold && !span.italic) return [span];
  const [, before, middle, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(span.text)!;
  return [{ text: before, href: span.href }, { ...span, text: middle }, { text: after, href: span.href }].filter(
    (part) => part.text !== "",
  );
}

function textNodes(text: string): PhrasingContent[] {
  return text.split(MARKER).flatMap((part, index): PhrasingContent[] => {
    if (part === "") return [];
    if (index % 2 === 1) {
      return [
        { type: "mdxJsxTextElement", name: "Pendente", attributes: [], children: [{ type: "text", value: part }] },
      ] as unknown as PhrasingContent[];
    }
    return part
      .split("\n")
      .flatMap((line, i): PhrasingContent[] => [
        ...(i > 0 ? [{ type: "break" } as const] : []),
        ...(line ? [{ type: "text", value: line } as const] : []),
      ]);
  });
}

function styled(span: Span): PhrasingContent[] {
  let nodes: PhrasingContent[] = span.code ? [{ type: "inlineCode", value: span.text }] : textNodes(span.text);
  if (span.italic) nodes = [{ type: "emphasis", children: nodes }];
  if (span.bold) nodes = [{ type: "strong", children: nodes }];
  return nodes;
}

function phrasing(spans: Span[]): PhrasingContent[] {
  const parts = spans.filter((span) => span.text !== "").flatMap(splitEdges);
  const out: PhrasingContent[] = [];
  for (let i = 0; i < parts.length; ) {
    const href = parts[i].href;
    if (!href) {
      out.push(...styled(parts[i++]));
      continue;
    }
    if (!SAFE_LINK.test(href)) {
      throw new ArticleError(`Link não aceito em "${parts[i].text}": use https://, mailto: ou um caminho do site.`);
    }
    const children: PhrasingContent[] = [];
    while (i < parts.length && parts[i].href === href) children.push(...styled(parts[i++]));
    out.push({ type: "link", url: href, children } as PhrasingContent);
  }
  return out;
}

function flow(blocks: Block[]): RootContent[] {
  const out: RootContent[] = [];
  for (const block of blocks) {
    if (block.type === "divider") {
      out.push({ type: "thematicBreak" });
      continue;
    }
    if (block.type === "table") {
      const rows: TableRow[] = block.rows.map((row) => ({
        type: "tableRow",
        children: row.map((cell) => ({ type: "tableCell", children: phrasing(oneLine(cell)) })),
      }));
      out.push({ type: "table", children: rows });
      continue;
    }
    const { type, spans, children } = block;
    if (type === "callout") {
      throw new ArticleError(`Remova o destaque (nota interna) antes de aprovar: "${plain(spans).slice(0, 80)}"`);
    }
    if (type === "bulleted_list_item" || type === "numbered_list_item") {
      const ordered = type === "numbered_list_item";
      const nested = flow(children);
      const item: ListItem = {
        type: "listItem",
        spread: nested.some((node) => node.type !== "list"),
        children: [{ type: "paragraph", children: phrasing(spans) }, ...nested] as ListItem["children"],
      };
      const last = out.at(-1);
      if (last?.type === "list" && last.ordered === ordered) last.children.push(item);
      else out.push({ type: "list", ordered, spread: false, children: [item] } satisfies List);
      continue;
    }
    if (type === "quote") {
      const first = phrasing(spans);
      const paragraphs: RootContent[] = first.length ? [{ type: "paragraph", children: first }] : [];
      out.push({ type: "blockquote", children: [...paragraphs, ...flow(children)] } as RootContent);
      continue;
    }
    if (children.length > 0) {
      throw new ArticleError(`Tire o conteúdo recuado ou recolhido dentro de "${plain(spans).slice(0, 80)}".`);
    }
    if (type === "paragraph") {
      if (plain(spans).trim() !== "") out.push({ type: "paragraph", children: phrasing(spans) });
      continue;
    }
    if (plain(spans).trim() === "") throw new ArticleError("Há um título vazio na página.");
    out.push({ type: "heading", depth: type === "heading_2" ? 2 : 3, children: phrasing(oneLine(spans)) });
  }
  return out;
}

function faqText(spans: Span[]): string {
  if (spans.some((span) => span.bold || span.italic || span.code || span.href)) {
    throw new ArticleError(`O FAQ não aceita formatação nem link: "${plain(spans).slice(0, 80)}"`);
  }
  return plain(spans).trim();
}

function parseFaq(blocks: Block[]): FaqItem[] {
  const items: { q: string; a: string[] }[] = [];
  for (const block of blocks) {
    if (block.type === "paragraph" && plain(block.spans).trim() === "" && block.children.length === 0) continue;
    if (block.type === "heading_2") {
      throw new ArticleError('"Perguntas frequentes" precisa ser a última seção da página.');
    }
    if (block.type === "heading_3" && block.children.length === 0) {
      items.push({ q: faqText(block.spans), a: [] });
    } else if (block.type === "paragraph" && block.children.length === 0 && items.length > 0) {
      items.at(-1)!.a.push(faqText(block.spans));
    } else {
      throw new ArticleError("No FAQ, use título 3 para a pergunta e parágrafos simples para a resposta.");
    }
  }
  return items.map(({ q, a }) => {
    if (q === "" || a.length === 0) throw new ArticleError(`Pergunta do FAQ sem texto ou sem resposta: "${q}"`);
    return { q, a: a.join("\n\n") };
  });
}

/** Segunda barreira: o MDX gerado só pode conter texto e <Pendente>. */
export function assertSafeMdx(body: string): void {
  let tree: Root;
  try {
    tree = unified().use(remarkParse).use(remarkGfm).use(remarkMdx).parse(body);
  } catch {
    throw new ArticleError('Um trecho seria lido como código. Confira parágrafos que começam com "import" ou "export".');
  }
  visit(tree, (node) => {
    const { type, name, attributes } = node as { type: string; name?: string; attributes?: unknown[] };
    if (type === "mdxjsEsm") {
      throw new ArticleError('Um parágrafo não pode começar com "import" ou "export": reescreva o início.');
    }
    const pendente = type.startsWith("mdxJsx") && name === "Pendente" && attributes?.length === 0;
    if (type === "html" || (type.startsWith("mdx") && !pendente)) {
      throw new ArticleError("A página contém um trecho que seria lido como código.");
    }
  });
}

export function blocksToMdx(blocks: Block[]): { body: string; faq: FaqItem[] } {
  const faqAt = blocks.findIndex(
    (block) => block.type === "heading_2" && plain(block.spans).trim().toLowerCase() === FAQ_TITLE,
  );
  const content = faqAt < 0 ? blocks : blocks.slice(0, faqAt);
  const faq = faqAt < 0 ? [] : parseFaq(blocks.slice(faqAt + 1));
  const root: Root = { type: "root", children: flow(content) };
  if (root.children.length === 0) throw new ArticleError("A página está vazia.");
  const body = unified()
    .use(remarkStringify, { bullet: "-", rule: "-", emphasis: "*", listItemIndent: "one" })
    .use(remarkGfm)
    .use(remarkMdx)
    .stringify(root);
  assertSafeMdx(body);
  return { body, faq };
}
```

- [ ] **Step 6: Criar `mdx-to-blocks.ts`**

```ts
import type { Nodes, PhrasingContent, RootContent } from "mdast";
import remarkGfm from "remark-gfm";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";
import type { FaqItem } from "../../lib/content";
import type { Block, Span, TextBlockType } from "./types";

type Style = Omit<Span, "text">;
type Loose = { type: string; name?: string; value?: string; children?: PhrasingContent[] };

function unsupported(node: { type: string }): never {
  throw new Error(`Sintaxe sem conversão para o Notion: ${node.type}`);
}

function spans(nodes: PhrasingContent[], style: Style = {}): Span[] {
  return nodes.flatMap((node): Span[] => {
    if (node.type === "text") return [{ text: node.value.replace(/\n/g, " "), ...style }];
    if (node.type === "break") return [{ text: "\n", ...style }];
    if (node.type === "inlineCode") return [{ text: node.value, ...style, code: true }];
    if (node.type === "strong") return spans(node.children, { ...style, bold: true });
    if (node.type === "emphasis") return spans(node.children, { ...style, italic: true });
    if (node.type === "link") return spans(node.children, { ...style, href: node.url });
    const loose = node as unknown as Loose;
    if (loose.type === "mdxJsxTextElement" && loose.name === "Pendente") return spans(loose.children ?? [], style);
    return unsupported(node);
  });
}

const text = (type: TextBlockType, content: Span[], children: Block[] = []): Block => ({
  type,
  spans: content,
  children,
});

function toBlocks(nodes: Nodes[]): Block[] {
  return nodes.flatMap((node): Block[] => {
    switch (node.type) {
      case "paragraph":
        return [text("paragraph", spans(node.children))];
      case "heading":
        if (node.depth !== 2 && node.depth !== 3) throw new Error(`Só títulos 2 e 3; achei título ${node.depth}`);
        return [text(node.depth === 2 ? "heading_2" : "heading_3", spans(node.children))];
      case "thematicBreak":
        return [{ type: "divider" }];
      case "table":
        return [{ type: "table", rows: node.children.map((row) => row.children.map((cell) => spans(cell.children))) }];
      case "blockquote":
      case "listItem": {
        const [first, ...rest] = node.children;
        if (first?.type !== "paragraph") return unsupported(first ?? node);
        // O tipo do item é ajustado pelo caso "list".
        return [text("quote", spans(first.children), toBlocks(rest))];
      }
      case "list": {
        if ((node.start ?? 1) !== 1) throw new Error("Lista numerada precisa começar em 1");
        const type = node.ordered ? "numbered_list_item" : "bulleted_list_item";
        return toBlocks(node.children).map((item) => ({ ...item, type }) as Block);
      }
      default: {
        const loose = node as unknown as Loose;
        const comment = /^\/\*([\s\S]*)\*\/$/.exec(loose.value?.trim() ?? "");
        if (loose.type === "mdxFlowExpression" && comment) return [text("callout", [{ text: comment[1].trim() }])];
        if (loose.type === "mdxJsxFlowElement" && loose.name === "Pendente") {
          // <Pendente> sozinho na linha: os filhos vêm como parágrafo ou como texto.
          return (loose.children ?? []).flatMap((child) =>
            (child.type as string) === "paragraph"
              ? toBlocks([child as unknown as RootContent])
              : [text("paragraph", spans([child]))],
          );
        }
        return unsupported(node);
      }
    }
  });
}

export function mdxToBlocks(body: string, faq: FaqItem[]): Block[] {
  const tree = unified().use(remarkParse).use(remarkGfm).use(remarkMdx).parse(body);
  const blocks = toBlocks(tree.children);
  if (faq.length === 0) return blocks;
  return [
    ...blocks,
    text("heading_2", [{ text: "Perguntas frequentes" }]),
    ...faq.flatMap(({ q, a }) => [
      text("heading_3", [{ text: q }]),
      ...a.split("\n\n").map((part) => text("paragraph", [{ text: part }])),
    ]),
  ];
}
```

- [ ] **Step 7: Rodar e ver passar**

Run: `pnpm --filter zemann exec vitest run scripts/notion/convert.test.ts`
Expected: PASS. Se um texto real divergir, corrigir o conversor, nunca o texto.

- [ ] **Step 8: Commit**

```bash
git add apps/zemann/package.json apps/zemann/vitest.config.ts apps/zemann/scripts/notion pnpm-lock.yaml
git commit -m "feat(zemann): conversão dos artigos entre blocos do Notion e MDX"
```

---

### Task 2: Propriedades, validação e versão

**Files:**
- Create: `apps/zemann/scripts/notion/page-to-article.ts`
- Test: `apps/zemann/scripts/notion/page-to-article.test.ts`

**Interfaces:**
- Consumes: Task 1 (`blocksToMdx`, tipos); `parseGuideMeta`, `parseCaseMeta` de `lib/content.ts`.
- Produces:
  - `buildArticle(props: PageProps, blocks: Block[], opts: { today: string; previous: string | null }): Article`
  - `type Article = { kind: Kind; slug: string; raw: string; publishedAt: string; updatedAt: string }`
  - `propsFromFile(kind: Kind, file: RawContent): PageProps`
  - `hashRaw(raw: string): string`, `sameContent(a: string, b: string): boolean`, `publicUrl(kind: Kind, slug: string): string`

- [ ] **Step 1: Escrever os testes que falham**

```ts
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
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm --filter zemann exec vitest run scripts/notion/page-to-article.test.ts`
Expected: FAIL, `page-to-article` não encontrado.

- [ ] **Step 3: Criar `page-to-article.ts`**

```ts
import { createHash } from "node:crypto";
import matter from "gray-matter";
import { ContentError, parseCaseMeta, parseGuideMeta, type FaqItem, type RawContent } from "../../lib/content";
import { siteConfig } from "../../site.config";
import { blocksToMdx } from "./blocks-to-mdx";
import { ArticleError, type Block, type Kind, type PageProps } from "./types";

export type Article = { kind: Kind; slug: string; raw: string; publishedAt: string; updatedAt: string };

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// Nome do campo no arquivo → nome da propriedade que o Fábio vê no Notion.
const LABELS: Record<string, string> = {
  title: "Nome", description: "Descrição", answer: "Resposta direta", cta: "CTA", related: "Relacionados",
  publishedAt: "Publicado em", updatedAt: "Atualizado em", client: "Cliente", problem: "Problema",
  solution: "Solução", impact: "Impacto", authorized: "Autorizado", faq: "Perguntas frequentes",
};

const normalize = (raw: string) => raw.replace(/\r\n/g, "\n");

export function hashRaw(raw: string): string {
  return createHash("sha256").update(normalize(raw)).digest("hex").slice(0, 16);
}

export function sameContent(a: string, b: string): boolean {
  // Sem a flag g: só a primeira ocorrência, que é a do frontmatter.
  const strip = (raw: string) => normalize(raw).replace(/^updatedAt: .*$/m, "");
  return strip(a) === strip(b);
}

export function publicUrl(kind: Kind, slug: string): string {
  return `${siteConfig.url}/${kind === "guia" ? "guias" : "cases"}/${slug}`;
}

// JSON é YAML válido, e assim nenhum texto precisa de escape à parte.
function serialize(data: Record<string, unknown>, body: string): string {
  const lines = Object.entries(data).flatMap(([key, value]) => {
    if (!Array.isArray(value)) return [`${key}: ${JSON.stringify(value)}`];
    if (value.length === 0) return [];
    return [
      `${key}:`,
      ...value.flatMap((item: string | FaqItem) =>
        typeof item === "string"
          ? [`  - ${JSON.stringify(item)}`]
          : [`  - q: ${JSON.stringify(item.q)}`, `    a: ${JSON.stringify(item.a)}`],
      ),
    ];
  });
  return `---\n${lines.join("\n")}\n---\n\n${body.trim()}\n`;
}

function storedPublishedAt(previous: string | null): string {
  if (!previous) return "";
  const value: unknown = matter(previous).data.publishedAt;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return typeof value === "string" ? value : "";
}

export function buildArticle(
  props: PageProps,
  blocks: Block[],
  { today, previous }: { today: string; previous: string | null },
): Article {
  const { kind, slug } = props;
  if (!kind) throw new ArticleError('Preencha "Tipo" com Guia ou Case.');
  if (!SLUG.test(slug)) {
    throw new ArticleError("Slug vazio ou inválido: use só letras minúsculas sem acento, números e hífen.");
  }
  if (kind === "case" && !props.authorized) {
    throw new ArticleError('Case sem "Autorizado" marcado: só publique com autorização por escrito do cliente.');
  }
  const { body, faq } = blocksToMdx(blocks);
  const publishedAt = props.publishedAt || storedPublishedAt(previous) || today;
  const data: Record<string, unknown> = {
    title: props.title,
    description: props.description,
    answer: props.answer,
    author: "fabio",
    publishedAt,
    updatedAt: today,
    draft: false,
    cta: props.cta || "diagnostico",
    ...(kind === "case"
      ? {
          client: props.client,
          problem: props.problem,
          solution: props.solution,
          impact: props.impact,
          authorized: true,
        }
      : {}),
    related: props.related.split("\n").map((line) => line.trim()).filter(Boolean),
    faq,
  };
  const raw = serialize(data, body);
  if (raw.includes("REVISÃO")) throw new ArticleError("O texto ainda contém a marca REVISÃO.");
  try {
    (kind === "guia" ? parseGuideMeta : parseCaseMeta)(slug, matter(raw).data);
  } catch (error) {
    if (!(error instanceof ContentError)) throw error;
    const message = error.message
      .replace(/^\[conteúdo\] [^:]+: campo /, "")
      .replace(/^"(\w+)"/, (_match, field: string) => `"${LABELS[field] ?? field}"`);
    throw new ArticleError(message);
  }
  return { kind, slug, raw, publishedAt, updatedAt: today };
}

export function propsFromFile(kind: Kind, file: RawContent): PageProps {
  const meta = kind === "guia" ? parseGuideMeta(file.slug, file.data) : parseCaseMeta(file.slug, file.data);
  const extra = "client" in meta ? meta : { client: "", problem: "", solution: "", impact: "", authorized: false };
  return {
    title: meta.title,
    slug: file.slug,
    kind,
    description: meta.description,
    answer: meta.answer,
    cta: meta.cta,
    related: meta.related.join("\n"),
    publishedAt: meta.publishedAt,
    updatedAt: meta.updatedAt,
    client: extra.client,
    problem: extra.problem,
    solution: extra.solution,
    impact: extra.impact,
    authorized: extra.authorized,
    version: hashRaw(file.raw),
  };
}
```

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm --filter zemann exec vitest run scripts/notion/page-to-article.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/zemann/scripts/notion
git commit -m "feat(zemann): propriedades do Notion viram frontmatter validado"
```

---

### Task 3: Cliente do Notion

**Files:**
- Create: `apps/zemann/scripts/notion/notion-format.ts`, `apps/zemann/scripts/notion/notion-client.ts`
- Test: `apps/zemann/scripts/notion/notion-client.test.ts`

**Interfaces:**
- Consumes: tipos da Task 1.
- Produces: `createNotion({ token, dataSourceId, fetch?, sleep? }): Notion`, com
  - `listPages(): Promise<PageRecord[]>`
  - `getPage(id: string): Promise<PageRecord>`
  - `readBlocks(id: string): Promise<Block[]>`
  - `markPublished(id: string, info: PublishedInfo): Promise<void>`, `PublishedInfo = { url; publishedAt; updatedAt; version: string; setStatus: boolean }`
  - `markError(id: string, message: string): Promise<void>`
  - `createPage(props: PageProps, status: string, url: string | null, blocks: Block[]): Promise<string>`

- [ ] **Step 1: Escrever os testes que falham**

```ts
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
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm --filter zemann exec vitest run scripts/notion/notion-client.test.ts`
Expected: FAIL, módulos não encontrados.

- [ ] **Step 3: Criar `notion-format.ts`**

```ts
import { siteConfig } from "../../site.config";
import { ArticleError, type Block, type PageProps, type PageRecord, type Span, type TextBlockType } from "./types";

export type RawRichText = {
  type: string;
  plain_text: string;
  href: string | null;
  annotations: Record<string, boolean | string>;
};
export type RawBlock = { id: string; type: string; has_children: boolean; [key: string]: unknown };
type RawProperty = {
  title?: RawRichText[];
  rich_text?: RawRichText[];
  select?: { name: string } | null;
  date?: { start: string } | null;
  checkbox?: boolean;
};
export type RawPage = { id: string; properties: Record<string, RawProperty> };

const TEXT_BLOCKS: TextBlockType[] = [
  "paragraph", "heading_2", "heading_3", "bulleted_list_item", "numbered_list_item", "quote", "callout",
];
const NAMES: Record<string, string> = {
  image: "imagem", heading_1: "título 1", heading_4: "título 4", toggle: "lista recolhível", to_do: "lista de tarefas",
  code: "bloco de código", video: "vídeo", file: "arquivo", embed: "incorporação", bookmark: "link salvo",
  column_list: "colunas", child_page: "subpágina", child_database: "base de dados", equation: "equação",
};
const OWN_SITE = /^https?:\/\/(?:www\.)?zemann\.com\.br(?=\/|$)/i;

export function fromRichText(items: RawRichText[]): Span[] {
  return items.map((item) => {
    const { annotations: marks, plain_text: text } = item;
    if (item.type !== "text") throw new ArticleError(`Troque a menção ou equação "${text}" por texto comum.`);
    if (marks.strikethrough || marks.underline || (marks.color && marks.color !== "default")) {
      throw new ArticleError(`Tire o riscado, o sublinhado ou a cor de "${text.slice(0, 80)}": o site não usa.`);
    }
    return {
      text,
      ...(marks.bold ? { bold: true } : {}),
      ...(marks.italic ? { italic: true } : {}),
      ...(marks.code ? { code: true } : {}),
      ...(item.href ? { href: item.href.replace(OWN_SITE, "") || "/" } : {}),
    };
  });
}

export function toRichText(spans: Span[]) {
  return spans.flatMap(({ text, bold = false, italic = false, code = false, href }) =>
    // Limite do Notion: 2000 caracteres por trecho.
    (text.match(/[\s\S]{1,2000}/g) ?? []).map((content) => ({
      type: "text" as const,
      text: { content, link: href ? { url: href.startsWith("/") ? siteConfig.url + href : href } : null },
      annotations: { bold, italic, code },
    })),
  );
}

export function fromNotionBlock(raw: RawBlock, children: Block[], rows: Span[][][]): Block {
  if (raw.type === "divider") return { type: "divider" };
  if (raw.type === "table") return { type: "table", rows };
  if (TEXT_BLOCKS.includes(raw.type as TextBlockType)) {
    const content = raw[raw.type] as { rich_text: RawRichText[] };
    return { type: raw.type as TextBlockType, spans: fromRichText(content.rich_text), children };
  }
  throw new ArticleError(`O site não aceita o bloco "${NAMES[raw.type] ?? raw.type}". Remova-o ou troque por texto.`);
}

export function toNotionBlock(block: Block): Record<string, unknown> {
  if (block.type === "divider") return { type: "divider", divider: {} };
  if (block.type === "table") {
    return {
      type: "table",
      table: {
        table_width: block.rows[0].length,
        has_column_header: true,
        has_row_header: false,
        children: block.rows.map((row) => ({ type: "table_row", table_row: { cells: row.map(toRichText) } })),
      },
    };
  }
  return {
    type: block.type,
    [block.type]: {
      rich_text: toRichText(block.spans),
      ...(block.children.length ? { children: block.children.map(toNotionBlock) } : {}),
    },
  };
}

export function fromNotionPage(raw: RawPage): PageRecord {
  const get = (name: string): RawProperty => {
    const property = raw.properties[name];
    if (!property) throw new Error(`A base do Notion não tem a propriedade "${name}"`);
    return property;
  };
  const text = (name: string) => (get(name).rich_text ?? []).map((item) => item.plain_text).join("").trim();
  const date = (name: string) => get(name).date?.start.slice(0, 10) ?? "";
  const kind = get("Tipo").select?.name;
  return {
    id: raw.id,
    status: get("Status").select?.name ?? "",
    props: {
      title: (get("Nome").title ?? []).map((item) => item.plain_text).join("").trim(),
      slug: text("Slug"),
      kind: kind === "Guia" ? "guia" : kind === "Case" ? "case" : null,
      description: text("Descrição"),
      answer: text("Resposta direta"),
      cta: get("CTA").select?.name ?? "",
      related: text("Relacionados"),
      publishedAt: date("Publicado em"),
      updatedAt: date("Atualizado em"),
      client: text("Cliente"),
      problem: text("Problema"),
      solution: text("Solução"),
      impact: text("Impacto"),
      authorized: get("Autorizado").checkbox === true,
      version: text("Versão no git"),
    },
  };
}

export const richProperty = (text: string) => ({ rich_text: toRichText(text ? [{ text }] : []) });
export const dateProperty = (start: string) => ({ date: start ? { start } : null });
export const selectProperty = (name: string) => ({ select: name ? { name } : null });

export function toNotionProperties(props: PageProps, status: string, url: string | null) {
  return {
    Nome: { title: toRichText([{ text: props.title }]) },
    Slug: richProperty(props.slug),
    Tipo: selectProperty(props.kind === "case" ? "Case" : "Guia"),
    Status: selectProperty(status),
    Descrição: richProperty(props.description),
    "Resposta direta": richProperty(props.answer),
    CTA: selectProperty(props.cta),
    Relacionados: richProperty(props.related),
    "Publicado em": dateProperty(props.publishedAt),
    "Atualizado em": dateProperty(props.updatedAt),
    Cliente: richProperty(props.client),
    Problema: richProperty(props.problem),
    Solução: richProperty(props.solution),
    Impacto: richProperty(props.impact),
    Autorizado: { checkbox: props.authorized },
    "URL publicada": { url },
    "Versão no git": richProperty(props.version),
  };
}
```

- [ ] **Step 4: Criar `notion-client.ts`**

```ts
import {
  dateProperty, fromNotionBlock, fromNotionPage, fromRichText, richProperty, selectProperty, toNotionBlock,
  toNotionProperties, type RawBlock, type RawPage, type RawRichText,
} from "./notion-format";
import type { Block, PageProps, PageRecord } from "./types";

export type PublishedInfo = {
  url: string;
  publishedAt: string;
  updatedAt: string;
  version: string;
  setStatus: boolean;
};

export type Notion = ReturnType<typeof createNotion>;

type Options = {
  token: string;
  dataSourceId: string;
  fetch?: typeof globalThis.fetch;
  sleep?: (ms: number) => Promise<void>;
};
type List<T> = { results: T[]; has_more: boolean; next_cursor?: string | null };

const MAX_ATTEMPTS = 4;

export function createNotion({
  token,
  dataSourceId,
  fetch = globalThis.fetch,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}: Options) {
  // idempotent = false só na criação: um 5xx pode ter gravado mesmo assim.
  async function request<T>(method: string, path: string, body?: unknown, idempotent = true): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      let response: Response | null = null;
      let failure = "sem resposta";
      try {
        response = await fetch(`https://api.notion.com/v1/${path}`, {
          method,
          headers: {
            Authorization: `Bearer ${token}`,
            "Notion-Version": "2025-09-03",
            "Content-Type": "application/json",
          },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: AbortSignal.timeout(30_000),
        });
      } catch (error) {
        failure = error instanceof Error ? error.message : String(error);
      }
      if (response?.ok) return (await response.json()) as T;
      if (response) {
        const detail = (await response.json().catch(() => ({}))) as { message?: string };
        failure = `${response.status} ${detail.message ?? ""}`;
      }
      const limited = response?.status === 429 || response?.status === 529;
      const transient = !response || response.status >= 500;
      if (attempt === MAX_ATTEMPTS || !(limited || (transient && idempotent))) {
        throw new Error(`Notion ${method} ${path.split("/")[0]}: ${failure}`);
      }
      const retryAfter = Number(response?.headers.get("retry-after"));
      await sleep(retryAfter > 0 ? retryAfter * 1000 : 1000 * 2 ** (attempt - 1));
    }
  }

  async function all<T>(load: (cursor?: string) => Promise<List<T>>): Promise<T[]> {
    const items: T[] = [];
    let cursor: string | undefined;
    do {
      const page = await load(cursor);
      items.push(...page.results);
      cursor = page.has_more ? (page.next_cursor ?? undefined) : undefined;
    } while (cursor);
    return items;
  }

  const children = (id: string) =>
    all<RawBlock>((cursor) =>
      request("GET", `blocks/${id}/children?page_size=100${cursor ? `&start_cursor=${encodeURIComponent(cursor)}` : ""}`),
    );

  // Pagina primeiro e lê os filhos depois, em sequência, por causa do limite de 3 chamadas por segundo.
  async function readBlocks(id: string): Promise<Block[]> {
    const blocks: Block[] = [];
    for (const raw of await children(id)) {
      if (raw.type === "table") {
        const rows = (await children(raw.id)).map((row) =>
          (row.table_row as { cells: RawRichText[][] }).cells.map(fromRichText),
        );
        blocks.push(fromNotionBlock(raw, [], rows));
        continue;
      }
      // Valida o tipo antes de buscar os filhos de um bloco que será recusado.
      const block = fromNotionBlock(raw, [], []);
      if (raw.has_children && "children" in block) block.children = await readBlocks(raw.id);
      blocks.push(block);
    }
    return blocks;
  }

  const update = async (id: string, properties: Record<string, unknown>): Promise<void> => {
    await request("PATCH", `pages/${id}`, { properties });
  };

  return {
    async listPages(): Promise<PageRecord[]> {
      const pages = await all<RawPage>((cursor) =>
        request("POST", `data_sources/${dataSourceId}/query`, {
          page_size: 100,
          ...(cursor ? { start_cursor: cursor } : {}),
        }),
      );
      return pages.map(fromNotionPage);
    },
    getPage: async (id: string): Promise<PageRecord> => fromNotionPage(await request<RawPage>("GET", `pages/${id}`)),
    readBlocks,
    markPublished: (id: string, info: PublishedInfo) =>
      update(id, {
        "URL publicada": { url: info.url },
        "Publicado em": dateProperty(info.publishedAt),
        "Atualizado em": dateProperty(info.updatedAt),
        "Versão no git": richProperty(info.version),
        Erro: richProperty(""),
        ...(info.setStatus ? { Status: selectProperty("Publicado") } : {}),
      }),
    markError: (id: string, message: string) =>
      update(id, { Status: selectProperty("Erro"), Erro: richProperty(message.slice(0, 1500)) }),
    async createPage(props: PageProps, status: string, url: string | null, blocks: Block[]): Promise<string> {
      const raw = blocks.map(toNotionBlock);
      const page = await request<{ id: string }>(
        "POST",
        "pages",
        {
          parent: { type: "data_source_id", data_source_id: dataSourceId },
          properties: toNotionProperties(props, status, url),
          children: raw.slice(0, 100),
        },
        false,
      );
      for (let i = 100; i < raw.length; i += 100) {
        await request("PATCH", `blocks/${page.id}/children`, { children: raw.slice(i, i + 100) }, false);
      }
      return page.id;
    },
  };
}
```

- [ ] **Step 5: Rodar e ver passar**

Run: `pnpm --filter zemann exec vitest run scripts/notion/notion-client.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/zemann/scripts/notion
git commit -m "feat(zemann): cliente da API do Notion para os artigos"
```

---

### Task 4: Rotina de publicação

**Files:**
- Create: `apps/zemann/scripts/notion/publish.ts`, `repo.ts`, `publish-cli.ts`
- Modify: `apps/zemann/package.json` (scripts)
- Test: `apps/zemann/scripts/notion/publish.test.ts`

**Interfaces:**
- Consumes: Tasks 2 e 3.
- Produces: `publishApproved(deps: Deps): Promise<{ published: number; failed: number }>`; interface `Repo`; `createRepo(): Repo`; comando `pnpm --filter zemann notion:publicar`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashRaw } from "./page-to-article";
import { publishApproved, type Deps } from "./publish";
import type { Block, PageProps, PageRecord } from "./types";

const base: PageProps = {
  title: "Título", slug: "a", kind: "guia", description: "Descrição.", answer: "Resposta.", cta: "", related: "",
  publishedAt: "2026-12-01", updatedAt: "", client: "", problem: "", solution: "", impact: "", authorized: false, version: "",
};
const text = (value: string): Block[] => [{ type: "paragraph", spans: [{ text: value }], children: [] }];

let files: Map<string, string>;
let pages: PageRecord[];
let bodies: Record<string, Block[]>;
let deps: Deps;
let verify: ReturnType<typeof vi.fn<Deps["repo"]["verify"]>>;

const page = (id: string, change: Partial<PageProps> = {}, status = "Aprovado") => {
  pages.push({ id, status, props: { ...base, slug: id, ...change } });
  bodies[id] = text(`Corpo ${id}`);
};

beforeEach(() => {
  files = new Map();
  pages = [];
  bodies = {};
  verify = vi.fn<Deps["repo"]["verify"]>(async () => ({ ok: true, detail: "" }));
  deps = {
    today: "2026-12-27",
    log: vi.fn(),
    compile: vi.fn(async () => {}),
    notion: {
      listPages: vi.fn(async () => structuredClone(pages)),
      getPage: vi.fn(async (id: string) => structuredClone(pages.find((item) => item.id === id)!)),
      readBlocks: vi.fn(async (id: string) => bodies[id]),
      markPublished: vi.fn(async () => {}),
      markError: vi.fn(async () => {}),
    },
    repo: {
      read: (_kind, slug) => files.get(slug) ?? null,
      write: (_kind, slug, raw) => void (raw === null ? files.delete(slug) : files.set(slug, raw)),
      verify,
      commitAndPush: vi.fn(async () => {}),
    },
  };
});

const errorOf = (id: string) => vi.mocked(deps.notion.markError).mock.calls.find(([page]) => page === id)?.[1];

describe("publishApproved", () => {
  it("publica só os aprovados e devolve a versão ao Notion", async () => {
    page("a");
    page("b", {}, "Em revisão");
    expect(await publishApproved(deps)).toEqual({ published: 1, failed: 0 });
    expect([...files.keys()]).toEqual(["a"]);
    expect(deps.notion.readBlocks).not.toHaveBeenCalledWith("b");
    expect(deps.notion.markPublished).toHaveBeenCalledWith("a", {
      url: "https://www.zemann.com.br/guias/a", publishedAt: "2026-12-01", updatedAt: "2026-12-27",
      version: hashRaw(files.get("a")!), setStatus: true,
    });
  });

  it("um artigo com erro não trava os outros, e o log não expõe o texto", async () => {
    page("a", { title: "Segredo ".repeat(10) });
    page("b");
    expect(await publishApproved(deps)).toEqual({ published: 1, failed: 1 });
    expect(errorOf("a")).toMatch(/Nome/);
    expect(JSON.stringify(vi.mocked(deps.log).mock.calls)).not.toContain("Segredo");
  });

  it("acusa conflito quando o arquivo mudou no git", async () => {
    files.set("a", "alterado");
    page("a", { version: "outra" });
    await publishApproved(deps);
    expect(errorOf("a")).toMatch(/git/);
    expect(files.get("a")).toBe("alterado");
    expect(deps.repo.commitAndPush).not.toHaveBeenCalled();
  });

  it("acusa slug alterado depois de publicado", async () => {
    page("novo", { version: "v" });
    await publishApproved(deps);
    expect(errorOf("novo")).toMatch(/slug/i);
  });

  it("acusa slug repetido, mesmo em página não aprovada", async () => {
    page("a");
    page("outra", { slug: "a" }, "Rascunho");
    await publishApproved(deps);
    expect(errorOf("a")).toMatch(/repetido/);
  });

  it("push feito e Notion fora do ar: a rodada seguinte só atualiza o Notion", async () => {
    page("a", { publishedAt: "" });
    vi.mocked(deps.notion.markPublished).mockRejectedValueOnce(new Error("503"));
    await expect(publishApproved(deps)).rejects.toThrow(/Notion/);
    deps.today = "2026-12-28";
    expect(await publishApproved(deps)).toEqual({ published: 1, failed: 0 });
    expect(deps.repo.commitAndPush).toHaveBeenCalledTimes(1);
    expect(deps.notion.markPublished).toHaveBeenLastCalledWith(
      "a",
      expect.objectContaining({ publishedAt: "2026-12-27", updatedAt: "2026-12-27", version: hashRaw(files.get("a")!) }),
    );
  });

  it("página editada durante a rotina continua aprovada, com a versão gravada", async () => {
    page("a");
    vi.mocked(deps.repo.commitAndPush).mockImplementation(async () => {
      bodies.a = text("Editado no meio");
    });
    await publishApproved(deps);
    expect(deps.notion.markPublished).toHaveBeenCalledWith("a", expect.objectContaining({ setStatus: false }));
  });

  it("build quebrado: isola o culpado e publica o resto", async () => {
    page("a");
    page("ruim");
    verify.mockImplementation(async () => ({ ok: !files.has("ruim"), detail: "erro no build" }));
    expect(await publishApproved(deps)).toEqual({ published: 1, failed: 1 });
    expect(errorOf("ruim")).toMatch(/erro no build/);
    expect([...files.keys()]).toEqual(["a"]);
  });

  it("falha geral não culpa artigo nenhum", async () => {
    page("a");
    verify.mockResolvedValue({ ok: false, detail: "main quebrada" });
    await expect(publishApproved(deps)).rejects.toThrow(/main quebrada/);
    expect(deps.notion.markError).not.toHaveBeenCalled();
    expect(files.size).toBe(0);
  });

  it("falha no push não marca nada como publicado", async () => {
    page("a");
    vi.mocked(deps.repo.commitAndPush).mockRejectedValue(new Error("push recusado"));
    await expect(publishApproved(deps)).rejects.toThrow(/push/);
    expect(deps.notion.markPublished).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm --filter zemann exec vitest run scripts/notion/publish.test.ts`
Expected: FAIL, `publish` não encontrado.

- [ ] **Step 3: Criar `publish.ts`**

```ts
import matter from "gray-matter";
import type { Notion } from "./notion-client";
import { buildArticle, hashRaw, publicUrl, sameContent, type Article } from "./page-to-article";
import { ArticleError, type Kind, type PageRecord } from "./types";

export type Repo = {
  read(kind: Kind, slug: string): string | null;
  /** raw null apaga o arquivo. */
  write(kind: Kind, slug: string, raw: string | null): void;
  verify(): Promise<{ ok: boolean; detail: string }>;
  commitAndPush(articles: Pick<Article, "kind" | "slug">[]): Promise<void>;
};

export type Deps = {
  notion: Pick<Notion, "listPages" | "getPage" | "readBlocks" | "markPublished" | "markError">;
  repo: Repo;
  /** Compila o MDX sem executar; lança se for inválido. */
  compile(body: string): Promise<void>;
  today: string;
  log(message: string): void;
};

type Ready = { id: string; article: Article; previous: string | null; changed: boolean };

export async function publishApproved(deps: Deps): Promise<{ published: number; failed: number }> {
  const { notion, repo, log } = deps;
  const pages = await notion.listPages();
  const approved = pages.filter((page) => page.status === "Aprovado");
  let failed = 0;

  // O repositório é público: o log leva só o ID, nunca o texto recusado.
  const reject = async (id: string, message: string) => {
    failed++;
    log(`Página ${id}: recusada, motivo gravado no Notion.`);
    await notion.markError(id, message);
  };

  const build = async (page: PageRecord): Promise<{ article: Article; previous: string | null }> => {
    const { kind, slug } = page.props;
    const blocks = await notion.readBlocks(page.id);
    // O slug só é usado como caminho depois de validado por buildArticle.
    buildArticle(page.props, blocks, { today: deps.today, previous: null });
    const previous = repo.read(kind!, slug);
    return { article: buildArticle(page.props, blocks, { today: deps.today, previous }), previous };
  };

  const prepare = async (page: PageRecord): Promise<Ready> => {
    const { slug, kind, version } = page.props;
    const twin = pages.some((other) => other.id !== page.id && other.props.slug === slug && other.props.kind === kind);
    if (slug && twin) throw new ArticleError(`Slug repetido: outra página já usa "${slug}".`);
    const { article, previous } = await build(page);
    if (previous === null && version) {
      throw new ArticleError("O slug ou o tipo mudou depois da publicação, ou o arquivo saiu do git. Volte ao valor original.");
    }
    if (previous !== null && sameContent(previous, article.raw)) {
      const stored: unknown = matter(previous).data.updatedAt;
      const updatedAt = stored instanceof Date ? stored.toISOString().slice(0, 10) : String(stored);
      return { id: page.id, article: { ...article, raw: previous, updatedAt }, previous, changed: false };
    }
    if (previous !== null && hashRaw(previous) !== version) {
      throw new ArticleError("O arquivo mudou no git depois da última sincronização. Peça ao Claude para conciliar as versões.");
    }
    try {
      await deps.compile(matter(article.raw).content);
    } catch (error) {
      throw new ArticleError(`O texto não pôde ser convertido: ${error instanceof Error ? error.message : error}`);
    }
    return { id: page.id, article, previous, changed: true };
  };

  const ready: Ready[] = [];
  for (const page of approved) {
    try {
      ready.push(await prepare(page));
    } catch (error) {
      if (!(error instanceof ArticleError)) throw error;
      await reject(page.id, error.message);
    }
  }

  const apply = ({ article }: Ready) => repo.write(article.kind, article.slug, article.raw);
  const undo = ({ article, previous }: Ready) => repo.write(article.kind, article.slug, previous);

  let changed = ready.filter((item) => item.changed);
  if (changed.length > 0) {
    changed.forEach(apply);
    if (!(await repo.verify()).ok) {
      changed.forEach(undo);
      const baseline = await repo.verify();
      if (!baseline.ok) throw new Error(`O site já falha sem os artigos novos: ${baseline.detail}`);
      const good: Ready[] = [];
      for (const item of changed) {
        apply(item);
        const result = await repo.verify();
        if (result.ok) {
          good.push(item);
          continue;
        }
        undo(item);
        await reject(item.id, `Os testes ou o build do site falharam com este artigo: ${result.detail}`);
      }
      changed = good;
    }
  }
  if (changed.length > 0) await repo.commitAndPush(changed.map(({ article }) => article));

  const done = ready.filter((item) => !item.changed || changed.includes(item));
  const failures: string[] = [];
  for (const { id, article } of done) {
    try {
      await notion.markPublished(id, {
        url: publicUrl(article.kind, article.slug),
        publishedAt: article.publishedAt,
        updatedAt: article.updatedAt,
        version: hashRaw(article.raw),
        setStatus: await unchangedSince(id, article),
      });
      log(`Publicado: ${article.kind}/${article.slug}`);
    } catch {
      failures.push(id);
    }
  }
  if (failures.length > 0) {
    throw new Error(`No git, mas sem status no Notion (a próxima rodada corrige): ${failures.join(", ")}`);
  }
  return { published: done.length, failed };

  // last_edited_time do Notion é arredondado por minuto; comparar o conteúdo é mais seguro.
  async function unchangedSince(id: string, article: Article): Promise<boolean> {
    try {
      const page = await notion.getPage(id);
      if (page.status !== "Aprovado") return false;
      return sameContent((await build(page)).article.raw, article.raw);
    } catch (error) {
      if (error instanceof ArticleError) return false;
      throw error;
    }
  }
}
```

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm --filter zemann exec vitest run scripts/notion/publish.test.ts`
Expected: PASS.

- [ ] **Step 5: Criar `repo.ts`**

```ts
import { execFile } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { CASES_DIR, GUIDES_DIR } from "../../lib/content";
import type { Repo } from "./publish";
import type { Kind } from "./types";

const exec = promisify(execFile);
const path = (kind: Kind, slug: string) => join(kind === "guia" ? GUIDES_DIR : CASES_DIR, `${slug}.mdx`);
const git = (...args: string[]) => exec("git", args);

// Testes e build não precisam do token, então não o recebem.
async function check(script: string): Promise<{ ok: boolean; detail: string }> {
  const env = { ...process.env };
  delete env.NOTION_TOKEN;
  try {
    await exec("pnpm", ["run", script], { env, maxBuffer: 50 * 1024 * 1024, timeout: 10 * 60_000 });
    return { ok: true, detail: "" };
  } catch (error) {
    const { stdout = "", stderr = "" } = error as { stdout?: string; stderr?: string };
    const output = `${stdout}\n${stderr}`.replace(/\u001b\[[0-9;]*m/g, "");
    const lines = output.split("\n").filter((line) => /error|erro|fail|✗|×|\[conteúdo\]/i.test(line));
    return { ok: false, detail: `${script}: ${(lines.join(" | ") || output.trim()).slice(0, 600)}` };
  }
}

export function createRepo(): Repo {
  return {
    read: (kind, slug) => (existsSync(path(kind, slug)) ? readFileSync(path(kind, slug), "utf8") : null),
    write: (kind, slug, raw) =>
      raw === null ? rmSync(path(kind, slug), { force: true }) : writeFileSync(path(kind, slug), raw, "utf8"),
    async verify() {
      const results = await Promise.all([check("test"), check("build")]);
      return results.find((result) => !result.ok) ?? results[0];
    },
    async commitAndPush(articles) {
      const files = articles.map(({ kind, slug }) => path(kind, slug));
      const names = articles.map(({ slug }) => slug).join(", ");
      await git("add", "--", ...files);
      await git("commit", "-m", `content(zemann): publica via Notion: ${names}`, "--", ...files);
      try {
        await git("push", "origin", "HEAD:main");
      } catch {
        // A main andou durante o build: rebase e uma nova tentativa, sem push forçado.
        await git("fetch", "origin", "main");
        await git("rebase", "origin/main");
        await git("push", "origin", "HEAD:main");
      }
    },
  };
}
```

- [ ] **Step 6: Criar `publish-cli.ts` e os comandos**

```ts
import { compile } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";
import { createNotion } from "./notion-client";
import { publishApproved } from "./publish";
import { createRepo } from "./repo";

async function main() {
  // Faz commit e push: só o workflow deve rodar.
  if (process.env.GITHUB_ACTIONS !== "true") throw new Error("Este comando só roda no GitHub Actions.");
  const { NOTION_TOKEN: token, NOTION_DATA_SOURCE_ID: dataSourceId } = process.env;
  if (!token || !dataSourceId) throw new Error("Faltam NOTION_TOKEN ou NOTION_DATA_SOURCE_ID.");
  const result = await publishApproved({
    notion: createNotion({ token, dataSourceId }),
    repo: createRepo(),
    compile: async (body) => void (await compile(body, { remarkPlugins: [remarkGfm] })),
    today: new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()),
    log: console.log,
  });
  console.log(`Publicados: ${result.published}. Com erro: ${result.failed}.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
```

Em `scripts` de `apps/zemann/package.json`:

```json
    "notion:publicar": "tsx scripts/notion/publish-cli.ts",
    "notion:importar": "tsx --env-file=.env.local scripts/notion/import-cli.ts"
```

- [ ] **Step 7: Verificar tudo, em paralelo**

```bash
pnpm --filter zemann test & pnpm --filter zemann exec tsc --noEmit & pnpm exec eslint apps/zemann/scripts & wait
pnpm --filter zemann notion:publicar
```

Expected: testes, tipos e lint limpos; o último comando termina com "Este comando só roda no GitHub Actions.", o que também prova que os módulos carregam no tsx.

- [ ] **Step 8: Commit**

```bash
git add apps/zemann/package.json apps/zemann/scripts/notion
git commit -m "feat(zemann): rotina que publica os artigos aprovados no Notion"
```

---

### Task 5: Carga inicial, workflow e documentação

**Files:**
- Create: `apps/zemann/scripts/notion/import-cli.ts`, `.github/workflows/zemann-notion.yml`
- Modify: `apps/zemann/.env.example`, `apps/zemann/README.md`
- Test: `apps/zemann/scripts/notion/import-status.test.ts`

**Interfaces:**
- Consumes: Tasks 1 a 4.
- Produces: `importStatus(kind: Kind, data: Record<string, unknown>, slug: string): "Publicado" | "Em revisão" | "Rascunho"` em `page-to-article.ts`; `pnpm --filter zemann notion:importar [--apply]`.

- [ ] **Step 1: Escrever o teste que falha**

```ts
// @vitest-environment node
import { expect, it } from "vitest";
import { importStatus } from "./page-to-article";

it.each([
  ["guia", { draft: false }, "a", "Publicado"],
  ["guia", { draft: true }, "a", "Em revisão"],
  ["guia", { draft: true }, "vendor-ou-seller-na-amazon", "Rascunho"],
  ["case", { draft: false, authorized: true }, "a", "Publicado"],
  ["case", { draft: false, authorized: false }, "a", "Em revisão"],
] as const)("%s %o %s → %s", (kind, data, slug, expected) => {
  expect(importStatus(kind, data, slug)).toBe(expected);
});
```

Run: `pnpm --filter zemann exec vitest run scripts/notion/import-status.test.ts`
Expected: FAIL, `importStatus` não existe.

- [ ] **Step 2: Acrescentar `importStatus` em `page-to-article.ts`**

```ts
// Fora do ar por decisão editorial: concorre com /amazon-vendor-central.
const HELD_BACK = "vendor-ou-seller-na-amazon";

export function importStatus(kind: Kind, data: Record<string, unknown>, slug: string) {
  if (data.draft !== true && (kind === "guia" || data.authorized === true)) return "Publicado" as const;
  return slug === HELD_BACK ? ("Rascunho" as const) : ("Em revisão" as const);
}
```

Rodar o teste de novo. Expected: PASS.

- [ ] **Step 3: Criar `import-cli.ts`**

```ts
import { CASES_DIR, GUIDES_DIR, readRawContent, type FaqItem } from "../../lib/content";
import { mdxToBlocks } from "./mdx-to-blocks";
import { createNotion } from "./notion-client";
import { importStatus, propsFromFile, publicUrl } from "./page-to-article";
import type { Kind } from "./types";

async function main() {
  const apply = process.argv.includes("--apply");
  const { NOTION_TOKEN: token, NOTION_DATA_SOURCE_ID: dataSourceId } = process.env;
  if (!token || !dataSourceId) throw new Error("Faltam NOTION_TOKEN ou NOTION_DATA_SOURCE_ID no .env.local.");
  const notion = createNotion({ token, dataSourceId });
  const existing = new Set((await notion.listPages()).map(({ props }) => `${props.kind}/${props.slug}`));
  const sources: [Kind, string][] = [["guia", GUIDES_DIR], ["case", CASES_DIR]];
  // Converte tudo antes de gravar: um texto inválido interrompe a carga sem deixar metade no Notion.
  const items = sources.flatMap(([kind, dir]) =>
    readRawContent(dir).map((file) => ({
      key: `${kind}/${file.slug}`,
      props: propsFromFile(kind, file),
      status: importStatus(kind, file.data, file.slug),
      url: publicUrl(kind, file.slug),
      blocks: mdxToBlocks(file.body, (file.data.faq ?? []) as FaqItem[]),
    })),
  );
  for (const { key, props, status, url, blocks } of items) {
    if (existing.has(key)) {
      console.log(`${key}: já existe, pulado`);
      continue;
    }
    if (apply) {
      try {
        await notion.createPage(props, status, status === "Publicado" ? url : null, blocks);
      } catch (error) {
        throw new Error(`${key} falhou. Se a página ficou incompleta no Notion, apague-a e rode de novo. ${error}`);
      }
    }
    console.log(`${key}: ${apply ? "criado" : "seria criado"} como "${status}" (${blocks.length} blocos)`);
  }
  if (!apply) console.log("Simulação. Para gravar: pnpm --filter zemann notion:importar --apply");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
```

- [ ] **Step 4: Criar `.github/workflows/zemann-notion.yml`, ainda sem agenda**

```yaml
name: Zemann - publicar do Notion

on:
  workflow_dispatch:

permissions:
  contents: write

concurrency:
  group: zemann-notion
  cancel-in-progress: false

jobs:
  publicar:
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    timeout-minutes: 45
    env:
      NOTION_DATA_SOURCE_ID: ${{ vars.NOTION_DATA_SOURCE_ID }}
    steps:
      - name: Há artigos aprovados?
        id: aprovados
        env:
          NOTION_TOKEN: ${{ secrets.NOTION_TOKEN }}
        run: |
          total=$(curl --fail --silent --show-error --retry 3 --max-time 30 \
            -H "Authorization: Bearer $NOTION_TOKEN" \
            -H "Notion-Version: 2025-09-03" \
            -H "Content-Type: application/json" \
            -d '{"page_size":1,"filter":{"property":"Status","select":{"equals":"Aprovado"}}}' \
            "https://api.notion.com/v1/data_sources/$NOTION_DATA_SOURCE_ID/query" | jq '.results | length')
          echo "total=$total" >> "$GITHUB_OUTPUT"

      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        if: steps.aprovados.outputs.total != '0'
        with:
          fetch-depth: 0

      - uses: pnpm/action-setup@73e46992e05b19abd31f2f3c20e0e7370d762115 # v6.1.1
        if: steps.aprovados.outputs.total != '0'
        with:
          version: 11.8.0

      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        if: steps.aprovados.outputs.total != '0'
        with:
          node-version: 24
          cache: pnpm

      - name: Instalar
        if: steps.aprovados.outputs.total != '0'
        run: pnpm install --frozen-lockfile --filter zemann...

      - name: Publicar
        if: steps.aprovados.outputs.total != '0'
        env:
          NOTION_TOKEN: ${{ secrets.NOTION_TOKEN }}
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          pnpm --filter zemann notion:publicar
```

- [ ] **Step 5: Documentar**

Acrescentar em `apps/zemann/.env.example`:

```
# Só para a carga inicial dos artigos no Notion (a rotina usa os segredos do GitHub)
NOTION_TOKEN=
NOTION_DATA_SOURCE_ID=
```

Em `apps/zemann/README.md`, trocar a seção "Publicar um guia ou case" por:

```markdown
## Publicar um guia ou case

Os textos são editados no Notion, na base "Artigos Zemann". **Não edite os `.mdx` à mão:** a rotina acusa
conflito e para de publicar o artigo até alguém conciliar as versões.

1. Edite a página no Notion. O FAQ fica no fim, na seção "Perguntas frequentes" (título 3 = pergunta).
2. Mude o status para "Aprovado". Case exige também "Autorizado", só com autorização por escrito do cliente.
3. O workflow `zemann-notion` valida, faz o commit na main e muda o status para "Publicado". A Vercel leva
   alguns minutos para atualizar o site.
4. Se virar "Erro", o motivo está na propriedade "Erro". Corrija e volte para "Aprovado".

Aceita parágrafo, títulos 2 e 3, listas, citação, tabela, divisor, negrito, itálico, código e link.
Imagem ainda não. Tirar um artigo do ar é manual, no git.

**Conflito:** leve para o Notion o que mudou no `.mdx` e copie para "Versão no git" o hash do arquivo atual:
`git show HEAD:apps/zemann/content/guias/<slug>.mdx | sha256sum | cut -c1-16`.

Regras de todo guia: resposta direta em 2–3 frases, tabela ou passo a passo quando couber, pelo menos um dado
real da operação e FAQ. Spec: `docs/superpowers/specs/2026-12-27-zemann-notion-artigos-design.md`.
```

- [ ] **Step 6: Verificar em paralelo e fazer o commit**

```bash
pnpm --filter zemann test & pnpm --filter zemann build & pnpm exec eslint apps/zemann & wait
git add .github/workflows/zemann-notion.yml apps/zemann/.env.example apps/zemann/README.md apps/zemann/scripts/notion
git commit -m "feat(zemann): carga inicial e workflow de publicação pelo Notion"
```

Expected: testes, build e lint limpos.

---

### Task 6: Ligar e testar de verdade

Depende do Fábio. Cada escrita em produção espera o ok dele.

- [ ] **Step 1: Criar a página "Conteúdo Zemann" e a base "Artigos Zemann" no Notion** pelo conector, com as propriedades da spec. Status e CTA são do tipo seleção. Status: Pauta, Rascunho, Em revisão, Aprovado, Publicado, Erro. CTA: marcas, sellers, diagnostico, cro, email, contato. Criar um quadro agrupado por Status e anotar o ID da fonte de dados.
- [ ] **Step 2 (Fábio): Criar a integração** em https://www.notion.so/profile/integrations, com leitura, atualização e inserção de conteúdo, e conectá-la só à página "Conteúdo Zemann".
- [ ] **Step 3 (Fábio): Guardar o token** em `C:\Projetos\mypet-landing\apps\zemann\.env.local` e no GitHub, em Settings → Secrets and variables → Actions, como segredo `NOTION_TOKEN`. Nunca colar o token no chat.
- [ ] **Step 4: Gravar o ID da base** no `.env.local` e como variável do GitHub: `gh variable set NOTION_DATA_SOURCE_ID --body "<id>"`.
- [ ] **Step 5: Carga inicial.** Rodar `pnpm --filter zemann notion:importar`, conferir os 12 itens da simulação e rodar com `--apply`. Rodar de novo sem `--apply`: os 12 devem aparecer como "já existe".
- [ ] **Step 6 (Fábio): Conferir as 12 páginas** no Notion.
- [ ] **Step 7: Push da main**, com ok do Fábio. Antes, rodar `git log origin/main..HEAD --oneline` e mostrar tudo o que vai junto.
- [ ] **Step 8: Teste sem aprovados.** `gh workflow run zemann-notion.yml`. Expected: sucesso, com as etapas depois da primeira puladas.
- [ ] **Step 9: Teste de erro.** Com ok do Fábio, pôr num guia um título de mais de 55 caracteres e aprovar. Expected: status "Erro" com o motivo e nenhum commit. Desfazer o título.
- [ ] **Step 10: Teste de publicação.** O Fábio faz uma mudança pequena num guia e aprova. Expected: commit do bot na main, deploy da Vercel concluído, texto novo no ar e status "Publicado". Conferir que o deploy aceitou o autor do commit.
- [ ] **Step 11: Ligar a agenda.** Em `on:` do workflow:

```yaml
on:
  schedule:
    - cron: "*/15 * * * *"
  workflow_dispatch:
```

Commit `feat(zemann): publica do Notion a cada 15 minutos`, push com ok e conferir a primeira execução agendada.
- [ ] **Step 12: Registrar.** Atualizar a frente no Obsidian (`Frentes\mypet-landing\Zemann artigos via Notion.md`).
