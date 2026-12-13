// packages/core/src/retail-programada-webhook.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase } from "./test-utils/fake-supabase";
import { handleProgramadaWebhook, type ProgramadaWebhookDeps } from "./retail-programada-webhook";

const ID_A = "11111111-1111-4111-8111-111111111111";
const cfg = { firstOrderPct: 0.35, firstOrderCap: 50, recurringPct: 0.05, intervalsWeeks: [2, 4, 6, 8], defaultWeeks: 4 };
const delivery = { lines: [{ id: ID_A, name: "Areia", qty: 2, unitPrice: 50, programada: true }], subtotal: 100, discount: 35, shipping: 20, total: 85 };
const sub = (over: Record<string, unknown> = {}) => ({
  id: "sub-1", status: "ativa", access_token: "tok", customer_name: "Maria", customer_cpf: "52998224725", customer_email: "m@x.com",
  customer_whatsapp: "5511988887777", cep: "20040002", logradouro: "Rua A", numero: "10", complemento: null, bairro: "Centro",
  cidade: "Rio", uf: "RJ", service_id: 1, service_name: "Correios PAC", interval_weeks: 4, next_charge_date: "2026-12-12",
  entregas: 0, falhas_seguidas: 0, pending_delivery: delivery, asaas_checkout_id: "chk_1", asaas_subscription_id: null,
  replacement_checkout_id: null, ...over,
});
const row = (id: string, name: string, price: number) => ({ id, name, stock_qty: 10, product_channel_prices: [{ channel: "azpetshop", sale_price: price, sale_updated_at: "2026-12-01" }] });

function deps(supabase: ProgramadaWebhookDeps["supabase"], fetchFn: typeof fetch) {
  const onDeliveryPaid = vi.fn(async () => {});
  const onPaymentFailed = vi.fn(async () => {});
  const d: ProgramadaWebhookDeps = {
    supabase, asaas: { baseUrl: "https://asaas.test", apiKey: "k", webhookToken: "w" }, channel: "azpetshop", programada: cfg,
    today: "2026-12-12", fetchFn, newToken: () => "otok", onDeliveryPaid, onPaymentFailed,
  };
  return { d, onDeliveryPaid, onPaymentFailed };
}
const okFetch = () => vi.fn(async () => new Response("{}", { status: 200 })) as unknown as typeof fetch;
const paid = (over: Record<string, unknown> = {}) => ({ id: "evt_1", event: "PAYMENT_CONFIRMED", payment: { id: "pay_1", subscription: "sub_as_1", checkoutSession: "chk_1", value: 85, ...over } });

beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => vi.restoreAllMocks());

