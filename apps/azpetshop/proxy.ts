import { NextResponse, type NextRequest } from "next/server";
import { clientConfig } from "@/client.config";
import { buscarSlugDoProduto, uuidDoCaminhoDeProduto } from "@/lib/produto-url";

// Com skipTrailingSlashRedirect (ver next.config.ts), a loja mesma tira a barra
// final, mantendo uma URL só por página. As rotas do blog ficam de fora: lá o
// Astro exige a barra.
//
// /produtos/<uuid> (endereço antigo, ainda em links, feed e índice do Google)
// vira 308 para /produtos/<slug>, mantendo a query (?variante=).
export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname !== "/" && pathname.endsWith("/")) {
    // new URL em vez de nextUrl.clone(): o NextURL reformata a barra final.
    const url = new URL(request.url);
    url.pathname = pathname.replace(/\/+$/, "");
    return NextResponse.redirect(url, 308);
  }

  const id = uuidDoCaminhoDeProduto(pathname);
  if (id) {
    const slug = await buscarSlugDoProduto(id, clientConfig.catalogChannel);
    if (slug) {
      const url = new URL(request.url);
      url.pathname = `/produtos/${slug}`;
      return NextResponse.redirect(url, 308);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!blog|_astro|_next|img|api).*)"],
};
