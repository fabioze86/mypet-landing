import { NextResponse, type NextRequest } from "next/server";

// Com skipTrailingSlashRedirect (next.config.ts) a loja tira a barra final ela mesma:
// uma URL só por página. As URLs antigas da MKX com barra que estão no mapa de 301
// são resolvidas antes, pelos redirects do next.config.ts.
export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname !== "/" && pathname.endsWith("/")) {
    const url = new URL(request.url);
    url.pathname = pathname.replace(/\/+$/, "");
    return NextResponse.redirect(url, 308);
  }
  return NextResponse.next();
}

export const config = {
  // Fora do proxy: _next/, api/, sitemap.xml, robots.txt e favicon (um lookahead genérico por extensão quebrou o 308).
  // Com a barra em "_next/" e "api/", um slug como /apiario/ continua passando pelo 308.
  matcher: ["/((?!_next/|api/|sitemap\\.xml|robots\\.txt|favicon\\.ico).*)"],
};
