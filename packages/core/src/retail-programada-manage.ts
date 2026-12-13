// packages/core/src/retail-programada-manage.ts
import type { SupabaseClient } from "@supabase/supabase-js";
import { cancelAsaasSubscription, createAsaasRecurringCheckout, updateAsaasSubscription, type AsaasConfig } from "./asaas";
import { quoteShipping, type MelhorEnvioConfig } from "./melhor-envio";
import { addDays, addWeeks, buildDelivery, cycleFor, isValidInterval, todayInSaoPaulo, type ProgramadaConfig } from "./retail-programada";
import { findSubscription, recurringDelivery, SUB_SELECT, subscriptionItems, type SubRow } from "./retail-programada-db";
import { shippingPackageFor } from "./shipping-package";

export type ProgramadaView = {
  status: string; intervalWeeks: number; nextChargeDate: string; customerName: string; entregas: number;
  items: { productId: string; name: string; qty: number }[]; canChange: boolean; canChangeQty: boolean; canResume: boolean;
};
export type Acao =
  | { tipo: "pular" }
  | { tipo: "adiar"; semanas: 1 | 2 }
  | { tipo: "intervalo"; weeks: number }
  | { tipo: "quantidade"; productId: string; qty: number }
  | { tipo: "cancelar" };
export type ManageDeps = {
  supabase: SupabaseClient; asaas: AsaasConfig; melhorEnvio: MelhorEnvioConfig; channel: string; programada: ProgramadaConfig; siteUrl: string;
  today?: string; fetchFn?: typeof fetch;
};

const ERRO = "Não foi possível salvar agora. Tente novamente em instantes.";
const data = (iso: string) => iso.split("-").reverse().join("/");

const DUAS_HORAS = 2 * 60 * 60 * 1000;
const PRIMEIRA_ENTREGA = "Sua primeira entrega ainda está sendo confirmada. Tente de novo em alguns minutos.";
const TROCA_ABERTA = "Há uma troca de cartão em andamento. Conclua o pagamento ou aguarde para mudar a quantidade.";

/** Troca de cartão aberta há menos de 2 h (depois disso o checkout dela já venceu). */
function trocaAberta(sub: SubRow, now = Date.now()): boolean {
  if (!sub.replacement_checkout_id) return false;
  const inicio = sub.replacement_started_at ? Date.parse(sub.replacement_started_at) : NaN;
  return !(Number.isFinite(inicio) && now - inicio > DUAS_HORAS);
}

/**
 * Antes do 1º pagamento confirmado (entregas = 0) o pedido do ciclo 1 ainda depende de pending_delivery:
 * nenhuma ação do cliente pode mexer nela.
 */
function podeMudar(sub: SubRow, today: string): boolean {
  return sub.status === "ativa" && sub.entregas >= 1 && sub.next_charge_date > addDays(today, 1);
}

/** Quantidade só muda antes da janela da rotina diária (D-3), e não com uma troca de cartão aberta (que já cobrou as quantidades atuais). */
function podeMudarQtd(sub: SubRow, today: string): boolean {
  return podeMudar(sub, today) && sub.next_charge_date > addDays(today, 3) && !trocaAberta(sub);
}

async function porToken(supabase: SupabaseClient, token: string): Promise<SubRow | null> {
  // Token de alta entropia (192 bits) e busca por igualdade exata no banco; o tamanho limitado evita consultas com lixo.
  if (!token || token.length > 200) return null;
  const r = await findSubscription(supabase, "access_token", token);
  return r.ok ? r.sub : null;
}

export async function getProgramadaView(supabase: SupabaseClient, token: string, today = todayInSaoPaulo()): Promise<{ view: ProgramadaView; sub: SubRow } | null> {
  const sub = await porToken(supabase, token);
  if (!sub) return null;
  const items = (await subscriptionItems(supabase, sub.id)) ?? [];
  const nomes = new Map<string, string>();
  if (items.length > 0) {
    const { data: rows } = await supabase.from("products").select("id, name").in("id", items.map((i) => i.product_id));
    for (const r of (rows as { id: string; name: string }[] | null) ?? []) nomes.set(r.id, r.name);
  }
  return {
    sub,
    view: {
      status: sub.status,
      intervalWeeks: sub.interval_weeks,
      nextChargeDate: sub.next_charge_date,
      customerName: sub.customer_name,
      entregas: sub.entregas,
      items: items.map((i) => ({ productId: i.product_id, name: nomes.get(i.product_id) ?? "Produto", qty: i.qty })),
      canChange: podeMudar(sub, today),
      canChangeQty: podeMudarQtd(sub, today),
      canResume: sub.status === "pausada",
    },
  };
}

