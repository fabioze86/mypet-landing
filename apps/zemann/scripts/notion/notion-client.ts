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
