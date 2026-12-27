import { CASES_DIR, GUIDES_DIR, readRawContent, type FaqItem } from "../../lib/content";
import { mdxToBlocks } from "./mdx-to-blocks";
import { createNotion } from "./notion-client";
import { importStatus, propsFromFile, publicUrl } from "./page-to-article";
import type { Kind } from "./types";

async function main() {
  const apply = process.argv.includes("--apply");
  const { NOTION_TOKEN: token, NOTION_DATA_SOURCE_ID: dataSourceId } = process.env;
  if (!token || !dataSourceId) throw new Error("Faltam NOTION_TOKEN ou NOTION_DATA_SOURCE_ID no .env.local.");
  const notion = createNotion({ token, dataSourceId });
  const existing = new Set((await notion.listPages()).map(({ props }) => `${props.kind}/${props.slug}`));
  const sources: [Kind, string][] = [["guia", GUIDES_DIR], ["case", CASES_DIR]];
  // Converte tudo antes de gravar: um texto inválido interrompe a carga sem deixar metade no Notion.
  const items = sources.flatMap(([kind, dir]) =>
    readRawContent(dir).map((file) => ({
      key: `${kind}/${file.slug}`,
      props: propsFromFile(kind, file),
      status: importStatus(kind, file.data, file.slug),
      url: publicUrl(kind, file.slug),
      blocks: mdxToBlocks(file.body, (file.data.faq ?? []) as FaqItem[]),
    })),
  );
  for (const { key, props, status, url, blocks } of items) {
    if (existing.has(key)) {
      console.log(`${key}: já existe, pulado`);
      continue;
    }
    if (apply) {
      try {
        await notion.createPage(props, status, status === "Publicado" ? url : null, blocks);
      } catch (error) {
        throw new Error(`${key} falhou. Se a página ficou incompleta no Notion, apague-a e rode de novo. ${error}`);
      }
    }
    console.log(`${key}: ${apply ? "criado" : "seria criado"} como "${status}" (${blocks.length} blocos)`);
  }
  if (!apply) console.log("Simulação. Para gravar: pnpm --filter zemann notion:importar --apply");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
