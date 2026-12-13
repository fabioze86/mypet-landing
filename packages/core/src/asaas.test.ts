import { describe, expect, it, vi } from "vitest";
import {
  cancelAsaasSubscription,
  createAsaasCheckout,
  createAsaasRecurringCheckout,
  isValidWebhookToken,
  parseAsaasCheckoutEvent,
  getAsaasSubscriptionReference,
  parseAsaasEvent,
  updateAsaasSubscription,
} from "./asaas";

const cfg = { baseUrl: "https://api-sandbox.asaas.com", apiKey: "key", webhookToken: "segredo-do-webhook" };
const input = {
  orderNumber: 1042,
  total: 129.9,
  maxInstallments: 4,
  customer: { nome: "Maria Souza", cpf: "52998224725", email: "maria@exemplo.com", whatsapp: "5511988887777" },
  successUrl: "https://www.azpetshop.com.br/pedido/o1?t=tok",
  cancelUrl: "https://www.azpetshop.com.br/checkout",
  expiredUrl: "https://www.azpetshop.com.br/pedido/o1?t=tok",
  minutesToExpire: 60,
};

describe("createAsaasCheckout", () => {
  it("envia Pix e cartão, item único com o total, parcelamento e dados do cliente", async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ id: "chk_1", link: "https://asaas.com/c/chk_1", status: "ACTIVE" }), { status: 200 })) as unknown as typeof fetch;
    const r = await createAsaasCheckout(cfg, input, fetchFn);
    expect(r).toEqual({ ok: true, checkoutId: "chk_1", link: "https://asaas.com/c/chk_1" });

    const [url, init] = (fetchFn as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0];
    expect(url).toBe("https://api-sandbox.asaas.com/v3/checkouts");
    expect((init.headers as Record<string, string>).access_token).toBe("key");
    const body = JSON.parse(init.body as string);
    expect(body.billingTypes).toEqual(["PIX", "CREDIT_CARD"]);
    expect(body.chargeTypes).toEqual(["DETACHED", "INSTALLMENT"]);
    expect(body.installment).toEqual({ maxInstallmentCount: 4 });
    expect(body.minutesToExpire).toBe(60);
    expect(body.externalReference).toBe("1042");
    expect(body.callback).toEqual({ successUrl: input.successUrl, cancelUrl: input.cancelUrl, expiredUrl: input.expiredUrl });
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({ name: "Pedido 1042", quantity: 1, value: 129.9 });
    expect(body.items[0].name.length).toBeLessThanOrEqual(30);
    expect(typeof body.items[0].imageBase64).toBe("string");
    expect(body.customerData).toEqual({ name: "Maria Souza", cpfCnpj: "52998224725", email: "maria@exemplo.com", phone: "11988887777" });
  });

  it("passa um sinal de timeout ao fetch", async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ id: "c", link: "l" }), { status: 200 })) as unknown as typeof fetch;
    await createAsaasCheckout(cfg, input, fetchFn);
    const init = (fetchFn as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0][1];
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("sem parcelamento (1x) manda só DETACHED", async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ id: "c", link: "l" }), { status: 200 })) as unknown as typeof fetch;
    await createAsaasCheckout(cfg, { ...input, maxInstallments: 1 }, fetchFn);
    const body = JSON.parse((fetchFn as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0][1].body as string);
    expect(body.chargeTypes).toEqual(["DETACHED"]);
    expect(body.installment).toBeUndefined();
  });

  it("erro HTTP ou resposta sem link vira erro amigável", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const bad = vi.fn(async () => new Response("{}", { status: 400 })) as unknown as typeof fetch;
    expect(await createAsaasCheckout(cfg, input, bad)).toEqual({ ok: false, error: "Não foi possível iniciar o pagamento. Tente novamente." });
    const noLink = vi.fn(async () => new Response(JSON.stringify({ id: "c" }), { status: 200 })) as unknown as typeof fetch;
    expect((await createAsaasCheckout(cfg, input, noLink)).ok).toBe(false);
    vi.restoreAllMocks();
  });
});

describe("isValidWebhookToken", () => {
  it("aceita só o token configurado", () => {
    expect(isValidWebhookToken(cfg, "segredo-do-webhook")).toBe(true);
    expect(isValidWebhookToken(cfg, "outro")).toBe(false);
    expect(isValidWebhookToken(cfg, null)).toBe(false);
    expect(isValidWebhookToken({ ...cfg, webhookToken: "" }, "")).toBe(false);
  });
});

