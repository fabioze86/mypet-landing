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