async function moverData(deps: ManageDeps, sub: SubRow, novaData: string): Promise<{ ok: true; sub: SubRow } | { ok: false; error: string }> {
  if (sub.asaas_subscription_id) {
    const r = await updateAsaasSubscription(deps.asaas, sub.asaas_subscription_id, { nextDueDate: novaData, updatePendingPayments: true }, deps.fetchFn);
    if (!r.ok) return { ok: false, error: ERRO };
  }
  const { error } = await deps.supabase
    .from("retail_subscriptions")
    .update({ next_charge_date: novaData, pending_delivery: null, updated_at: new Date().toISOString() })
    .eq("id", sub.id);
  if (error) {
    console.error("[programada] data não gravada:", sub.id, error.message);
    return { ok: false, error: ERRO };
  }
  return { ok: true, sub: { ...sub, next_charge_date: novaData, pending_delivery: null } };
}

export async function aplicarAcao(deps: ManageDeps, token: string, acao: Acao): Promise<{ ok: true; sub: SubRow } | { ok: false; error: string }> {
  const sub = await porToken(deps.supabase, token);
  if (!sub) return { ok: false, error: "Link inválido ou expirado. Peça um novo link." };
  const today = deps.today ?? todayInSaoPaulo();
  const now = new Date().toISOString();

  if (acao.tipo === "cancelar") {
    if (sub.status === "cancelada") return { ok: true, sub };
    // Nunca marca cancelada sem cancelar no Asaas: sem o id da assinatura ela seguiria cobrando.
    if ((sub.status !== "ativa" && sub.status !== "pausada") || !sub.asaas_subscription_id) return { ok: false, error: "Tente de novo em alguns instantes." };
    const r = await cancelAsaasSubscription(deps.asaas, sub.asaas_subscription_id, deps.fetchFn);
    if (!r.ok) return { ok: false, error: ERRO };
    const { error } = await deps.supabase.from("retail_subscriptions").update({ status: "cancelada", canceled_at: now, updated_at: now }).eq("id", sub.id);
    if (error) {
      console.error("[programada] cancelamento não gravado:", sub.id, error.message);
      return { ok: false, error: ERRO };
    }
    return { ok: true, sub: { ...sub, status: "cancelada" } };
  }

  if (!podeMudar(sub, today)) {
    if (sub.status !== "ativa") return { ok: false, error: "Esta compra programada não está ativa." };
    if (sub.entregas < 1) return { ok: false, error: PRIMEIRA_ENTREGA };
    return { ok: false, error: `A entrega de ${data(sub.next_charge_date)} já está sendo preparada. Você pode mudar a partir da próxima.` };
  }

  if (acao.tipo === "pular") return moverData(deps, sub, addWeeks(sub.next_charge_date, sub.interval_weeks));
  if (acao.tipo === "adiar") {
    if (acao.semanas !== 1 && acao.semanas !== 2) return { ok: false, error: "Escolha adiar 1 ou 2 semanas." };
    return moverData(deps, sub, addWeeks(sub.next_charge_date, acao.semanas));
  }
  if (acao.tipo === "intervalo") {
    if (!isValidInterval(deps.programada, acao.weeks)) return { ok: false, error: "Escolha um dos intervalos oferecidos." };
    const { error } = await deps.supabase.from("retail_subscriptions").update({ interval_weeks: acao.weeks, updated_at: now }).eq("id", sub.id);
    if (error) {
      console.error("[programada] intervalo não gravado:", sub.id, error.message);
      return { ok: false, error: ERRO };
    }
    return { ok: true, sub: { ...sub, interval_weeks: acao.weeks } };
  }

  // quantidade
  if (trocaAberta(sub)) return { ok: false, error: TROCA_ABERTA };
  if (!podeMudarQtd(sub, today)) return { ok: false, error: "A quantidade da próxima entrega já foi fechada. Você pode mudar depois que ela for cobrada." };
  if (!Number.isInteger(acao.qty) || acao.qty < 0 || acao.qty > 999) return { ok: false, error: "Quantidade inválida." };
  const items = await subscriptionItems(deps.supabase, sub.id);
  if (!items) return { ok: false, error: ERRO };
  if (!items.some((i) => i.product_id === acao.productId)) return { ok: false, error: "Item não encontrado." };
  if (acao.qty === 0 && items.length === 1) return { ok: false, error: "Para parar as entregas, cancele a compra programada." };
  const q = deps.supabase.from("retail_subscription_items");
  const { error } =
    acao.qty === 0
      ? await q.delete().eq("subscription_id", sub.id).eq("product_id", acao.productId)
      : await q.update({ qty: acao.qty }).eq("subscription_id", sub.id).eq("product_id", acao.productId);
  if (error) {
    console.error("[programada] quantidade não gravada:", sub.id, error.message);
    return { ok: false, error: ERRO };
  }
  const { error: limpaError } = await deps.supabase.from("retail_subscriptions").update({ pending_delivery: null, updated_at: now }).eq("id", sub.id);
  if (limpaError) {
    console.error("[programada] entrega gravada não limpa:", sub.id, limpaError.message);
    return { ok: false, error: ERRO };
  }
  return { ok: true, sub: { ...sub, pending_delivery: null } };
}

