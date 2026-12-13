import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAsaasRecurringCheckout } from "./asaas";
import { channelLinkEmbeds, salePriceFromChannelPrices, type RawChannelPrice } from "./catalog-utils";
import { effectivePrice } from "./channel-price";
import type { ShippingOption } from "./melhor-envio";
import { hasSellablePrice, inStockFromQty } from "./retail";
import { parseCheckoutInput, type CheckoutInput, type CheckoutLine, type ParseResult } from "./retail-checkout";
import { priceAndQuote, type CheckoutDeps, type PricedLine } from "./retail-checkout-server";
import { addWeeks, buildDelivery, cycleFor, isValidInterval, todayInSaoPaulo, type ProgramadaConfig } from "./retail-programada";

export type ProgramadaDeps = CheckoutDeps & {
  programada: ProgramadaConfig;
  isProgramavel: (ids: string[]) => Promise<Set<string>>;
  /** YYYY-MM-DD; padrão = hoje em São Paulo. */
  today?: string;
};
export type ProgramadaInput = CheckoutInput & { programadaIds: string[]; intervalWeeks: number };

const ERRO = "Não foi possível registrar sua compra programada. Tente novamente em instantes.";
const NAO_ELEGIVEL = "Algum item não pode ser programado. Troque para compra única.";
const MINUTOS_PARA_PAGAR = 60;

export function parseProgramadaInput(body: unknown, cfg: ProgramadaConfig): ParseResult<ProgramadaInput> {
  const base = parseCheckoutInput(body);
  if (!base.ok) return base;
  const b = body as { programadaIds?: unknown; intervalWeeks?: unknown };
  if (!isValidInterval(cfg, b.intervalWeeks)) return { ok: false, error: "Escolha o intervalo da compra programada." };
  const ids = Array.isArray(b.programadaIds) ? b.programadaIds.filter((x): x is string => typeof x === "string") : [];
  const noCarrinho = new Set(base.value.items.map((i) => i.id));
  if (ids.length === 0 || ids.some((id) => !noCarrinho.has(id))) return { ok: false, error: "Revise os itens programados do carrinho." };
  return { ok: true, value: { ...base.value, programadaIds: [...new Set(ids)], intervalWeeks: b.intervalWeeks } };
}

/** true = o CPF ainda pode ganhar o desconto do 1º pedido; null = erro de consulta. */
export async function firstOrderAvailable(supabase: SupabaseClient, cpf: string): Promise<boolean | null> {
  const { data, error } = await supabase.from("retail_first_order_discounts").select("cpf").eq("cpf", cpf).maybeSingle();
  if (error) {
    console.error("[programada] trava do 1º pedido não consultada:", error.message);
    return null;
  }
  return !data;
}

async function checarElegiveis(deps: ProgramadaDeps, ids: string[]): Promise<boolean> {
  const ok = await deps.isProgramavel(ids);
  return ids.every((id) => ok.has(id));
}

export async function quoteProgramada(
  deps: ProgramadaDeps,
  input: { items: CheckoutLine[]; cep: string; programadaIds: string[]; cpf?: string },
): Promise<{ ok: true; subtotal: number; discount: number; firstOrder: boolean; options: ShippingOption[] } | { ok: false; error: string }> {
  if (!(await checarElegiveis(deps, input.programadaIds))) return { ok: false, error: NAO_ELEGIVEL };
  const cart = await priceAndQuote(deps, { items: input.items, cep: input.cep });
  if (!cart.ok) return cart;
  // Sem CPF ainda, mostra o desconto de 1º pedido; o valor final é conferido no pagamento.
  const firstOrder = input.cpf ? (await firstOrderAvailable(deps.supabase, input.cpf)) !== false : true;
  const programados = new Set(input.programadaIds);
  const d = buildDelivery(cart.lines.map((l) => ({ ...l, programada: programados.has(l.id) })), deps.programada, firstOrder, 0);
  return { ok: true, subtotal: d.subtotal, discount: d.discount, firstOrder, options: cart.options };
}

