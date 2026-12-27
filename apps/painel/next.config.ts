import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";

const raiz = fileURLToPath(new URL("../..", import.meta.url));

const nextConfig: NextConfig = {
  // Gera um servidor enxuto para a imagem da VPS.
  output: "standalone",
  outputFileTracingRoot: raiz,
  turbopack: { root: raiz },
  transpilePackages: ["@mypet/plataforma"],
  serverExternalPackages: ["pg"],
  poweredByHeader: false,
  // Os códigos de convite e de senha estão na URL e nos argumentos das ações: fora do log de desenvolvimento.
  logging: { serverFunctions: false, incomingRequests: { ignore: [/convite|redefinir-senha|reset-password/] } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Os links de convite e de senha têm o código na URL.
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

export default nextConfig;
