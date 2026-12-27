import { compile } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";
import { createNotion } from "./notion-client";
import { publishApproved } from "./publish";
import { createRepo } from "./repo";

async function main() {
  // Faz commit e push: só o workflow deve rodar.
  if (process.env.GITHUB_ACTIONS !== "true") throw new Error("Este comando só roda no GitHub Actions.");
  const { NOTION_TOKEN: token, NOTION_DATA_SOURCE_ID: dataSourceId } = process.env;
  if (!token || !dataSourceId) throw new Error("Faltam NOTION_TOKEN ou NOTION_DATA_SOURCE_ID.");
  const result = await publishApproved({
    notion: createNotion({ token, dataSourceId }),
    repo: createRepo(),
    compile: async (body) => void (await compile(body, { remarkPlugins: [remarkGfm] })),
    today: new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()),
    log: console.log,
  });
  console.log(`Publicados: ${result.published}. Com erro: ${result.failed}.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
