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
