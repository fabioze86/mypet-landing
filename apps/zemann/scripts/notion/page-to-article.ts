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
  const caseMeta = kind === "case" ? parseCaseMeta(file.slug, file.data) : null;
  const meta = caseMeta ?? parseGuideMeta(file.slug, file.data);
  const extra = caseMeta ?? { client: "", problem: "", solution: "", impact: "", authorized: false };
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

// Fora do ar por decisão editorial: concorre com /amazon-vendor-central.
const HELD_BACK = "vendor-ou-seller-na-amazon";

export function importStatus(kind: Kind, data: Record<string, unknown>, slug: string) {
  if (data.draft !== true && (kind === "guia" || data.authorized === true)) return "Publicado" as const;
  return slug === HELD_BACK ? ("Rascunho" as const) : ("Em revisão" as const);
}