describe("parseAsaasCheckoutEvent", () => {
  it("extrai id, evento e checkout", () => {
    expect(parseAsaasCheckoutEvent({ id: "evt_1", event: "CHECKOUT_PAID", checkout: { id: "chk_1" } })).toEqual({
      id: "evt_1",
      event: "CHECKOUT_PAID",
      checkoutId: "chk_1",
    });
  });
  it("devolve null para payload sem checkout", () => {
    expect(parseAsaasCheckoutEvent({ id: "evt_1", event: "PAYMENT_RECEIVED", payment: {} })).toBeNull();
    expect(parseAsaasCheckoutEvent(null)).toBeNull();
  });
});

type FetchMock = { mock: { calls: [string, RequestInit][] } };
const ok = (body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })) as unknown as typeof fetch;

describe("createAsaasRecurringCheckout", () => {
  const rec = {
    reference: "prog:abc",
    firstValue: 125,
    cycle: "MONTHLY" as const,
    nextDueDate: "2027-01-09",
    customer: { nome: "Maria Souza", cpf: "52998224725", email: "maria@exemplo.com", whatsapp: "5511988887777" },
    successUrl: "https://www.azpetshop.com.br/programada/tok",
    cancelUrl: "https://www.azpetshop.com.br/checkout",
    expiredUrl: "https://www.azpetshop.com.br/checkout",
    minutesToExpire: 60,
  };

  it("só cartão, RECURRENT, com assinatura e sem parcelamento", async () => {
    const fetchFn = ok({ id: "chk_9", link: "https://asaas.com/c/chk_9" });
    const r = await createAsaasRecurringCheckout(cfg, rec, fetchFn);
    expect(r).toEqual({ ok: true, checkoutId: "chk_9", link: "https://asaas.com/c/chk_9" });
    const body = JSON.parse((fetchFn as unknown as FetchMock).mock.calls[0][1].body as string);
    expect(body.billingTypes).toEqual(["CREDIT_CARD"]);
    expect(body.chargeTypes).toEqual(["RECURRENT"]);
    expect(body.subscription).toEqual({ cycle: "MONTHLY", nextDueDate: "2027-01-09" });
    expect(body.installment).toBeUndefined();
    expect(body.externalReference).toBe("prog:abc");
    expect(body.items[0]).toMatchObject({ name: "Compra programada", quantity: 1, value: 125 });
  });

  it("devolve erro amigável quando o Asaas recusa", async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ errors: [{ code: "x" }] }), { status: 400 })) as unknown as typeof fetch;
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await createAsaasRecurringCheckout(cfg, rec, fetchFn)).toEqual({ ok: false, error: "Não foi possível iniciar o pagamento. Tente novamente." });
  });
});

describe("updateAsaasSubscription / cancelAsaasSubscription", () => {
  it("PUT com só os campos informados", async () => {
    const fetchFn = ok({ id: "sub_1" });
    expect(await updateAsaasSubscription(cfg, "sub_1", { value: 61.75, updatePendingPayments: true }, fetchFn)).toEqual({ ok: true });
    const [url, init] = (fetchFn as unknown as FetchMock).mock.calls[0];
    expect(url).toBe("https://api-sandbox.asaas.com/v3/subscriptions/sub_1");
    expect(init.method).toBe("PUT");
    expect(JSON.parse(init.body as string)).toEqual({ value: 61.75, updatePendingPayments: true });
  });

  it("DELETE para cancelar", async () => {
    const fetchFn = ok({ deleted: true, id: "sub_1" });
    expect(await cancelAsaasSubscription(cfg, "sub_1", fetchFn)).toEqual({ ok: true });
    const [url, init] = (fetchFn as unknown as FetchMock).mock.calls[0];
    expect(url).toBe("https://api-sandbox.asaas.com/v3/subscriptions/sub_1");
    expect(init.method).toBe("DELETE");
  });

  it("cancelar assinatura já removida (404) conta como ok", async () => {
    const fetchFn = vi.fn(async () => new Response("{}", { status: 404 })) as unknown as typeof fetch;
    expect(await cancelAsaasSubscription(cfg, "sub_x", fetchFn)).toEqual({ ok: true });
  });

  it("cancelar com erro 500 vira ok:false", async () => {
    const fetchFn = vi.fn(async () => new Response("{}", { status: 500 })) as unknown as typeof fetch;
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await cancelAsaasSubscription(cfg, "sub_x", fetchFn)).ok).toBe(false);
  });

  it("erro HTTP vira ok:false", async () => {
    const fetchFn = vi.fn(async () => new Response("{}", { status: 404 })) as unknown as typeof fetch;
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await updateAsaasSubscription(cfg, "sub_x", { nextDueDate: "2027-01-01" }, fetchFn)).ok).toBe(false);
  });
});

