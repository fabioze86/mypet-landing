import { timingSafeEqual } from "node:crypto";

export type AsaasConfig = { baseUrl: string; apiKey: string; webhookToken: string };
export type CreateCheckoutInput = {
  orderNumber: number;
  total: number;
  maxInstallments: number;
  customer: { nome: string; cpf: string; email: string; whatsapp: string };
  successUrl: string;
  cancelUrl: string;
  expiredUrl: string;
  minutesToExpire: number;
};
export type AsaasCheckoutEvent = { id: string; event: string; checkoutId: string };

// PNG 1x1 transparente: o schema do Asaas exige imageBase64 em cada item.
const ITEM_IMAGE =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
const ERRO_PAGAMENTO = "Não foi possível iniciar o pagamento. Tente novamente.";

async function postCheckout(
  cfg: AsaasConfig,
  body: unknown,
  fetchFn: typeof fetch,
): Promise<{ ok: true; checkoutId: string; link: string } | { ok: false; error: string }> {
  try {
    const res = await fetchFn(`${cfg.baseUrl}/v3/checkouts`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", access_token: cfg.apiKey },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; link?: string };
    if (!res.ok || !data.id || !data.link) {
      console.error("[asaas] checkout não criado:", res.status, JSON.stringify(data).slice(0, 500));
      return { ok: false, error: ERRO_PAGAMENTO };
    }
    return { ok: true, checkoutId: data.id, link: data.link };
  } catch (err) {
    console.error("[asaas] falha:", (err as Error).message);
    return { ok: false, error: ERRO_PAGAMENTO };
  }
}

export async function createAsaasCheckout(
  cfg: AsaasConfig,
  input: CreateCheckoutInput,
  fetchFn: typeof fetch = fetch,
): Promise<{ ok: true; checkoutId: string; link: string } | { ok: false; error: string }> {
  const parcelado = input.maxInstallments >= 2;
  const body = {
    billingTypes: ["PIX", "CREDIT_CARD"],
    chargeTypes: parcelado ? ["DETACHED", "INSTALLMENT"] : ["DETACHED"],
    ...(parcelado ? { installment: { maxInstallmentCount: Math.min(21, input.maxInstallments) } } : {}),
    minutesToExpire: input.minutesToExpire,
    externalReference: String(input.orderNumber),
    callback: { successUrl: input.successUrl, cancelUrl: input.cancelUrl, expiredUrl: input.expiredUrl },
    items: [{ name: `Pedido ${input.orderNumber}`, quantity: 1, value: input.total, imageBase64: ITEM_IMAGE }],
    customerData: {
      name: input.customer.nome,
      cpfCnpj: input.customer.cpf,
      email: input.customer.email,
      phone: input.customer.whatsapp.replace(/^55/, ""),
    },
  };

  return postCheckout(cfg, body, fetchFn);
}

export function isValidWebhookToken(cfg: AsaasConfig, header: string | null): boolean {
  if (!cfg.webhookToken || !header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(cfg.webhookToken);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function parseAsaasCheckoutEvent(body: unknown): AsaasCheckoutEvent | null {
  if (!body || typeof body !== "object") return null;
  const b = body as { id?: unknown; event?: unknown; checkout?: { id?: unknown } };
  if (typeof b.id !== "string" || typeof b.event !== "string" || typeof b.checkout?.id !== "string") return null;
  return { id: b.id, event: b.event, checkoutId: b.checkout.id };
}

export type CreateRecurringCheckoutInput = {
  reference: string;
  firstValue: number;
  cycle: "MONTHLY" | "BIWEEKLY" | "BIMONTHLY";
  nextDueDate: string;
  customer: { nome: string; cpf: string; email: string; whatsapp: string };
  successUrl: string;
  cancelUrl: string;
  expiredUrl: string;
  minutesToExpire: number;
};

/** Checkout hospedado que cria uma assinatura no cartão: cobra `firstValue` agora e passa a cobrar no ciclo. */
export async function createAsaasRecurringCheckout(
  cfg: AsaasConfig,
  input: CreateRecurringCheckoutInput,
  fetchFn: typeof fetch = fetch,
): Promise<{ ok: true; checkoutId: string; link: string } | { ok: false; error: string }> {
  return postCheckout(
    cfg,
    {
      billingTypes: ["CREDIT_CARD"],
      chargeTypes: ["RECURRENT"],
      subscription: { cycle: input.cycle, nextDueDate: input.nextDueDate },
      minutesToExpire: input.minutesToExpire,
      externalReference: input.reference,
      callback: { successUrl: input.successUrl, cancelUrl: input.cancelUrl, expiredUrl: input.expiredUrl },
      items: [{ name: "Compra programada", quantity: 1, value: input.firstValue, imageBase64: ITEM_IMAGE }],
      customerData: {
        name: input.customer.nome,
        cpfCnpj: input.customer.cpf,
        email: input.customer.email,
        phone: input.customer.whatsapp.replace(/^55/, ""),
      },
    },
    fetchFn,
  );
}

export type SubscriptionPatch = {
  value?: number;
  nextDueDate?: string;
  status?: "ACTIVE" | "INACTIVE";
  updatePendingPayments?: boolean;
};

async function subscriptionRequest(
  cfg: AsaasConfig,
  method: "PUT" | "DELETE",
  id: string,
  body: unknown,
  fetchFn: typeof fetch,
  okOn404 = false,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetchFn(`${cfg.baseUrl}/v3/subscriptions/${encodeURIComponent(id)}`, {
      method,
      headers: { "Content-Type": "application/json", Accept: "application/json", access_token: cfg.apiKey },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (okOn404 && res.status === 404) return { ok: true };
    if (!res.ok) {
      const data = await res.text().catch(() => "");
      console.error(`[asaas] ${method} assinatura ${id} falhou:`, res.status, data.slice(0, 500));
      return { ok: false, error: "Não foi possível atualizar a assinatura no Asaas." };
    }
    return { ok: true };
  } catch (err) {
    console.error(`[asaas] ${method} assinatura ${id} falhou:`, (err as Error).message);
    return { ok: false, error: "Não foi possível atualizar a assinatura no Asaas." };
  }
}

export function updateAsaasSubscription(
  cfg: AsaasConfig,
  id: string,
  patch: SubscriptionPatch,
  fetchFn: typeof fetch = fetch,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const body = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
  return subscriptionRequest(cfg, "PUT", id, body, fetchFn);
}

/** externalReference de uma assinatura no Asaas. 404 = não existe (ok, sem referência); outro erro = ok:false. */
export async function getAsaasSubscriptionReference(
  cfg: AsaasConfig,
  id: string,
  fetchFn: typeof fetch = fetch,
): Promise<{ ok: true; externalReference: string | null } | { ok: false }> {
  try {
    const res = await fetchFn(`${cfg.baseUrl}/v3/subscriptions/${encodeURIComponent(id)}`, {
      method: "GET",
      headers: { Accept: "application/json", access_token: cfg.apiKey },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 404) return { ok: true, externalReference: null };
    if (!res.ok) {
      console.error(`[asaas] GET assinatura ${id} falhou:`, res.status);
      return { ok: false };
    }
    const data = (await res.json().catch(() => ({}))) as { externalReference?: unknown };
    return { ok: true, externalReference: str(data.externalReference) };
  } catch (err) {
    console.error(`[asaas] GET assinatura ${id} falhou:`, (err as Error).message);
    return { ok: false };
  }
}

export function cancelAsaasSubscription(
  cfg: AsaasConfig,
  id: string,
  fetchFn: typeof fetch = fetch,
): Promise<{ ok: true } | { ok: false; error: string }> {
  // 404 = já removida no Asaas: o objetivo está cumprido, então um reenvio do webhook não trava.
  return subscriptionRequest(cfg, "DELETE", id, undefined, fetchFn, true);
}

export type AsaasEvent =
  | { kind: "checkout"; id: string; event: string; checkoutId: string }
  | { kind: "subscription"; id: string; event: string; subscriptionId: string; checkoutSession: string | null; externalReference: string | null }
  | {
      kind: "payment"; id: string; event: string; paymentId: string; subscriptionId: string | null; checkoutSession: string | null;
      externalReference: string | null; value: number;
    };

const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

export function parseAsaasEvent(body: unknown): AsaasEvent | null {
  if (!body || typeof body !== "object") return null;
  const b = body as { id?: unknown; event?: unknown; checkout?: { id?: unknown }; subscription?: Record<string, unknown>; payment?: Record<string, unknown> };
  const id = str(b.id);
  const event = str(b.event);
  if (!id || !event) return null;
  const checkoutId = str(b.checkout?.id);
  if (checkoutId) return { kind: "checkout", id, event, checkoutId };
  const subscriptionId = str(b.subscription?.id);
  if (subscriptionId) {
    return {
      kind: "subscription", id, event, subscriptionId,
      checkoutSession: str(b.subscription?.checkoutSession), externalReference: str(b.subscription?.externalReference),
    };
  }
  const paymentId = str(b.payment?.id);
  if (paymentId) {
    const value = Number(b.payment?.value);
    return {
      kind: "payment",
      id,
      event,
      paymentId,
      subscriptionId: str(b.payment?.subscription),
      checkoutSession: str(b.payment?.checkoutSession),
      externalReference: str(b.payment?.externalReference),
      value: Number.isFinite(value) ? value : 0,
    };
  }
  return null;
}