/** Troca de cartão (ou retomada de pausada): a próxima entrega é cobrada agora no cartão novo e a assinatura nova substitui a antiga. */
export async function trocarCartao(deps: ManageDeps, token: string): Promise<{ ok: true; paymentUrl: string } | { ok: false; error: string }> {
  const sub = await porToken(deps.supabase, token);
  if (!sub || (sub.status !== "ativa" && sub.status !== "pausada")) return { ok: false, error: "Esta compra programada não pode receber um cartão novo." };
  if (sub.entregas < 1) return { ok: false, error: PRIMEIRA_ENTREGA };
  if (trocaAberta(sub)) {
    return { ok: false, error: "Já existe uma troca de cartão em andamento. Conclua o pagamento no link aberto ou aguarde uma hora para gerar outro." };
  }
  const semFrete = await recurringDelivery(deps.supabase, deps.channel, deps.programada, sub.id, 0);
  if (!semFrete) return { ok: false, error: ERRO };
  if (semFrete.delivery.lines.length === 0) return { ok: false, error: "Os itens da sua compra programada estão sem estoque agora. Tente mais tarde." };
  const quote = await quoteShipping(
    deps.melhorEnvio,
    { toCep: sub.cep, pkg: shippingPackageFor(semFrete.delivery.lines), insuranceValue: semFrete.delivery.subtotal },
    deps.fetchFn,
  );
  if (!quote.ok || quote.options.length === 0) return { ok: false, error: ERRO };
  const frete = quote.options.find((o) => o.serviceId === sub.service_id) ?? [...quote.options].sort((a, b) => a.price - b.price)[0];
  const delivery = buildDelivery(semFrete.delivery.lines, deps.programada, false, frete.price);
  const today = deps.today ?? todayInSaoPaulo();

  const checkout = await createAsaasRecurringCheckout(
    deps.asaas,
    {
      reference: `prog:${sub.id}:troca`,
      firstValue: delivery.total,
      cycle: cycleFor(sub.interval_weeks),
      nextDueDate: addWeeks(today, sub.interval_weeks),
      customer: { nome: sub.customer_name, cpf: sub.customer_cpf, email: sub.customer_email, whatsapp: sub.customer_whatsapp },
      successUrl: `${deps.siteUrl}/programada/${sub.access_token}?cartao=1`,
      cancelUrl: `${deps.siteUrl}/programada/${sub.access_token}`,
      expiredUrl: `${deps.siteUrl}/programada/${sub.access_token}`,
      minutesToExpire: 60,
    },
    deps.fetchFn,
  );
  if (!checkout.ok) return { ok: false, error: ERRO };
  const { error } = await deps.supabase
    .from("retail_subscriptions")
    // A entrega da troca fica em replacement_delivery: pending_delivery é da rotina diária, e um checkout de troca
    // abandonado não pode prendê-la nem ser sobrescrito por ela.
    .update({ replacement_checkout_id: checkout.checkoutId, replacement_started_at: new Date().toISOString(), replacement_delivery: delivery, updated_at: new Date().toISOString() })
    .eq("id", sub.id);
  if (error) {
    console.error("[programada] troca de cartão não gravada:", sub.id, error.message);
    return { ok: false, error: ERRO };
  }
  return { ok: true, paymentUrl: checkout.link };
}

const QUINZE_MIN = 15 * 60 * 1000;

/** Assinaturas ativas/pausadas do e-mail. Devolve [] (como se não houvesse) se algum link foi enviado há menos de 15 min. */
export async function linksPorEmail(supabase: SupabaseClient, email: string, now: Date = new Date()): Promise<SubRow[]> {
  const e = email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return [];
  const { data, error } = await supabase.from("retail_subscriptions").select(SUB_SELECT).eq("customer_email", e).in("status", ["ativa", "pausada"]);
  if (error) {
    console.error("[programada] links não consultados:", error.message);
    return [];
  }
  const subs = (data as unknown as SubRow[] | null) ?? [];
  if (subs.some((s) => s.link_sent_at && now.getTime() - Date.parse(s.link_sent_at) < QUINZE_MIN)) return [];
  return subs;
}

export async function marcarLinkEnviado(supabase: SupabaseClient, ids: string[], now: Date = new Date()): Promise<void> {
  const { error } = await supabase.from("retail_subscriptions").update({ link_sent_at: now.toISOString() }).in("id", ids);
  if (error) console.error("[programada] envio do link não registrado:", error.message);
}
