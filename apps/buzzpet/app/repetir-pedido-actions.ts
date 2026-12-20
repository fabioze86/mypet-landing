"use server";

import { queryLineItemsByIds, type CatalogLineItem } from "@mypet/core/catalog-line-items";
import { clientConfig } from "@/client.config";

const MAX_ITENS = 50;

/** Dados e preço atuais dos itens do último pedido; item fora de venda volta ausente. */
export async function itensAtuais(ids: unknown): Promise<CatalogLineItem[]> {
  if (!Array.isArray(ids)) return [];
  const validos = ids.filter((id): id is string => typeof id === "string" && /^[\w-]{1,64}$/.test(id)).slice(0, MAX_ITENS);
  if (validos.length === 0) return [];
  try {
    return await queryLineItemsByIds(validos, clientConfig.catalogChannel);
  } catch {
    return [];
  }
}
