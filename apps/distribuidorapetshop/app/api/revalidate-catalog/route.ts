import { revalidateTag } from "next/cache";
import { createCatalogRevalidationHandler } from "@mypet/core/catalog-revalidation";

export const POST = createCatalogRevalidationHandler({
  secret: process.env.CATALOG_REVALIDATE_SECRET,
  // Em Route Handlers, `updateTag` não é permitido. `expire: 0` força dados novos na próxima visita.
  // O handler aceita uma função só, então ela invalida as duas tags: "catalog" (vitrine, preços)
  // e "banners" (getBanners do core usa cacheTag("banners")).
  invalidateCatalog: () => {
    revalidateTag("catalog", { expire: 0 });
    revalidateTag("banners", { expire: 0 });
  },
});
