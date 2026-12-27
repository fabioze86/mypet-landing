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
        await git("rebase", "--autostash", "origin/main");
        await git("push", "origin", "HEAD:main");
      }
    },
  };
}
