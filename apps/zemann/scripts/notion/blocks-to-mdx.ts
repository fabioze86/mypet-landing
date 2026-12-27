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
