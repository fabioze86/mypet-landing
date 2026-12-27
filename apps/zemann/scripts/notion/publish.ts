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
