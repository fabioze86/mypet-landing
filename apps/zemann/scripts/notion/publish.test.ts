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
