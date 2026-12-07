import { cacheLife, cacheTag } from "next/cache";
import { PLACEHOLDER_IMAGE } from "@mypet/core/catalog-utils";
import { noPorSlug, produtosDoNo } from "@/lib/arvore";
import { getProdutosLoja } from "@/lib/arvore-server";
import { productPath } from "@mypet/core/features";
import { clientConfig } from "@/client.config";

// Bloco "produtos da loja" no fim dos posts do blog (Astro). O blog é servido no
// mesmo domínio (/blog), então o navegador busca aqui sem CORS em produção.
// Só leva produto com foto e preço: o bloco é vitrine, não catálogo.

export type ItemVitrine = { id: string; nome: string; img: string; preco: string; url: string };

async function vitrine(slug: string): Promise<{ categoria: string; url: string; itens: ItemVitrine[] } | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");
  const no = noPorSlug(slug);
  if (!no) return null;
  const itens = produtosDoNo(no, await getProdutosLoja())
    .filter((p) => p.img !== PLACEHOLDER_IMAGE && p.priceLabel)
    .slice(0, 4)
    .map((p) => ({ id: p.id, nome: p.name, img: p.img, preco: p.priceLabel as string, url: productPath(p, clientConfig.features) }));
  return { categoria: no.nome, url: `/categoria/${no.slug}`, itens };
}

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const dados = await vitrine(slug);
  if (!dados) return Response.json({ erro: "categoria não encontrada" }, { status: 404 });
  return Response.json(dados, {
    headers: {
      "Cache-Control": "public, max-age=300, s-maxage=3600",
      // Dados públicos; libera o blog em desenvolvimento (outra porta).
      "Access-Control-Allow-Origin": "*",
    },
  });
}
