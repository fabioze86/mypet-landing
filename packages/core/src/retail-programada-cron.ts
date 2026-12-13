// packages/core/src/retail-programada-cron.ts
import type { SupabaseClient } from "@supabase/supabase-js";
import { updateAsaasSubscription, type AsaasConfig } from "./asaas";
import { quoteShipping, type MelhorEnvioConfig } from "./melhor-envio";
import { addDays, addWeeks, buildDelivery, todayInSaoPaulo, type Delivery, type ProgramadaConfig } from "./retail-programada";
import { recurringDelivery, SUB_SELECT, type SubRow } from "./retail-programada-db";
import { shippingPackageFor } from "./shipping-package";

export type CronNotice =
  | { kind: "aviso"; sub: SubRow; delivery: Delivery; missing: string[] }
  | { kind: "adiada"; sub: SubRow; missing: string[] };
export type CronDeps = {
  supabase: SupabaseClient;
  asaas: AsaasConfig;
  melhorEnvio: MelhorEnvioConfig;
  channel: string;
  programada: ProgramadaConfig;
  today?: string;
  fetchFn?: typeof fetch;
  onNotice: (n: CronNotice) => Promise<void>;
};

export const DIAS_DE_AVISO = 3;

export async function prepararCobrancas(deps: CronDeps): Promise<{ avisadas: number; adiadas: number; falhas: number }> {
  const today = deps.today ?? todayInSaoPaulo();
  const alvo = addDays(today, DIAS_DE_AVISO);
  // Janela de 1 dia (D-3..D-2) para a rotina tentar de novo; o cliente só altera a entrega enquanto a cobrança está além de D-1.
  const minimo = addDays(today, DIAS_DE_AVISO - 1);
  const { data, error } = await deps.supabase.from("retail_subscriptions").select(SUB_SELECT).eq("status", "ativa").gte("next_charge_date", minimo).lte("next_charge_date", alvo).is("pending_delivery", null);
  if (error) {
    console.error("[programada-cron] assinaturas não consultadas:", error.message);
    return { avisadas: 0, adiadas: 0, falhas: 1 };
  }
  const out = { avisadas: 0, adiadas: 0, falhas: 0 };
  for (const sub of (data as unknown as SubRow[] | null) ?? []) {
    try {
      const r = await prepararUma(deps, sub);
      out[r]++;
    } catch (err) {
      console.error(`[programada-cron] assinatura ${sub.id} falhou:`, (err as Error).message);
      out.falhas++;
    }
  }
  return out;
}

async function prepararUma(deps: CronDeps, sub: SubRow): Promise<"avisadas" | "adiadas" | "falhas"> {
  if (!sub.asaas_subscription_id) {
    console.error(`[programada-cron] assinatura ${sub.id} sem vínculo com o Asaas`);
    return "falhas";
  }
  const now = new Date().toISOString();
  const semFrete = await recurringDelivery(deps.supabase, deps.channel, deps.programada, sub.id, 0);
  if (!semFrete) return "falhas";

  if (semFrete.delivery.lines.length === 0) {
    const novaData = addWeeks(sub.next_charge_date, sub.interval_weeks);
    const asaas = await updateAsaasSubscription(deps.asaas, sub.asaas_subscription_id, { nextDueDate: novaData, updatePendingPayments: true }, deps.fetchFn);
    if (!asaas.ok) return "falhas";
    const { error } = await deps.supabase.from("retail_subscriptions").update({ next_charge_date: novaData, pending_delivery: null, updated_at: now }).eq("id", sub.id);
    if (error) {
      console.error(`[programada-cron] adiamento não gravado: assinatura ${sub.id}, nova data ${novaData} já no Asaas:`, error.message);
      return "falhas";
    }
    try {
      await deps.onNotice({ kind: "adiada", sub: { ...sub, next_charge_date: novaData }, missing: semFrete.missing });
    } catch {
      console.error(`[programada-cron] aviso de adiamento não enviado: assinatura ${sub.id}`);
      return "falhas";
    }
    return "adiadas";
  }

  const quote = await quoteShipping(
    deps.melhorEnvio,
    { toCep: sub.cep, pkg: shippingPackageFor(semFrete.delivery.lines), insuranceValue: semFrete.delivery.subtotal },
    deps.fetchFn,
  );
  if (!quote.ok || quote.options.length === 0) {
    console.error(`[programada-cron] frete não cotado para ${sub.id}`);
    return "falhas";
  }
  // O mesmo serviço escolhido no checkout; se sumiu, o mais barato.
  const igual = quote.options.find((o) => o.serviceId === sub.service_id);
  const frete = igual ?? [...quote.options].sort((a, b) => a.price - b.price)[0];
  const delivery = buildDelivery(semFrete.delivery.lines, deps.programada, false, frete.price);

  const asaas = await updateAsaasSubscription(
    deps.asaas,
    sub.asaas_subscription_id,
    { value: delivery.total, nextDueDate: sub.next_charge_date, updatePendingPayments: true },
    deps.fetchFn,
  );
  if (!asaas.ok) return "falhas";
  const { error } = await deps.supabase.from("retail_subscriptions").update({ pending_delivery: delivery, ...(igual ? {} : { service_id: frete.serviceId, service_name: `${frete.company} ${frete.name}`.trim() }), updated_at: now }).eq("id", sub.id);
  if (error) {
    console.error("[programada-cron] entrega não gravada:", error.message);
    return "falhas";
  }
  try {
    await deps.onNotice({ kind: "aviso", sub, delivery, missing: semFrete.missing });
  } catch {
    // Sem o aviso a entrega não pode ficar gravada: libera a assinatura para a próxima rotina (dentro da janela).
    console.error(`[programada-cron] aviso não enviado: assinatura ${sub.id}`);
    const { error: undoError } = await deps.supabase.from("retail_subscriptions").update({ pending_delivery: null, updated_at: now }).eq("id", sub.id);
    if (undoError) console.error(`[programada-cron] entrega não liberada: assinatura ${sub.id}:`, undoError.message);
    return "falhas";
  }
  return "avisadas";
}
