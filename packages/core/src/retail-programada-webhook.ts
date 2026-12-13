// packages/core/src/retail-programada-webhook.ts
import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cancelAsaasSubscription, isValidWebhookToken, parseAsaasEvent, updateAsaasSubscription, type AsaasConfig, type AsaasEvent } from "./asaas";
import { addWeeks, todayInSaoPaulo, type Delivery, type ProgramadaConfig } from "./retail-programada";
import { findSubscription, recurringDelivery, type SubRow } from "./retail-programada-db";
import type { WebhookResult } from "./retail-webhook-server";

export type ProgramadaWebhookDeps = {
  supabase: SupabaseClient;
  asaas: AsaasConfig;
  channel: string;
  programada: ProgramadaConfig;
  today?: string;
  fetchFn?: typeof fetch;
  newToken?: () => string;
  onDeliveryPaid: (info: { orderId: string; sub: SubRow; cycle: number }) => Promise<void>;
  onPaymentFailed: (info: { sub: SubRow; paused: boolean }) => Promise<void>;
};

const FALHAS_PARA_PAUSAR = 2;
const EVENTOS_DE_FALHA = new Set(["PAYMENT_OVERDUE", "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED", "PAYMENT_REPROVED_BY_RISK_ANALYSIS"]);

type Achada = { sub: SubRow; replacement: boolean };

async function localizar(deps: ProgramadaWebhookDeps, ev: AsaasEvent): Promise<{ ok: true; found: Achada | null } | { ok: false }> {
  const tentativas: [Parameters<typeof findSubscription>[1], string | null, boolean][] =
    ev.kind === "checkout"
      ? [["asaas_checkout_id", ev.checkoutId, false], ["replacement_checkout_id", ev.checkoutId, true]]
      : ev.kind === "subscription"
        ? [["asaas_checkout_id", ev.checkoutSession, false]]
        : [["asaas_subscription_id", ev.subscriptionId, false], ["asaas_checkout_id", ev.checkoutSession, false], ["replacement_checkout_id", ev.checkoutSession, true]];
  for (const [column, value, replacement] of tentativas) {
    if (!value) continue;
    const r = await findSubscription(deps.supabase, column, value);
    if (!r.ok) return { ok: false };
    if (r.sub) return { ok: true, found: { sub: r.sub, replacement } };
  }
  return { ok: true, found: null };
}

