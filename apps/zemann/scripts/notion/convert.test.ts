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
