import { buscar } from "@/lib/listagem";
import { urlProduto } from "@/lib/seo-loja";
import { getVitrine } from "@/lib/vitrine-server";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2 || q.length > 80) return Response.json({ itens: [] });
  const itens = buscar(await getVitrine(), q)
    .slice(0, 6)
    .map((i) => ({ nome: i.nome, href: urlProduto(i.slug), img: i.img, preco: i.preco }));
  return Response.json({ itens });
}