describe("handleProgramadaWebhook", () => {
  it("devolve null para evento que não é da compra programada", async () => {
    const { client } = fakeSupabase({ retail_subscriptions: [{ data: null }, { data: null }] });
    const { d } = deps(client, okFetch());
    expect(await handleProgramadaWebhook(d, { token: "w", body: { id: "e", event: "CHECKOUT_PAID", checkout: { id: "chk_avulso" } } })).toBeNull();
  });

  it("token inválido devolve null (o handler avulso responde 401)", async () => {
    const { client } = fakeSupabase({});
    const { d } = deps(client, okFetch());
    expect(await handleProgramadaWebhook(d, { token: "errado", body: paid() })).toBeNull();
  });

  it("CHECKOUT_PAID ativa a assinatura que aguardava pagamento", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ status: "aguardando_pagamento" }) }, { data: null }],
      payment_webhook_events: [{ data: null }],
    });
    const { d } = deps(client, okFetch());
    const r = await handleProgramadaWebhook(d, { token: "w", body: { id: "e1", event: "CHECKOUT_PAID", checkout: { id: "chk_1" } } });
    expect(r).toEqual({ status: 200, body: "ok" });
    const upd = calls.find((c) => c.table === "retail_subscriptions" && c.method === "update")!.args[0];
    expect(upd).toMatchObject({ status: "ativa" });
  });

  it("1ª cobrança paga: vincula a assinatura, cria o pedido, trava o CPF, move a data e avisa", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: null }, { data: sub() }, { data: null }, { data: null }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-1", number: 77 } }],
      order_items: [{ data: null }],
      order_shipping: [{ data: null }],
      "rpc:mark_order_paid": [{ data: true }],
      retail_first_order_discounts: [{ data: null }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [row(ID_A, "Areia", 50)] }],
    });
    const fetchFn = okFetch();
    const { d, onDeliveryPaid } = deps(client, fetchFn);
    const r = await handleProgramadaWebhook(d, { token: "w", body: paid() });
    expect(r).toEqual({ status: 200, body: "ok" });

    const order = calls.find((c) => c.table === "orders" && c.method === "insert")!.args[0];
    expect(order).toMatchObject({ subscription_id: "sub-1", subscription_cycle: 1, asaas_payment_id: "pay_1", subtotal: 100, discount: 35, shipping_price: 20, total: 85 });
    expect(calls.some((c) => c.table === "rpc:mark_order_paid")).toBe(true);
    expect(calls.find((c) => c.table === "retail_first_order_discounts" && c.method === "insert")!.args[0]).toEqual({ cpf: "52998224725", subscription_id: "sub-1" });

    const updates = calls.filter((c) => c.table === "retail_subscriptions" && c.method === "update").map((c) => c.args[0]);
    expect(updates[0]).toMatchObject({ asaas_subscription_id: "sub_as_1" });
    expect(updates[1]).toMatchObject({ entregas: 1, falhas_seguidas: 0, status: "ativa", next_charge_date: "2027-01-09", pending_delivery: null });

    const put = (fetchFn as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0];
    expect(put[0]).toBe("https://asaas.test/v3/subscriptions/sub_as_1");
    // próxima: 2 × 50 = 100, 5% = 5, frete 20 ⇒ 115
    expect(JSON.parse(put[1].body as string)).toEqual({ value: 115, nextDueDate: "2027-01-09", updatePendingPayments: true });
    expect(onDeliveryPaid).toHaveBeenCalledWith(expect.objectContaining({ orderId: "ord-1", cycle: 1 }));
  });

  it("1ª cobrança com CPF já usado: avisa o reuso do desconto sem logar dados pessoais", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { client } = fakeSupabase({
      retail_subscriptions: [{ data: null }, { data: sub() }, { data: null }, { data: null }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-1", number: 77 } }],
      order_items: [{ data: null }],
      order_shipping: [{ data: null }],
      "rpc:mark_order_paid": [{ data: true }],
      retail_first_order_discounts: [{ error: { message: "dup", code: "23505" } }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [row(ID_A, "Areia", 50)] }],
    });
    const { d, onDeliveryPaid } = deps(client, okFetch());
    const r = await handleProgramadaWebhook(d, { token: "w", body: paid() });
    expect(r).toEqual({ status: 200, body: "ok" });
    expect(warn).toHaveBeenCalledTimes(1);
    const msg = warn.mock.calls.flat().join(" ");
    expect(msg).toContain("sub-1");
    expect(msg).not.toContain("52998224725");
    expect(msg).not.toContain("m@x.com");
    expect(msg).not.toContain("Rua A");
    expect(onDeliveryPaid).toHaveBeenCalled();
  });

  it("evento repetido não cria outro pedido", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1" }) }],
      payment_webhook_events: [{ error: { message: "dup", code: "23505" } }],
    });
    const { d } = deps(client, okFetch());
    expect(await handleProgramadaWebhook(d, { token: "w", body: paid() })).toEqual({ status: 200, body: "duplicado" });
    expect(calls.some((c) => c.table === "orders")).toBe(false);
  });

  it("2ª falha seguida pausa a assinatura e inativa no Asaas", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1", falhas_seguidas: 1, entregas: 1 }) }, { data: null }],
      payment_webhook_events: [{ data: null }],
    });
    const fetchFn = okFetch();
    const { d, onPaymentFailed } = deps(client, fetchFn);
    const r = await handleProgramadaWebhook(d, { token: "w", body: { id: "e9", event: "PAYMENT_OVERDUE", payment: { id: "pay_2", subscription: "sub_as_1", value: 115 } } });
    expect(r).toEqual({ status: 200, body: "ok" });
    expect(calls.find((c) => c.table === "retail_subscriptions" && c.method === "update")!.args[0]).toMatchObject({ falhas_seguidas: 2, status: "pausada" });
    const put = (fetchFn as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0];
    expect(JSON.parse(put[1].body as string)).toEqual({ status: "INACTIVE" });
    expect(onPaymentFailed).toHaveBeenCalledWith(expect.objectContaining({ paused: true }));
  });

  it("pagamento do checkout de troca de cartão: cancela a assinatura antiga e adota a nova", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: null }, { data: null }, { data: sub({ asaas_subscription_id: "sub_velha", replacement_checkout_id: "chk_2", entregas: 3 }) }, { data: null }, { data: null }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-9", number: 90 } }],
      order_items: [{ data: null }],
      order_shipping: [{ data: null }],
      "rpc:mark_order_paid": [{ data: true }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [row(ID_A, "Areia", 50)] }],
    });
    const fetchFn = okFetch();
    const { d } = deps(client, fetchFn);
    const r = await handleProgramadaWebhook(d, { token: "w", body: paid({ id: "pay_9", subscription: "sub_nova", checkoutSession: "chk_2" }) });
    expect(r).toEqual({ status: 200, body: "ok" });
    const urls = (fetchFn as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.map(([u, i]) => `${i.method} ${u}`);
    expect(urls).toContain("DELETE https://asaas.test/v3/subscriptions/sub_velha");
    const swap = calls.filter((c) => c.table === "retail_subscriptions" && c.method === "update")[0].args[0];
    expect(swap).toMatchObject({ asaas_subscription_id: "sub_nova", asaas_checkout_id: "chk_2", replacement_checkout_id: null });
  });
});
