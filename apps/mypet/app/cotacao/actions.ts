"use server";

import { createServerSupabaseClient } from "@mypet/core/supabase-server";
import { getBuyerById } from "@mypet/core/buyers-server";
import { createOrder } from "@mypet/core/orders-server";
import { formatRegion, getRegionalPricing, parseRegion, resolveSurcharge } from "@mypet/core/pricing";
import { clientConfig } from "@/client.config";
import type { CartItem } from "@mypet/core/cart";
import type { Channel } from "@mypet/core/channels";
import { cookies } from "next/headers";

export type FinalizeQuoteResult =
  | { ok: true; buyer: { nome: string; empresa: string; whatsapp: string; cnpj: string | null }; regionNote?: string }
  | { ok: false; error: string; needsAuth?: boolean; needsProfile?: boolean };

export async function finalizeQuote(items: CartItem[]): Promise<FinalizeQuoteResult> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Você precisa entrar para finalizar a cotação.", needsAuth: true };
  }

  const buyer = await getBuyerById(supabase, user.id);
  if (!buyer || !buyer.nome || !buyer.empresa) {
    return { ok: false, error: "Cadastro incompleto. Complete seu cadastro para continuar.", needsProfile: true };
  }

  const region = parseRegion((await cookies()).get("mp_region")?.value);
  const rules = await getRegionalPricing(clientConfig.catalogChannel);
  const regionNote = region
    ? `Região de entrega: ${formatRegion(region)} (acréscimo aplicado: +${resolveSurcharge(rules, region.uf, region.area)}%)`
    : undefined;

  const { error } = await createOrder(supabase, {
    buyerId: user.id,
    channel: clientConfig.catalogChannel as Channel,
    items,
  });

  if (error) {
    return { ok: false, error };
  }

  return { ok: true, buyer: { nome: buyer.nome, empresa: buyer.empresa, whatsapp: buyer.whatsapp, cnpj: buyer.cnpj }, regionNote };
}
