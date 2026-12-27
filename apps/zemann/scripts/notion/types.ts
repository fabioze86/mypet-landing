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
