import type { NextConfig } from "next";
import { DADOS_DE_EXEMPLO } from "./lib/empresa";
import { redirecionamentosAntigos } from "./lib/arvore";

// Trava de publicação: dados genéricos da empresa e checkout da fase 2 ainda não existem.
if (process.env.VERCEL_ENV === "production" && DADOS_DE_EXEMPLO) {
  throw new Error(
    "Publicação em produção bloqueada: a loja BuzzPet ainda usa dados genéricos da empresa (lib/empresa.ts) e o checkout da fase 2 não existe. Troque DADOS_DE_EXEMPLO para false junto com os dados reais antes de publicar.",
  );
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Com cacheComponents o Next manda title/description/canonical no fim do <body>
  // (streaming metadata). Googlebot executa JS e recupera; robôs de IA não, e liam a
  // página sem título nem canonical. Para estes, o metadata volta a bloquear e sai no <head>.
  // A lista padrão do Next (html-bots.js, 16.3) é repetida aqui porque a opção a substitui.
  htmlLimitedBots: new RegExp(
    [
      // padrão do Next
      "[\\w-]+-Google|Google-[\\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight",
      // robôs de IA (não executam JS)
      "GPTBot|ChatGPT-User|OAI-SearchBot|ClaudeBot|Claude-User|Claude-SearchBot|anthropic-ai|PerplexityBot|Perplexity-User|meta-externalagent|Amazonbot|CCBot|TelegramBot",
    ].join("|"),
    "i",
  ),
  transpilePackages: ["@mypet/core"],
  images: {
    remotePatterns: [{ protocol: "https", hostname: "imagedelivery.net" }],
  },
  // A barra final é tirada no proxy.ts (uma URL só por página).
  skipTrailingSlashRedirect: true,
  // Categorias antigas (árvore do hub) → categorias da loja. 301 de propósito
  // (pedido do dono), em vez do 308 que o `permanent: true` usaria.
  async redirects() {
    return redirecionamentosAntigos().map(({ de, para }) => ({
      source: `/categoria/${de}`,
      destination: `/categoria/${para}`,
      statusCode: 301 as const,
    }));
  },
};

export default nextConfig;