describe("parseAsaasEvent", () => {
  it("checkout", () => {
    expect(parseAsaasEvent({ id: "evt_1", event: "CHECKOUT_PAID", checkout: { id: "chk_1" } })).toEqual({
      kind: "checkout", id: "evt_1", event: "CHECKOUT_PAID", checkoutId: "chk_1",
    });
  });
  it("assinatura", () => {
    expect(parseAsaasEvent({ id: "evt_2", event: "SUBSCRIPTION_CREATED", subscription: { id: "sub_1", checkoutSession: "chk_1" } })).toEqual({
      kind: "subscription", id: "evt_2", event: "SUBSCRIPTION_CREATED", subscriptionId: "sub_1", checkoutSession: "chk_1", externalReference: null,
    });
  });
  it("pagamento de assinatura", () => {
    expect(
      parseAsaasEvent({ id: "evt_3", event: "PAYMENT_CONFIRMED", payment: { id: "pay_1", subscription: "sub_1", checkoutSession: "chk_1", value: 125 } }),
    ).toEqual({ kind: "payment", id: "evt_3", event: "PAYMENT_CONFIRMED", paymentId: "pay_1", subscriptionId: "sub_1", checkoutSession: "chk_1", externalReference: null, value: 125 });
  });
  it("pagamento sem assinatura e sem checkout", () => {
    expect(parseAsaasEvent({ id: "evt_4", event: "PAYMENT_CONFIRMED", payment: { id: "pay_2", value: "10.5" } })).toEqual({
      kind: "payment", id: "evt_4", event: "PAYMENT_CONFIRMED", paymentId: "pay_2", subscriptionId: null, checkoutSession: null, externalReference: null, value: 10.5,
    });
  });
  it("lê o externalReference da assinatura e do pagamento", () => {
    expect(parseAsaasEvent({ id: "e", event: "SUBSCRIPTION_CREATED", subscription: { id: "sub_1", externalReference: "prog:abc:troca" } })).toMatchObject({ externalReference: "prog:abc:troca" });
    expect(parseAsaasEvent({ id: "e", event: "PAYMENT_CONFIRMED", payment: { id: "pay_1", subscription: "sub_1", externalReference: "prog:abc" } })).toMatchObject({ externalReference: "prog:abc" });
  });
  it("lixo devolve null", () => {
    expect(parseAsaasEvent(null)).toBeNull();
    expect(parseAsaasEvent({ id: "x" })).toBeNull();
    expect(parseAsaasEvent({ id: "x", event: "PAYMENT_CONFIRMED", payment: {} })).toBeNull();
  });
});

describe("getAsaasSubscriptionReference", () => {
  const cfg = { baseUrl: "https://asaas.test", apiKey: "k", webhookToken: "w" };
  it("GET devolve o externalReference; 404 conta como sem referência; 500 vira ok:false", async () => {
    const ok = vi.fn(async () => new Response(JSON.stringify({ id: "sub_1", externalReference: "prog:abc" }), { status: 200 })) as unknown as typeof fetch;
    expect(await getAsaasSubscriptionReference(cfg, "sub_1", ok)).toEqual({ ok: true, externalReference: "prog:abc" });
    const call = (ok as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0];
    expect(call[0]).toBe("https://asaas.test/v3/subscriptions/sub_1");
    expect(call[1].method).toBe("GET");
    const nf = vi.fn(async () => new Response("{}", { status: 404 })) as unknown as typeof fetch;
    expect(await getAsaasSubscriptionReference(cfg, "sub_1", nf)).toEqual({ ok: true, externalReference: null });
    const err = vi.fn(async () => new Response("{}", { status: 500 })) as unknown as typeof fetch;
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await getAsaasSubscriptionReference(cfg, "sub_1", err)).toEqual({ ok: false });
  });
});
