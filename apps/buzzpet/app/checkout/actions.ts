"use server";

import { checkoutOptions } from "@mypet/core/features";
import { getHubServiceClient } from "@mypet/core/supabase";
import { parseCep, parseCheckoutInput, parseCheckoutLines } from "@mypet/core/retail-checkout";
import { quoteCheckout, startCheckout, type CheckoutDeps } from "@mypet/core/retail-checkout-server";
import { parseProgramadaInput, quoteProgramada, startProgramadaCheckout, type ProgramadaDeps } from "@mypet/core/retail-programada-server";
import { isValidCpf, onlyDigits } from "@mypet/core/br-validation";
import type { ShippingOption } from "@mypet/core/melhor-envio";
import { clientConfig } from "@/client.config";
import { checkoutEnv } from "@/lib/checkout-env";
import { RETAIL } from "@/lib/empresa";
import { idsProgramaveis } from "@/lib/programada";

const INDISPONIVEL = "Pagamento indisponível no momento. Tente novamente mais tarde.";

function deps(): CheckoutDeps | null {
  let env: ReturnType<typeof checkoutEnv>;
  try {
    env = checkoutEnv();
  } catch (e) {
    console.error("[checkout] configuração ausente:", e instanceof Error ? e.message : e);
    return null;
  }
  return {
    supabase: getHubServiceClient(),
    channel: clientConfig.catalogChannel,
    melhorEnvio: env.melhorEnvio,
    asaas: env.asaas,
    installments: RETAIL.installments,
    siteUrl: env.siteUrl,
  };
}

export async function cotarFrete(input: {
  items: unknown;
  cep: unknown;
}): Promise<{ ok: true; subtotal: number; options: ShippingOption[] } | { ok: false; error: string }> {
  if (!checkoutOptions(clientConfig.features).online) return { ok: false, error: INDISPONIVEL };
  const items = parseCheckoutLines(input.items);
  if (!items.ok) return items;
  const cep = parseCep(input.cep);
  if (!cep.ok) return cep;
  const d = deps();
  if (!d) return { ok: false, error: INDISPONIVEL };
  return quoteCheckout(d, { items: items.value, cep: cep.value });
}

export async function iniciarPagamento(input: unknown): Promise<{ ok: true; paymentUrl: string } | { ok: false; error: string }> {
  if (!checkoutOptions(clientConfig.features).online) return { ok: false, error: INDISPONIVEL };
  const parsed = parseCheckoutInput(input);
  if (!parsed.ok) return parsed;
  const d = deps();
  if (!d) return { ok: false, error: INDISPONIVEL };
  const result = await startCheckout(d, parsed.value);
  return result.ok ? { ok: true, paymentUrl: result.paymentUrl } : result;
}

function programadaDeps(): ProgramadaDeps | null {
  const d = deps();
  if (!d || !RETAIL.programada) return null;
  return { ...d, programada: RETAIL.programada, isProgramavel: (ids) => idsProgramaveis(d.supabase, ids) };
}

export async function cotarProgramada(input: {
  items: unknown;
  cep: unknown;
  programadaIds: unknown;
  cpf?: unknown;
}): Promise<{ ok: true; subtotal: number; discount: number; firstOrder: boolean; options: ShippingOption[] } | { ok: false; error: string }> {
  if (!checkoutOptions(clientConfig.features).online) return { ok: false, error: INDISPONIVEL };
  const items = parseCheckoutLines(input.items);
  if (!items.ok) return items;
  const cep = parseCep(input.cep);
  if (!cep.ok) return cep;
  const ids = Array.isArray(input.programadaIds) ? input.programadaIds.filter((x): x is string => typeof x === "string") : [];
  if (ids.length === 0) return { ok: false, error: "Nenhum item programado." };
  const cpf = typeof input.cpf === "string" ? onlyDigits(input.cpf) : "";
  const d = programadaDeps();
  if (!d) return { ok: false, error: INDISPONIVEL };
  return quoteProgramada(d, { items: items.value, cep: cep.value, programadaIds: ids, cpf: isValidCpf(cpf) ? cpf : undefined });
}

export async function iniciarProgramada(input: unknown): Promise<{ ok: true; paymentUrl: string } | { ok: false; error: string }> {
  if (!checkoutOptions(clientConfig.features).online || !RETAIL.programada) return { ok: false, error: INDISPONIVEL };
  const parsed = parseProgramadaInput(input, RETAIL.programada);
  if (!parsed.ok) return parsed;
  const d = programadaDeps();
  if (!d) return { ok: false, error: INDISPONIVEL };
  const r = await startProgramadaCheckout(d, parsed.value);
  return r.ok ? { ok: true, paymentUrl: r.paymentUrl } : r;
}