export async function handleProgramadaWebhook(
  deps: ProgramadaWebhookDeps,
  req: { token: string | null; body: unknown },
): Promise<WebhookResult | null> {
  if (!isValidWebhookToken(deps.asaas, req.token)) return null;
  const ev = parseAsaasEvent(req.body);
  if (!ev) return null;
  if (ev.kind === "payment" && !ev.subscriptionId && !ev.checkoutSession) return null;

  const loc = await localizar(deps, ev);
  if (!loc.ok) return { status: 500, body: "erro" };
  if (!loc.found) return null;
  const { sub, replacement } = loc.found;
  const { supabase } = deps;

  const { error: dupError } = await supabase.from("payment_webhook_events").insert({ id: ev.id, event: ev.event, payload: req.body });
  if (dupError) {
    if (dupError.code === "23505") return { status: 200, body: "duplicado" };
    console.error("[programada-webhook] evento não gravado:", dupError.message);
    return { status: 500, body: "erro" };
  }
  const fail = async (msg: string, detail?: string): Promise<WebhookResult> => {
    console.error(`[programada-webhook] ${msg}`, detail ?? "");
    const { error } = await supabase.from("payment_webhook_events").delete().eq("id", ev.id);
    if (error) console.error(`[programada-webhook] evento ${ev.id} NÃO liberado para reenvio:`, error.message);
    return { status: 500, body: "erro" };
  };
  const now = new Date().toISOString();

  try {
    if (ev.kind === "checkout") {
      if (ev.event === "CHECKOUT_PAID" && !replacement && sub.status === "aguardando_pagamento") {
        const { error } = await supabase.from("retail_subscriptions").update({ status: "ativa", updated_at: now }).eq("id", sub.id);
        if (error) return fail("assinatura não ativada:", error.message);
      }
      if ((ev.event === "CHECKOUT_EXPIRED" || ev.event === "CHECKOUT_CANCELED") && !replacement && sub.status === "aguardando_pagamento") {
        const { error } = await supabase.from("retail_subscriptions").update({ status: "expirada", updated_at: now }).eq("id", sub.id);
        if (error) return fail("assinatura não expirada:", error.message);
      }
      if ((ev.event === "CHECKOUT_EXPIRED" || ev.event === "CHECKOUT_CANCELED") && replacement) {
        const { error } = await supabase.from("retail_subscriptions").update({ replacement_checkout_id: null, updated_at: now }).eq("id", sub.id);
        if (error) return fail("troca de cartão não limpa:", error.message);
      }
      return { status: 200, body: "ok" };
    }

    if (ev.kind === "subscription") {
      if (ev.event === "SUBSCRIPTION_CREATED" && !sub.asaas_subscription_id) {
        const { error } = await supabase.from("retail_subscriptions").update({ asaas_subscription_id: ev.subscriptionId, updated_at: now }).eq("id", sub.id);
        if (error) return fail("assinatura do Asaas não vinculada:", error.message);
      }
      return { status: 200, body: "ok" };
    }

    if (EVENTOS_DE_FALHA.has(ev.event)) {
      const falhas = sub.falhas_seguidas + 1;
      const paused = falhas >= FALHAS_PARA_PAUSAR;
      const { error } = await supabase
        .from("retail_subscriptions")
        .update({ falhas_seguidas: falhas, ...(paused ? { status: "pausada" } : {}), updated_at: now })
        .eq("id", sub.id);
      if (error) return fail("falha não registrada:", error.message);
      if (paused && sub.asaas_subscription_id) {
        await updateAsaasSubscription(deps.asaas, sub.asaas_subscription_id, { status: "INACTIVE" }, deps.fetchFn);
      }
      try {
        await deps.onPaymentFailed({ sub: { ...sub, falhas_seguidas: falhas, status: paused ? "pausada" : sub.status }, paused });
      } catch (err) {
        console.error("[programada-webhook] aviso de falha não enviado:", (err as Error).message);
      }
      return { status: 200, body: "ok" };
    }

    if (ev.event !== "PAYMENT_CONFIRMED") return { status: 200, body: "ignorado" };

    // Troca de cartão: a assinatura nova (do checkout de troca) substitui a antiga.
    let current = sub;
    if (replacement) {
      if (sub.asaas_subscription_id) await cancelAsaasSubscription(deps.asaas, sub.asaas_subscription_id, deps.fetchFn);
      const swap = { asaas_subscription_id: ev.subscriptionId, asaas_checkout_id: sub.replacement_checkout_id, replacement_checkout_id: null, status: "ativa", updated_at: now };
      const { error } = await supabase.from("retail_subscriptions").update(swap).eq("id", sub.id);
      if (error) return fail("troca de cartão não gravada:", error.message);
      current = { ...sub, ...swap } as SubRow;
    } else if (!sub.asaas_subscription_id && ev.subscriptionId) {
      const { error } = await supabase.from("retail_subscriptions").update({ asaas_subscription_id: ev.subscriptionId, updated_at: now }).eq("id", sub.id);
      if (error) return fail("assinatura do Asaas não vinculada:", error.message);
      current = { ...sub, asaas_subscription_id: ev.subscriptionId };
    }

    let delivery: Delivery | null = current.pending_delivery;
    if (!delivery) {
      // A rotina diária não gravou a entrega (falhou ou o cliente adiantou): reprecifica agora, sem frete novo.
      console.error("[programada-webhook] cobrança sem entrega gravada; reprecificando", current.id);
      delivery = (await recurringDelivery(supabase, deps.channel, deps.programada, current.id, 0))?.delivery ?? null;
      if (!delivery) return fail("entrega não reprecificada:", current.id);
    }

    const cycle = current.entregas + 1;
    const token = (deps.newToken ?? (() => randomBytes(24).toString("hex")))();
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert({
        channel: deps.channel,
        status: "aguardando_pagamento",
        customer_name: current.customer_name,
        customer_cpf: current.customer_cpf,
        customer_email: current.customer_email,
        customer_whatsapp: current.customer_whatsapp,
        subtotal: delivery.subtotal,
        discount: delivery.discount,
        shipping_price: delivery.shipping,
        total: ev.value > 0 ? ev.value : delivery.total,
        access_token: token,
        subscription_id: current.id,
        subscription_cycle: cycle,
        asaas_payment_id: ev.paymentId,
      })
      .select("id, number")
      .single();
    if (orderError) {
      if (orderError.code === "23505") return { status: 200, body: "duplicado" };
      return fail("pedido da entrega não gravado:", orderError.message);
    }
    const orderId = (order as { id: string }).id;

    const { error: itemsError } = await supabase.from("order_items").insert(
      delivery.lines.map((l) => ({ order_id: orderId, product_id: l.id, product_name_snapshot: l.name, qty: l.qty, unit_price: l.unitPrice })),
    );
    if (itemsError) return fail("itens da entrega não gravados:", itemsError.message);
    const { error: shipError } = await supabase.from("order_shipping").insert({
      order_id: orderId,
      cep: current.cep, logradouro: current.logradouro, numero: current.numero, complemento: current.complemento ?? "",
      bairro: current.bairro, cidade: current.cidade, uf: current.uf,
      service_id: current.service_id, service_name: current.service_name, price: delivery.shipping,
    });
    if (shipError) return fail("entrega não gravada:", shipError.message);
    const { error: paidError } = await supabase.rpc("mark_order_paid", { p_order_id: orderId });
    if (paidError) return fail("pedido da entrega não marcado como pago:", paidError.message);

    const today = deps.today ?? todayInSaoPaulo();
    const next = addWeeks(today, current.interval_weeks);
    const { error: subError } = await supabase
      .from("retail_subscriptions")
      .update({ entregas: cycle, falhas_seguidas: 0, status: "ativa", next_charge_date: next, pending_delivery: null, updated_at: now })
      .eq("id", current.id);
    if (subError) console.error("[programada-webhook] assinatura não avançada:", subError.message);

    if (cycle === 1 && delivery.discount > 0) {
      const { error } = await supabase.from("retail_first_order_discounts").insert({ cpf: current.customer_cpf, subscription_id: current.id });
      if (error?.code === "23505") {
        // Risco aceito: o mesmo CPF abriu checkouts em paralelo. Só o id da assinatura vai ao log (LGPD).
        console.warn(`[programada-webhook] desconto do 1º pedido reaproveitado (assinatura ${current.id})`);
      } else if (error) {
        console.error("[programada-webhook] trava do 1º pedido não gravada:", error.message);
      }
    }

    // Estimativa da próxima cobrança (a rotina diária ajusta de novo 3 dias antes).
    if (current.asaas_subscription_id) {
      const estimativa = await recurringDelivery(supabase, deps.channel, deps.programada, current.id, delivery.shipping);
      await updateAsaasSubscription(
        deps.asaas,
        current.asaas_subscription_id,
        { ...(estimativa && estimativa.delivery.lines.length > 0 ? { value: estimativa.delivery.total } : {}), nextDueDate: next, updatePendingPayments: true },
        deps.fetchFn,
      );
    }

    try {
      await deps.onDeliveryPaid({ orderId, sub: { ...current, entregas: cycle, next_charge_date: next }, cycle });
    } catch (err) {
      console.error("[programada-webhook] aviso de entrega paga falhou:", (err as Error).message);
    }
    return { status: 200, body: "ok" };
  } catch (err) {
    return fail("exceção ao processar:", (err as Error).message);
  }
}