export async function startProgramadaCheckout(
  deps: ProgramadaDeps,
  input: ProgramadaInput,
): Promise<{ ok: true; subscriptionId: string; paymentUrl: string } | { ok: false; error: string }> {
  if (!(await checarElegiveis(deps, input.programadaIds))) return { ok: false, error: NAO_ELEGIVEL };
  const cart = await priceAndQuote(deps, { items: input.items, cep: input.address.cep });
  if (!cart.ok) return cart;
  const shipping = cart.options.find((o) => o.serviceId === input.shippingServiceId);
  if (!shipping) return { ok: false, error: "A opção de frete escolhida não está mais disponível. Escolha de novo." };

  const first = await firstOrderAvailable(deps.supabase, input.customer.cpf);
  if (first === null) return { ok: false, error: ERRO };
  const programados = new Set(input.programadaIds);
  const delivery = buildDelivery(cart.lines.map((l) => ({ ...l, programada: programados.has(l.id) })), deps.programada, first, shipping.price);

  const today = deps.today ?? todayInSaoPaulo();
  const nextChargeDate = addWeeks(today, input.intervalWeeks);
  const token = (deps.newToken ?? (() => randomBytes(24).toString("hex")))();
  const { supabase } = deps;

  const { data: sub, error: subError } = await supabase
    .from("retail_subscriptions")
    .insert({
      channel: deps.channel,
      access_token: token,
      status: "aguardando_pagamento",
      customer_name: input.customer.nome,
      customer_cpf: input.customer.cpf,
      customer_email: input.customer.email,
      customer_whatsapp: input.customer.whatsapp,
      ...input.address,
      service_id: shipping.serviceId,
      service_name: `${shipping.company} ${shipping.name}`.trim(),
      interval_weeks: input.intervalWeeks,
      next_charge_date: nextChargeDate,
      pending_delivery: delivery,
    })
    .select("id")
    .single();
  if (subError || !sub) {
    console.error("[programada] assinatura não gravada:", subError?.message);
    return { ok: false, error: ERRO };
  }
  const subscriptionId = (sub as { id: string }).id;
  const rollback = async () => {
    const { error } = await supabase.from("retail_subscriptions").delete().eq("id", subscriptionId);
    if (error) console.error("[programada] rollback falhou:", error.message);
  };

  const { error: itemsError } = await supabase.from("retail_subscription_items").insert(
    cart.lines.filter((l) => programados.has(l.id)).map((l) => ({ subscription_id: subscriptionId, product_id: l.id, qty: l.qty })),
  );
  if (itemsError) {
    console.error("[programada] itens não gravados:", itemsError.message);
    await rollback();
    return { ok: false, error: ERRO };
  }

  const checkout = await createAsaasRecurringCheckout(
    deps.asaas,
    {
      reference: `prog:${subscriptionId}`,
      firstValue: delivery.total,
      cycle: cycleFor(input.intervalWeeks),
      nextDueDate: nextChargeDate,
      customer: input.customer,
      successUrl: `${deps.siteUrl}/programada/${token}?novo=1`,
      cancelUrl: `${deps.siteUrl}/checkout`,
      expiredUrl: `${deps.siteUrl}/checkout`,
      minutesToExpire: MINUTOS_PARA_PAGAR,
    },
    deps.fetchFn,
  );
  if (!checkout.ok) {
    await rollback();
    return checkout;
  }

  const { error: linkError } = await supabase
    .from("retail_subscriptions")
    .update({ asaas_checkout_id: checkout.checkoutId, updated_at: new Date().toISOString() })
    .eq("id", subscriptionId);
  if (linkError) {
    // Sem o vínculo o webhook não acha a assinatura: não manda o cliente pagar.
    console.error("[programada] checkout não vinculado:", linkError.message);
    await rollback();
    return { ok: false, error: ERRO };
  }
  return { ok: true, subscriptionId, paymentUrl: checkout.link };
}

type RawRow = { id: string; name: string; stock_qty: number | null; product_channel_prices: (RawChannelPrice & { promo_price?: number | string | null })[] | null };

/** Como `priceCart`, mas não falha por item indisponível: devolve os que dá para vender e os nomes dos que saíram. */
export async function priceAvailable(
  supabase: SupabaseClient,
  channel: string,
  lines: CheckoutLine[],
  usePromoPrice = false,
): Promise<{ ok: true; lines: PricedLine[]; missing: string[] } | { ok: false; error: string }> {
  if (lines.length === 0) return { ok: true, lines: [], missing: [] };
  const links = channelLinkEmbeds(channel);
  const priceColumns = usePromoPrice ? "channel, sale_price, sale_updated_at, promo_price" : "channel, sale_price, sale_updated_at";
  let query = supabase
    .from("products")
    .select(`id, name, stock_qty, product_channel_prices(${priceColumns}), ${links.embed}`)
    .in("id", lines.map((l) => l.id))
    .eq("status", "active")
    .eq("product_channel_prices.channel", channel);
  for (const [column, value] of links.filters) query = query.eq(column, value);
  const { data, error } = await query;
  if (error || !data) {
    console.error("[programada] preços não consultados:", error?.message);
    return { ok: false, error: ERRO };
  }
  const byId = new Map((data as unknown as RawRow[]).map((r) => [r.id, r]));
  const out: PricedLine[] = [];
  const missing: string[] = [];
  for (const line of lines) {
    const r = byId.get(line.id);
    const price = !r ? null : usePromoPrice ? (effectivePrice(r.product_channel_prices?.[0] ?? null)?.price ?? null) : salePriceFromChannelPrices(r.product_channel_prices);
    const temEstoque = r ? inStockFromQty(r.stock_qty) !== false && (r.stock_qty === null || r.stock_qty >= line.qty) : false;
    if (!r || !hasSellablePrice(price) || !temEstoque) {
      missing.push(r?.name ?? line.id);
      continue;
    }
    out.push({ id: line.id, name: r.name, qty: line.qty, unitPrice: price });
  }
  return { ok: true, lines: out, missing };
}
