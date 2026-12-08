import type { MetadataRoute } from "next";
import { clientConfig } from "@/client.config";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/carrinho", "/checkout", "/pedido/", "/busca", "/api/"] },
    sitemap: `https://${clientConfig.domain}/sitemap.xml`,
  };
}
