import type { NextConfig } from "next";
import { CONTATO_PENDENTE } from "./lib/empresa";
import { redirecionamentosMkx } from "./lib/redirects-mkx";

// Trava de publicação: e-mail e WhatsApp da loja ainda não confirmados.
if (process.env.VERCEL_ENV === "production" && CONTATO_PENDENTE) {
  throw new Error(
    "Publicação em produção bloqueada: confirme o e-mail e o WhatsApp da Distribuidora Pet Shop em lib/empresa.ts e troque CONTATO_PENDENTE para false.",
  );
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Com cacheComponents o Next manda title/description/canonical no fim do <body>.
  // Robôs que não executam JS (IA) recebem o metadata bloqueante, no <head>.
  // Lista padrão do Next (16.3) repetida porque a opção a substitui.
  // Googlebot entra de propósito: sem isso ele recebe 200 (streaming) no 404 e no 308
  // de variação, em vez do status real.
  htmlLimitedBots: new RegExp(
    [
      "Googlebot",
      "[\\w-]+-Google|Google-[\\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight",
      "GPTBot|ChatGPT-User|OAI-SearchBot|ClaudeBot|Claude-User|Claude-SearchBot|anthropic-ai|PerplexityBot|Perplexity-User|meta-externalagent|Amazonbot|CCBot|TelegramBot",
    ].join("|"),
    "i",
  ),
  transpilePackages: ["@mypet/core"],
  images: {
    remotePatterns: [{ protocol: "https", hostname: "imagedelivery.net" }],
  },
  // A barra final é tirada no proxy.ts (URLs antigas da MKX terminam em "/").
  skipTrailingSlashRedirect: true,
  // URLs antigas da MKX → loja nova (301, mapa em lib/redirects-mkx.ts).
  async redirects() {
    return redirecionamentosMkx();
  },
};

export default nextConfig;
