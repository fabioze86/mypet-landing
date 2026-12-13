// packages/core/src/retail-programada-webhook.ts
import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  cancelAsaasSubscription, getAsaasSubscriptionReference, isValidWebhookToken, parseAsaasEvent, updateAsaasSubscription, type AsaasConfig, type AsaasEvent,
} from "./asaas";
import { addWeeks, programadaDiscount, todayInSaoPaulo, type Delivery, type ProgramadaConfig } from "./retail-programada";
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
  /**
   * Cobrança sem entrega a criar: nenhum item disponível, ou (motivo "sem_assinatura") pagamento da compra programada
   * que não casou com nenhuma assinatura. Avisa a equipe. Só ids, nunca dados pessoais.
   */
  onUnfulfilledCharge?: (info: { subscriptionId: string; paymentId: string; motivo?: "sem_assinatura" }) => Promise<void>;
};

const FALHAS_PARA_PAUSAR = 2;
const round2 = (n: number) => Math.round(n * 100) / 100;
const EVENTOS_DE_FALHA = new Set(["PAYMENT_OVERDUE", "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED", "PAYMENT_REPROVED_BY_RISK_ANALYSIS"]);

type Achada = { sub: SubRow; replacement: boolean };
type Tentativa = [Parameters<typeof findSubscription>[1], string | null, boolean];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** externalReference dos checkouts da compra programada: `prog:<uuid>` (1º pedido) ou `prog:<uuid>:troca` (troca de cartão). */
export function parseProgRef(ref: string | null | undefined): { id: string; troca: boolean } | null {
  const m = ref?.match(/^prog:([^:]+)(:troca)?$/);
  if (!m || !UUID.test(m[1])) return null;
  return { id: m[1], troca: Boolean(m[2]) };
}

/** `programada`: o evento é da compra programada (pela referência), mesmo sem assinatura achada. */
async function localizar(
  deps: ProgramadaWebhookDeps,
  ev: AsaasEvent,
): Promise<{ ok: true; found: Achada | null; programada: boolean; refId: string | null } | { ok: false }> {
  const buscar = async (tentativas: Tentativa[]): Promise<{ ok: true; found: Achada | null } | { ok: false }> => {
    for (const [column, value, replacement] of tentativas) {
      if (!value) continue;
      const r = await findSubscription(deps.supabase, column, value);
      if (!r.ok) return { ok: false };
      if (r.sub) return { ok: true, found: { sub: r.sub, replacement } };
    }
    return { ok: true, found: null };
  };
  if (ev.kind === "checkout") {
    const r = await buscar([["asaas_checkout_id", ev.checkoutId, false], ["replacement_checkout_id", ev.checkoutId, true]]);
    return r.ok ? { ...r, programada: Boolean(r.found), refId: null } : r;
  }

  let ref = parseProgRef(ev.externalReference);
  let programada = Boolean(ev.externalReference?.startsWith("prog:"));
  const porRef = (): Tentativa[] => (ref ? [["id", ref.id, ref.troca]] : []);
  const tentativas: Tentativa[] =
    ev.kind === "subscription"
      ? [["asaas_checkout_id", ev.checkoutSession, false], ["replacement_checkout_id", ev.checkoutSession, true], ...porRef()]
      : [
          ["asaas_subscription_id", ev.subscriptionId, false], ["asaas_checkout_id", ev.checkoutSession, false],
          ["replacement_checkout_id", ev.checkoutSession, true], ...porRef(),
        ];
  const r = await buscar(tentativas);
  if (!r.ok) return r;
  if (r.found || ev.kind !== "payment" || programada || !ev.subscriptionId) return { ...r, programada: programada || Boolean(r.found), refId: ref?.id ?? null };

  // Pagamento de uma assinatura desconhecida e sem referência no evento: a referência da assinatura no Asaas diz se é nossa.
  const g = await getAsaasSubscriptionReference(deps.asaas, ev.subscriptionId, deps.fetchFn);
  if (!g.ok) return { ok: false };
  programada = Boolean(g.externalReference?.startsWith("prog:"));
  ref = parseProgRef(g.externalReference);
  if (!ref) return { ok: true, found: null, programada, refId: null };
  const r2 = await buscar(porRef());
  return r2.ok ? { ...r2, programada, refId: ref.id } : r2;
}

