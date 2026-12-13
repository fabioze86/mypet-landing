// packages/core/src/retail-programada-db.ts
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildDelivery, type Delivery, type ProgramadaConfig } from "./retail-programada";
import { priceAvailable } from "./retail-programada-server";

export type SubRow = {
  id: string; status: string; access_token: string;
  customer_name: string; customer_cpf: string; customer_email: string; customer_whatsapp: string;
  cep: string; logradouro: string; numero: string; complemento: string | null; bairro: string; cidade: string; uf: string;
  service_id: number; service_name: string; interval_weeks: number; next_charge_date: string;
  entregas: number; falhas_seguidas: number; last_failed_payment_id: string | null; pending_delivery: Delivery | null;
  asaas_checkout_id: string | null; asaas_subscription_id: string | null; replacement_checkout_id: string | null;
  replacement_started_at?: string | null; link_sent_at?: string | null;
  /** Entrega que o checkout de troca de cartão cobra (separada de pending_delivery, que é da rotina diária). */
  replacement_delivery?: Delivery | null;
  /** O ajuste da próxima data no Asaas falhou depois de um pagamento: a rotina diária reenvia. */
  asaas_sync_pending?: boolean;
};

export const SUB_SELECT =
  "id, status, access_token, customer_name, customer_cpf, customer_email, customer_whatsapp, cep, logradouro, numero, complemento, " +
  "bairro, cidade, uf, service_id, service_name, interval_weeks, next_charge_date, entregas, falhas_seguidas, last_failed_payment_id, pending_delivery, " +
  "asaas_checkout_id, asaas_subscription_id, replacement_checkout_id, replacement_started_at, link_sent_at, replacement_delivery, asaas_sync_pending";

export async function findSubscription(
  supabase: SupabaseClient,
  column: "id" | "access_token" | "asaas_checkout_id" | "asaas_subscription_id" | "replacement_checkout_id",
  value: string,
): Promise<{ ok: true; sub: SubRow | null } | { ok: false }> {
  const { data, error } = await supabase.from("retail_subscriptions").select(SUB_SELECT).eq(column, value).maybeSingle();
  if (error) {
    console.error(`[programada] assinatura não consultada por ${column}:`, error.message);
    return { ok: false };
  }
  return { ok: true, sub: (data as unknown as SubRow | null) ?? null };
}

export async function subscriptionItems(supabase: SupabaseClient, subscriptionId: string): Promise<{ product_id: string; qty: number }[] | null> {
  const { data, error } = await supabase.from("retail_subscription_items").select("product_id, qty").eq("subscription_id", subscriptionId);
  if (error) {
    console.error("[programada] itens não consultados:", error.message);
    return null;
  }
  return (data as { product_id: string; qty: number }[] | null) ?? [];
}

/** Entrega recorrente ao preço atual (5%), sem os itens indisponíveis, com o frete informado. */
export async function recurringDelivery(
  supabase: SupabaseClient,
  channel: string,
  cfg: ProgramadaConfig,
  subscriptionId: string,
  shipping: number,
): Promise<{ delivery: Delivery; missing: string[] } | null> {
  const items = await subscriptionItems(supabase, subscriptionId);
  if (!items) return null;
  const priced = await priceAvailable(supabase, channel, items.map((i) => ({ id: i.product_id, qty: i.qty })));
  if (!priced.ok) return null;
  return {
    delivery: buildDelivery(priced.lines.map((l) => ({ ...l, programada: true })), cfg, false, shipping),
    missing: priced.missing,
  };
}