/** O desconto da entrega é o de 1º pedido (maior que o recorrente sobre os mesmos itens programados)? */
function descontoDePrimeiroPedido(d: Delivery, cfg: ProgramadaConfig): boolean {
  const programados = d.lines.filter((l) => l.programada).reduce((t, l) => t + l.unitPrice * l.qty, 0);
  return d.discount > programadaDiscount(cfg, programados, false) + 0.005;
}

export async function handleProgramadaWebhook(
  deps: ProgramadaWebhookDeps,
  req: { token: string | null; body: unknown },
): Promise<WebhookResult | null> {
  if (!isValidWebhookToken(deps.asaas, req.token)) return null;
  const ev = parseAsaasEvent(req.body);
  if (!ev) return null;
  if (ev.kind === "payment" && !ev.subscriptionId && !ev.checkoutSession && !ev.externalReference?.startsWith("prog:")) return null;

  const loc = await localizar(deps, ev);
  if (!loc.ok) return { status: 500, body: "erro" };
  if (!loc.found) {
    if (ev.kind !== "payment" || !loc.programada) return null;
    // Pagamento da compra programada sem assinatura achada: nunca responde 200 (o Asaas não reenviaria e o cliente
    // ficaria cobrado sem pedido). 500 faz o Asaas tentar de novo; a equipe é avisada só com ids.
    console.error("[programada-webhook] pagamento da compra programada sem assinatura; aguardando reenvio. pagamento", ev.paymentId);
    if (ev.event === "PAYMENT_CONFIRMED") {
      try {
        await deps.onUnfulfilledCharge?.({ subscriptionId: loc.refId ?? ev.subscriptionId ?? "desconhecida", paymentId: ev.paymentId, motivo: "sem_assinatura" });
      } catch (err) {
        console.error("[programada-webhook] aviso à equipe falhou:", (err as Error).name);
      }
    }
    return { status: 500, body: "erro" };
  }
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
        const { error } = await supabase.from("retail_subscriptions").update({ status: "ativa", updated_at: now }).eq("id", sub.id).neq("status", "cancelada");
        if (error) return fail("assinatura não ativada:", error.message);
      }
      if ((ev.event === "CHECKOUT_EXPIRED" || ev.event === "CHECKOUT_CANCELED") && !replacement && sub.status === "aguardando_pagamento") {
        const { error } = await supabase.from("retail_subscriptions").update({ status: "expirada", updated_at: now }).eq("id", sub.id);
        if (error) return fail("assinatura não expirada:", error.message);
      }
      if ((ev.event === "CHECKOUT_EXPIRED" || ev.event === "CHECKOUT_CANCELED") && replacement) {
        // Só a entrega da troca sai: pending_delivery é da rotina diária e continua valendo.
        const { error } = await supabase
          .from("retail_subscriptions")
          .update({ replacement_checkout_id: null, replacement_started_at: null, replacement_delivery: null, updated_at: now })
          .eq("id", sub.id);
        if (error) return fail("troca de cartão não limpa:", error.message);
      }
      return { status: 200, body: "ok" };
    }

    if (ev.kind === "subscription") {
      // Assinatura nova da troca de cartão: só é adotada quando o pagamento dela confirma (PAYMENT_CONFIRMED).
      if (replacement) return { status: 200, body: "ok" };
      if (ev.event === "SUBSCRIPTION_CREATED" && !sub.asaas_subscription_id && sub.status === "cancelada") {
        // Cancelada antes de o Asaas criar a assinatura: cancela a nova, senão ela cobra para sempre. 404 conta como ok.
        const c = await cancelAsaasSubscription(deps.asaas, ev.subscriptionId, deps.fetchFn);
        if (!c.ok) return fail("assinatura criada após o cancelamento não cancelada:", sub.id);
      } else if (ev.event === "SUBSCRIPTION_CREATED" && !sub.asaas_subscription_id) {
        const { error } = await supabase.from("retail_subscriptions").update({ asaas_subscription_id: ev.subscriptionId, updated_at: now }).eq("id", sub.id);
        if (error) return fail("assinatura do Asaas não vinculada:", error.message);
      }
      return { status: 200, body: "ok" };
    }

    if (EVENTOS_DE_FALHA.has(ev.event)) {
      // Só assinatura ativa conta falha; e o mesmo pagamento recusado pode vir em mais de um evento (REFUSED + OVERDUE).
      if (sub.status !== "ativa" || sub.last_failed_payment_id === ev.paymentId) return { status: 200, body: "ignorado" };
      const falhas = sub.falhas_seguidas + 1;
      const paused = falhas >= FALHAS_PARA_PAUSAR;
      // Inativa no Asaas antes de gravar: se falhar, nada foi contado e o reenvio repete tudo com segurança.
      if (paused && sub.asaas_subscription_id) {
        const r = await updateAsaasSubscription(deps.asaas, sub.asaas_subscription_id, { status: "INACTIVE" }, deps.fetchFn);
        if (!r.ok) return fail("assinatura não inativada no Asaas:", sub.id);
      }
      const { error } = await supabase
        .from("retail_subscriptions")
        .update({ falhas_seguidas: falhas, last_failed_payment_id: ev.paymentId, ...(paused ? { status: "pausada" } : {}), updated_at: now })
        .eq("id", sub.id);
      if (error) return fail("falha não registrada:", error.message);
      try {
        await deps.onPaymentFailed({ sub: { ...sub, falhas_seguidas: falhas, status: paused ? "pausada" : sub.status }, paused });
      } catch (err) {
        console.error("[programada-webhook] aviso de falha não enviado:", (err as Error).message);
      }
      return { status: 200, body: "ok" };
    }

    if (ev.event !== "PAYMENT_CONFIRMED") return { status: 200, body: "ignorado" };

    // Só assinatura ativa (ou aguardando o 1º pagamento) volta/continua ativa; a troca de cartão também reativa uma pausada.
    // Cancelada/expirada nunca ressuscita: o pedido pago é criado (o dinheiro entrou), mas status e datas ficam como estão.
    let activate = sub.status === "ativa" || sub.status === "aguardando_pagamento" || (replacement && sub.status === "pausada");

    // Troca de cartão: a assinatura nova (do checkout de troca) substitui a antiga.
    let current = sub;
    if (replacement && !activate) {
      // Assinatura cancelada/expirada: a cobrança já aconteceu (o pedido pago sai abaixo), mas a assinatura nova
      // do Asaas não pode continuar cobrando. Cancela e NÃO adota o id novo; 404 (já cancelada) conta como ok.
      if (ev.subscriptionId) {
        const c = await cancelAsaasSubscription(deps.asaas, ev.subscriptionId, deps.fetchFn);
        if (!c.ok) return fail("assinatura nova da troca não cancelada:", sub.id);
      }
    } else if (replacement) {
      if (sub.asaas_subscription_id && ev.subscriptionId && sub.asaas_subscription_id !== ev.subscriptionId) {
        // Cancela antes de gravar a troca; no reenvio, 404 (já cancelada) conta como sucesso.
        const c = await cancelAsaasSubscription(deps.asaas, sub.asaas_subscription_id, deps.fetchFn);
        if (!c.ok) return fail("assinatura antiga não cancelada:", sub.id);
      }
      const swap = {
        asaas_subscription_id: ev.subscriptionId ?? sub.asaas_subscription_id, asaas_checkout_id: sub.replacement_checkout_id ?? sub.asaas_checkout_id,
        replacement_checkout_id: null, replacement_started_at: null, status: "ativa", updated_at: now,
      };
      // neq: o cliente pode ter cancelado no meio. Nesse caso nada é adotado e a assinatura nova é cancelada no Asaas.
      const { data: trocadas, error } = await supabase.from("retail_subscriptions").update(swap).eq("id", sub.id).neq("status", "cancelada").select("id");
      if (error) return fail("troca de cartão não gravada:", error.message);
      if (((trocadas as unknown[] | null) ?? []).length === 0) {
        if (ev.subscriptionId) {
          const c = await cancelAsaasSubscription(deps.asaas, ev.subscriptionId, deps.fetchFn);
          if (!c.ok) return fail("assinatura nova da troca não cancelada:", sub.id);
        }
        activate = false;
      } else {
        current = { ...sub, ...swap } as SubRow;
      }
    } else if (!sub.asaas_subscription_id && ev.subscriptionId && sub.status === "cancelada") {
      const c = await cancelAsaasSubscription(deps.asaas, ev.subscriptionId, deps.fetchFn);
      if (!c.ok) return fail("assinatura criada após o cancelamento não cancelada:", sub.id);
    } else if (!sub.asaas_subscription_id && ev.subscriptionId) {
      const { error } = await supabase.from("retail_subscriptions").update({ asaas_subscription_id: ev.subscriptionId, updated_at: now }).eq("id", sub.id);
      if (error) return fail("assinatura do Asaas não vinculada:", error.message);
      current = { ...sub, asaas_subscription_id: ev.subscriptionId };
    }

    // Pagamento da troca de cartão: o próprio evento (replacement) ou o reenvio dele depois de a troca já ter sido gravada
    // (a assinatura nova já é a atual e a entrega da troca ainda não foi consumida).
    const usarTroca =
      replacement ||
      (Boolean(current.replacement_delivery) && !current.replacement_checkout_id && Boolean(ev.subscriptionId) && ev.subscriptionId === current.asaas_subscription_id);
    const gravada = (usarTroca ? current.replacement_delivery : current.pending_delivery) ?? null;

    // Entrega a cobrar: a gravada (rotina diária ou troca de cartão) ou, sem ela, reprecificada agora (frete = o que o Asaas cobrou − produtos).
    const resolveDelivery = async (): Promise<Delivery | "vazia" | null> => {
      if (gravada) return gravada;
      console.error("[programada-webhook] cobrança sem entrega gravada; reprecificando", current.id);
      const r = await recurringDelivery(supabase, deps.channel, deps.programada, current.id, 0);
      if (!r) return null;
      const d = r.delivery;
      if (d.lines.length === 0) return "vazia";
      const shipping = ev.value > 0 ? Math.max(0, round2(ev.value - (d.subtotal - d.discount))) : d.shipping;
      return { ...d, shipping, total: round2(d.subtotal - d.discount + shipping) };
    };
    // Sem nenhum item disponível não há pedido a criar. O evento fica gravado (sem reenvio infinito) e a loja trata à mão.
    const semItens = async (): Promise<WebhookResult> => {
      console.error("[programada-webhook] cobrança paga sem itens disponíveis; tratar manualmente. assinatura", current.id, "pagamento", ev.paymentId);
      try {
        await deps.onUnfulfilledCharge?.({ subscriptionId: current.id, paymentId: ev.paymentId });
      } catch (err) {
        console.error("[programada-webhook] aviso à equipe falhou:", (err as Error).message);
      }
      return { status: 200, body: "ignorado" };
    };

    let delivery: Delivery | null = null;
    let orderId: string;
    let cycle = current.entregas + 1;
    let descontoDoPedido: number;
    let frete: number;
    let retomada = false;

    // Trava do desconto do 1º pedido: idempotente (23505 = já gravada), então também roda nas saídas "duplicado",
    // para o caso de a assinatura ter avançado e a execução ter caído antes de gravar a trava.
    const travarPrimeiroPedido = async (ciclo: number, desconto: number, silencioso: boolean) => {
      if (ciclo !== 1 || !(desconto > 0)) return;
      const { error } = await supabase.from("retail_first_order_discounts").insert({ cpf: current.customer_cpf, subscription_id: current.id });
      if (error?.code === "23505") {
        // Risco aceito: o mesmo CPF abriu checkouts em paralelo. Só o id da assinatura vai ao log (LGPD).
        if (!silencioso) console.warn(`[programada-webhook] desconto do 1º pedido reaproveitado (assinatura ${current.id})`);
      } else if (error) {
        console.error("[programada-webhook] trava do 1º pedido não gravada:", error.message);
      }
    };

    type Existente = { id: string; subscription_cycle: number | null; discount: number | null; shipping_price: number | null };
    const buscarExistente = () =>
      supabase.from("orders").select("id, subscription_cycle, discount, shipping_price").eq("asaas_payment_id", ev.paymentId).maybeSingle();
    if (!gravada) {
      // Sem entrega gravada pode ser um reenvio de pagamento já concluído (a entrega foi consumida): evita reprecificar à toa.
      const { data: pre } = await buscarExistente();
      const p = pre as Existente | null;
      if (p && current.entregas >= (p.subscription_cycle ?? current.entregas + 1)) {
        await travarPrimeiroPedido(p.subscription_cycle ?? 0, Number(p.discount ?? 0), true);
        return { status: 200, body: "duplicado" };
      }
    }

    const first = await resolveDelivery();
    if (first === "vazia") return await semItens();
    if (!first) return fail("entrega não reprecificada:", current.id);
    delivery = first;
    if (ev.value > 0 && Math.abs(ev.value - delivery.total) > 0.01) {
      console.warn(`[programada-webhook] valor cobrado difere da entrega (assinatura ${current.id}, pagamento ${ev.paymentId})`);
    }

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
      if (orderError.code !== "23505") return fail("pedido da entrega não gravado:", orderError.message);
      // O pedido já existe (reenvio, ou uma etapa posterior falhou antes): retoma o que faltou, sem duplicar nada.
      const { data: ex, error: exError } = await buscarExistente();
      // Sem pedido deste pagamento, o conflito é do índice (assinatura, ciclo): outro pagamento ocupa o ciclo e ainda não
      // avançou a assinatura. 500 faz o Asaas reenviar; no reenvio o ciclo já é o seguinte.
      if (exError || !ex) return fail("pedido existente não encontrado ou ciclo ocupado por outro pagamento:", exError?.message ?? ev.paymentId);
      const e = ex as Existente;
      orderId = e.id;
      cycle = e.subscription_cycle ?? cycle;
      descontoDoPedido = Number(e.discount ?? 0);
      frete = Number(e.shipping_price ?? 0);
      // Assinatura já avançada para este ciclo: itens, frete e pagamento (etapas anteriores) estão feitos.
      if (current.entregas >= cycle) {
        await travarPrimeiroPedido(cycle, descontoDoPedido, true);
        return { status: 200, body: "duplicado" };
      }
      retomada = true;
    } else {
      orderId = (order as { id: string }).id;
      descontoDoPedido = delivery.discount;
      frete = delivery.shipping;
    }

    const existe = async (table: "order_items" | "order_shipping"): Promise<boolean | null> => {
      const { data, error } = await supabase.from(table).select("order_id").eq("order_id", orderId).limit(1);
      if (error) return null;
      return ((data as unknown[] | null)?.length ?? 0) > 0;
    };

    const temItens = retomada ? await existe("order_items") : false;
    if (temItens === null) return fail("itens da entrega não consultados:", orderId);
    if (!temItens) {
      const { error: itemsError } = await supabase.from("order_items").insert(
        delivery.lines.map((l) => ({ order_id: orderId, product_id: l.id, product_name_snapshot: l.name, qty: l.qty, unit_price: l.unitPrice })),
      );
      if (itemsError) return fail("itens da entrega não gravados:", itemsError.message);
    }
    const temFrete = retomada ? await existe("order_shipping") : false;
    if (temFrete === null) return fail("entrega não consultada:", orderId);
    if (!temFrete) {
      const { error: shipError } = await supabase.from("order_shipping").insert({
        order_id: orderId,
        cep: current.cep, logradouro: current.logradouro, numero: current.numero, complemento: current.complemento ?? "",
        bairro: current.bairro, cidade: current.cidade, uf: current.uf,
        service_id: current.service_id, service_name: current.service_name, price: frete,
      });
      if (shipError) return fail("entrega não gravada:", shipError.message);
    }
    const { error: paidError } = await supabase.rpc("mark_order_paid", { p_order_id: orderId });
    if (paidError) return fail("pedido da entrega não marcado como pago:", paidError.message);

    const today = deps.today ?? todayInSaoPaulo();
    const next = addWeeks(today, current.interval_weeks);
    // `lt("entregas", cycle)` torna o avanço idempotente mesmo com dois eventos do mesmo pagamento em paralelo.
    // Duas gravações, ambas presas a `lt("entregas", cycle)` (idempotentes com dois eventos do mesmo pagamento em paralelo):
    // 1) reativação (status, datas, entrega da rotina), com neq: não ressuscita uma assinatura cancelada no meio;
    // 2) avanço do ciclo, sem guarda de status: o ciclo pago fica sempre registrado. Sem isso, uma cobrança paga
    //    tarde numa assinatura cancelada deixaria `entregas` para trás e o índice (assinatura, ciclo) travaria o
    //    próximo pagamento em 500 para sempre. A reativação vem antes: se o avanço falhar, o reenvio repete as duas.
    if (activate) {
      const { error: reativaError } = await supabase
        .from("retail_subscriptions")
        .update({ falhas_seguidas: 0, status: "ativa", next_charge_date: next, pending_delivery: null, updated_at: now })
        .eq("id", current.id)
        .lt("entregas", cycle)
        .neq("status", "cancelada");
      if (reativaError) return fail("assinatura não reativada:", reativaError.message);
    }
    const { error: subError } = await supabase
      .from("retail_subscriptions")
      .update({
        entregas: cycle,
        ...(usarTroca ? { replacement_delivery: null, replacement_checkout_id: null, replacement_started_at: null } : {}),
        updated_at: now,
      })
      .eq("id", current.id)
      .lt("entregas", cycle);
    if (subError) return fail("assinatura não avançada:", subError.message);

    // Só avisa o reuso quando a entrega levou mesmo o desconto de 1º pedido (um CPF que voltou ganha só o recorrente).
    await travarPrimeiroPedido(cycle, descontoDoPedido, !descontoDePrimeiroPedido(delivery, deps.programada));

    // Estimativa da próxima cobrança. Se falhar, a assinatura fica marcada (asaas_sync_pending) e a rotina diária
    // reenvia a próxima data; o valor é reajustado por ela 3 dias antes da cobrança.
    if (activate && current.asaas_subscription_id) {
      const estimativa = await recurringDelivery(supabase, deps.channel, deps.programada, current.id, frete);
      const r = await updateAsaasSubscription(
        deps.asaas,
        current.asaas_subscription_id,
        { ...(estimativa && estimativa.delivery.lines.length > 0 ? { value: estimativa.delivery.total } : {}), nextDueDate: next, updatePendingPayments: true },
        deps.fetchFn,
      );
      if (!r.ok) {
        console.error("[programada-webhook] estimativa da próxima cobrança não atualizada no Asaas; a rotina diária reenvia. assinatura", current.id);
        const { error } = await supabase.from("retail_subscriptions").update({ asaas_sync_pending: true, updated_at: now }).eq("id", current.id);
        if (error) console.error("[programada-webhook] pendência de sincronização não gravada. assinatura", current.id);
      }
    }

    try {
      await deps.onDeliveryPaid({ orderId, sub: { ...current, entregas: cycle, next_charge_date: activate ? next : current.next_charge_date }, cycle });
    } catch (err) {
      console.error("[programada-webhook] aviso de entrega paga falhou:", (err as Error).message);
    }
    return { status: 200, body: "ok" };
  } catch (err) {
    return fail("exceção ao processar:", (err as Error).message);
  }
}
