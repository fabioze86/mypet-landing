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
  entregas: 0, falhas_seguidas: 0, last_failed_payment_id: null, pending_delivery: delivery, asaas_checkout_id: "chk_1", asaas_subscription_id: null,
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
    expect(updates[1]).toMatchObject({ falhas_seguidas: 0, status: "ativa", next_charge_date: "2027-01-09", pending_delivery: null });
    expect(updates[2]).toMatchObject({ entregas: 1 });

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
      retail_subscriptions: [{ data: null }, { data: null }, { data: sub({ asaas_subscription_id: "sub_velha", replacement_checkout_id: "chk_2", replacement_delivery: delivery, pending_delivery: null, entregas: 3 }) }, { data: [{ id: "sub-1" }] }, { data: null }],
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
    const ups = calls.filter((c) => c.table === "retail_subscriptions" && c.method === "update").map((c) => c.args[0]);
    expect(ups[0]).toMatchObject({ asaas_subscription_id: "sub_nova", asaas_checkout_id: "chk_2", replacement_checkout_id: null });
    // I3: o pedido sai da entrega da troca e a conclusão limpa replacement_delivery
    expect(calls.find((c) => c.table === "orders" && c.method === "insert")!.args[0]).toMatchObject({ subtotal: 100, discount: 35, total: 85 });
    expect(ups[1]).toMatchObject({ status: "ativa", pending_delivery: null });
    expect(ups[2]).toMatchObject({ entregas: 4, replacement_delivery: null });
    // I6: a troca não ressuscita uma assinatura cancelada no meio
    expect(calls.some((c) => c.table === "retail_subscriptions" && c.method === "neq" && c.args[0] === "status" && c.args[1] === "cancelada")).toBe(true);
  });

  // ---- Correções da revisão da Task 9 ----
  const itemsAndProducts = (n = 1) => ({
    retail_subscription_items: Array.from({ length: n }, () => ({ data: [{ product_id: ID_A, qty: 2 }] })),
    products: Array.from({ length: n }, () => ({ data: [row(ID_A, "Areia", 50)] })),
  });
  const fail500 = () => vi.fn(async () => new Response("{}", { status: 500 })) as unknown as typeof fetch;
  const subUpdates = (calls: { table: string; method: string; args: unknown[] }[]) =>
    calls.filter((c) => c.table === "retail_subscriptions" && c.method === "update").map((c) => c.args[0] as Record<string, unknown>);
  const failure = (id: string, event: string, pay = "pay_2") => ({ id, event, payment: { id: pay, subscription: "sub_as_1", value: 115 } });

  it("CHECKOUT_EXPIRED expira a assinatura que aguardava pagamento", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ status: "aguardando_pagamento" }) }, { data: null }],
      payment_webhook_events: [{ data: null }],
    });
    const { d } = deps(client, okFetch());
    const r = await handleProgramadaWebhook(d, { token: "w", body: { id: "e2", event: "CHECKOUT_EXPIRED", checkout: { id: "chk_1" } } });
    expect(r).toEqual({ status: 200, body: "ok" });
    expect(subUpdates(calls)[0]).toMatchObject({ status: "expirada" });
  });

  it.each(["CHECKOUT_EXPIRED", "CHECKOUT_CANCELED"])("%s da troca de cartão limpa replacement_checkout_id e replacement_delivery, sem tocar pending_delivery", async (event) => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: null }, { data: sub({ replacement_checkout_id: "chk_2" }) }, { data: null }],
      payment_webhook_events: [{ data: null }],
    });
    const r = await handleProgramadaWebhook(deps(client, okFetch()).d, { token: "w", body: { id: "e9", event, checkout: { id: "chk_2" } } });
    expect(r).toEqual({ status: 200, body: "ok" });
    const ups = subUpdates(calls);
    expect(ups).toHaveLength(1);
    expect(ups[0]).toMatchObject({ replacement_checkout_id: null, replacement_delivery: null });
    expect(ups[0]).not.toHaveProperty("pending_delivery");
  });

  it("SUBSCRIPTION_CREATED em assinatura já cancelada cancela a nova no Asaas e não a vincula", async () => {
    const fetchFn = okFetch();
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ status: "cancelada", asaas_subscription_id: null }) }],
      payment_webhook_events: [{ data: null }],
    });
    const r = await handleProgramadaWebhook(deps(client, fetchFn).d, { token: "w", body: { id: "e5", event: "SUBSCRIPTION_CREATED", subscription: { id: "sub_nova", checkoutSession: "chk_1" } } });
    expect(r).toEqual({ status: 200, body: "ok" });
    const urls = (fetchFn as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.map(([u, i]) => `${i.method} ${u}`);
    expect(urls).toEqual(["DELETE https://asaas.test/v3/subscriptions/sub_nova"]);
    expect(subUpdates(calls)).toHaveLength(0);
  });

  it("SUBSCRIPTION_CREATED em cancelada: se o cancelamento falha devolve 500", async () => {
    const { client } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ status: "cancelada", asaas_subscription_id: null }) }],
      payment_webhook_events: [{ data: null }, { data: null }],
    });
    const r = await handleProgramadaWebhook(deps(client, fail500()).d, { token: "w", body: { id: "e5", event: "SUBSCRIPTION_CREATED", subscription: { id: "sub_nova", checkoutSession: "chk_1" } } });
    expect(r).toEqual({ status: 500, body: "erro" });
  });

  it("CHECKOUT_PAID só ativa se a assinatura não foi cancelada no meio (guarda neq)", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ status: "aguardando_pagamento" }) }, { data: null }],
      payment_webhook_events: [{ data: null }],
    });
    await handleProgramadaWebhook(deps(client, okFetch()).d, { token: "w", body: { id: "e6", event: "CHECKOUT_PAID", checkout: { id: "chk_1" } } });
    expect(calls.some((c) => c.table === "retail_subscriptions" && c.method === "neq" && c.args[0] === "status" && c.args[1] === "cancelada")).toBe(true);
  });

  it("C1: pedido já existe sem itens (falha anterior): o reenvio completa e avança a assinatura uma vez", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1" }) }],
      payment_webhook_events: [{ data: null }],
      orders: [{ error: { message: "dup", code: "23505" } }, { data: { id: "ord-1", subscription_cycle: 1, discount: 35, shipping_price: 20 } }],
      order_items: [{ data: [] }, { data: null }],
      order_shipping: [{ data: [{ order_id: "ord-1" }] }],
      "rpc:mark_order_paid": [{ data: true }],
      ...itemsAndProducts(),
    });
    const { d, onDeliveryPaid } = deps(client, okFetch());
    const r = await handleProgramadaWebhook(d, { token: "w", body: paid() });
    expect(r).toEqual({ status: 200, body: "ok" });
    expect(calls.filter((c) => c.table === "order_items" && c.method === "insert")).toHaveLength(1);
    expect(calls.some((c) => c.table === "order_shipping" && c.method === "insert")).toBe(false);
    expect(calls.some((c) => c.table === "rpc:mark_order_paid")).toBe(true);
    const ups = subUpdates(calls);
    expect(ups).toHaveLength(2);
    expect(ups[0]).toMatchObject({ status: "ativa", pending_delivery: null });
    expect(ups[1]).toMatchObject({ entregas: 1 });
    expect(calls.some((c) => c.table === "retail_first_order_discounts" && c.method === "insert")).toBe(true);
    expect(onDeliveryPaid).toHaveBeenCalledWith(expect.objectContaining({ orderId: "ord-1", cycle: 1 }));
  });

  it("C1: frete que faltava é gravado com o preço do pedido existente", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1" }) }],
      payment_webhook_events: [{ data: null }],
      orders: [{ error: { message: "dup", code: "23505" } }, { data: { id: "ord-1", subscription_cycle: 1, discount: 35, shipping_price: 20 } }],
      order_items: [{ data: [{ order_id: "ord-1" }] }],
      order_shipping: [{ data: [] }, { data: null }],
      ...itemsAndProducts(),
    });
    const { d } = deps(client, okFetch());
    expect((await handleProgramadaWebhook(d, { token: "w", body: paid() }))?.status).toBe(200);
    expect(calls.some((c) => c.table === "order_items" && c.method === "insert")).toBe(false);
    expect(calls.find((c) => c.table === "order_shipping" && c.method === "insert")!.args[0]).toMatchObject({ order_id: "ord-1", price: 20 });
  });

  it("mesmo pagamento confirmado duas vezes (eventos diferentes): um pedido e um avanço", async () => {
    const first = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1" }) }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-1", number: 77 } }],
      ...itemsAndProducts(),
    });
    expect((await handleProgramadaWebhook(deps(first.client, okFetch()).d, { token: "w", body: paid() }))?.body).toBe("ok");
    // 2º evento (id novo): a assinatura já avançou e a entrega gravada foi consumida
    const second = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1", entregas: 1, pending_delivery: null }) }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-1", subscription_cycle: 1, discount: 35, shipping_price: 20 } }],
    });
    const r = await handleProgramadaWebhook(deps(second.client, okFetch()).d, { token: "w", body: { ...paid(), id: "evt_2" } });
    expect(r).toEqual({ status: 200, body: "duplicado" });
    expect(second.calls.some((c) => c.table === "orders" && c.method === "insert")).toBe(false);
    expect(subUpdates(second.calls)).toHaveLength(0);
    expect(subUpdates(first.calls)).toHaveLength(2);
  });

  it("mesmo pagamento em paralelo (assinatura ainda desatualizada): retoma sem duplicar e o avanço é condicional", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1" }) }],
      payment_webhook_events: [{ data: null }],
      orders: [{ error: { message: "dup", code: "23505" } }, { data: { id: "ord-1", subscription_cycle: 1, discount: 35, shipping_price: 20 } }],
      order_items: [{ data: [{ order_id: "ord-1" }] }],
      order_shipping: [{ data: [{ order_id: "ord-1" }] }],
      ...itemsAndProducts(),
    });
    await handleProgramadaWebhook(deps(client, okFetch()).d, { token: "w", body: paid() });
    expect(calls.some((c) => c.table === "retail_subscriptions" && c.method === "lt" && c.args[0] === "entregas" && c.args[1] === 1)).toBe(true);
  });

  it("I1: assinatura que não avançou devolve 500 e libera o evento para reenvio", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1" }) }, { error: { message: "boom" } }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-1", number: 77 } }],
    });
    const { d, onDeliveryPaid } = deps(client, okFetch());
    expect(await handleProgramadaWebhook(d, { token: "w", body: paid() })).toEqual({ status: 500, body: "erro" });
    expect(calls.some((c) => c.table === "payment_webhook_events" && c.method === "delete")).toBe(true);
    expect(onDeliveryPaid).not.toHaveBeenCalled();
  });

  it("I2: pausa que falha no Asaas devolve 500 e não grava a falha", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1", falhas_seguidas: 1, entregas: 1 }) }],
      payment_webhook_events: [{ data: null }],
    });
    const { d, onPaymentFailed } = deps(client, fail500());
    expect(await handleProgramadaWebhook(d, { token: "w", body: failure("e9", "PAYMENT_OVERDUE") })).toEqual({ status: 500, body: "erro" });
    expect(subUpdates(calls)).toHaveLength(0);
    expect(onPaymentFailed).not.toHaveBeenCalled();
    expect(calls.some((c) => c.table === "payment_webhook_events" && c.method === "delete")).toBe(true);
  });

  it("I2: troca de cartão cujo cancelamento da antiga falha devolve 500 antes de gravar a troca", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: null }, { data: null }, { data: sub({ asaas_subscription_id: "sub_velha", replacement_checkout_id: "chk_2", entregas: 3 }) }],
      payment_webhook_events: [{ data: null }],
    });
    const { d } = deps(client, fail500());
    const r = await handleProgramadaWebhook(d, { token: "w", body: paid({ id: "pay_9", subscription: "sub_nova", checkoutSession: "chk_2" }) });
    expect(r).toEqual({ status: 500, body: "erro" });
    expect(subUpdates(calls)).toHaveLength(0);
    expect(calls.some((c) => c.table === "orders")).toBe(false);
  });

  it("I2: troca de cartão com a antiga já inexistente (404) segue normalmente", async () => {
    const f404 = vi.fn(async () => new Response("{}", { status: 404 })) as unknown as typeof fetch;
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: null }, { data: null }, { data: sub({ asaas_subscription_id: "sub_velha", replacement_checkout_id: "chk_2", replacement_delivery: delivery, entregas: 3 }) }, { data: [{ id: "sub-1" }] }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-9", number: 90 } }],
      ...itemsAndProducts(),
    });
    const r = await handleProgramadaWebhook(deps(client, f404).d, { token: "w", body: paid({ id: "pay_9", subscription: "sub_nova", checkoutSession: "chk_2" }) });
    expect(r?.status).toBe(200);
    expect(subUpdates(calls)[0]).toMatchObject({ asaas_subscription_id: "sub_nova" });
  });

  it("I3: REFUSED e depois OVERDUE do mesmo pagamento contam uma falha só", async () => {
    const one = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1" }) }],
      payment_webhook_events: [{ data: null }],
    });
    const a = deps(one.client, okFetch());
    expect((await handleProgramadaWebhook(a.d, { token: "w", body: failure("e1", "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED") }))?.status).toBe(200);
    expect(subUpdates(one.calls)[0]).toMatchObject({ falhas_seguidas: 1, last_failed_payment_id: "pay_2" });
    expect(subUpdates(one.calls)[0]).not.toHaveProperty("status");
    expect(a.onPaymentFailed).toHaveBeenCalledWith(expect.objectContaining({ paused: false }));
    // O evento seguinte do mesmo pagamento enxerga o que o 1º gravou
    const two = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1", falhas_seguidas: 1, last_failed_payment_id: "pay_2" }) }],
      payment_webhook_events: [{ data: null }],
    });
    const b = deps(two.client, okFetch());
    expect((await handleProgramadaWebhook(b.d, { token: "w", body: failure("e2", "PAYMENT_OVERDUE") }))?.status).toBe(200);
    expect(subUpdates(two.calls)).toHaveLength(0);
    expect(b.onPaymentFailed).not.toHaveBeenCalled();
  });

  it.each(["cancelada", "expirada", "pausada"])("I3: falha em assinatura %s não faz nada", async (status) => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ status, asaas_subscription_id: "sub_as_1", falhas_seguidas: 1 }) }],
      payment_webhook_events: [{ data: null }],
    });
    const fetchFn = okFetch();
    const { d, onPaymentFailed } = deps(client, fetchFn);
    expect((await handleProgramadaWebhook(d, { token: "w", body: failure("e3", "PAYMENT_OVERDUE", "pay_7") }))?.status).toBe(200);
    expect(subUpdates(calls)).toHaveLength(0);
    expect(onPaymentFailed).not.toHaveBeenCalled();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("I4: pagamento confirmado em assinatura cancelada cria o pedido pago mas mantém cancelada", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ status: "cancelada", asaas_subscription_id: "sub_as_1" }) }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-1", number: 77 } }],
      "rpc:mark_order_paid": [{ data: true }],
    });
    const fetchFn = okFetch();
    const r = await handleProgramadaWebhook(deps(client, fetchFn).d, { token: "w", body: paid() });
    expect(r).toEqual({ status: 200, body: "ok" });
    expect(calls.some((c) => c.table === "orders" && c.method === "insert")).toBe(true);
    expect(calls.some((c) => c.table === "rpc:mark_order_paid")).toBe(true);
    const ups = subUpdates(calls);
    expect(ups).toHaveLength(1);
    expect(ups[0]).toMatchObject({ entregas: 1 });
    expect(ups[0]).not.toHaveProperty("status");
    expect(ups[0]).not.toHaveProperty("next_charge_date");
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("I4: o checkout de troca de cartão reativa uma assinatura pausada, nunca uma cancelada", async () => {
    const run = async (status: string) => {
      const { client, calls } = fakeSupabase({
        retail_subscriptions: [{ data: null }, { data: null }, { data: sub({ status, asaas_subscription_id: "sub_velha", replacement_checkout_id: "chk_2", replacement_delivery: delivery, entregas: 3 }) }, { data: [{ id: "sub-1" }] }],
        payment_webhook_events: [{ data: null }],
        orders: [{ data: { id: "ord-9", number: 90 } }],
      });
      await handleProgramadaWebhook(deps(client, okFetch()).d, { token: "w", body: paid({ id: "pay_9", subscription: "sub_nova", checkoutSession: "chk_2" }) });
      return subUpdates(calls);
    };
    const pausada = await run("pausada");
    expect(pausada[0]).toMatchObject({ status: "ativa" });
    expect(pausada[1]).toMatchObject({ status: "ativa" });
    expect(pausada[2]).toMatchObject({ entregas: 4 });
    const cancelada = await run("cancelada");
    // cancelada: a assinatura nova é cancelada no Asaas e nada é adotado; só o ciclo avança
    expect(cancelada).toHaveLength(1);
    expect(cancelada[0]).toMatchObject({ entregas: 4 });
    expect(cancelada[0]).not.toHaveProperty("status");
    expect(cancelada[0]).not.toHaveProperty("asaas_subscription_id");
  });

  it("I5: sem entrega gravada, o frete sai do valor cobrado menos os produtos", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1", entregas: 1, pending_delivery: null }) }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: null }, { data: { id: "ord-1", number: 77 } }],
      ...itemsAndProducts(2),
    });
    const r = await handleProgramadaWebhook(deps(client, okFetch()).d, { token: "w", body: paid({ value: 115 }) });
    expect(r?.status).toBe(200);
    // 2 × 50 = 100, 5% = 5 ⇒ produtos 95; cobrado 115 ⇒ frete 20
    expect(calls.find((c) => c.table === "orders" && c.method === "insert")!.args[0]).toMatchObject({ subtotal: 100, discount: 5, shipping_price: 20, total: 115 });
    expect(calls.find((c) => c.table === "order_shipping" && c.method === "insert")!.args[0]).toMatchObject({ price: 20 });
  });

  it("I5: sem entrega gravada e sem itens disponíveis, não cria pedido vazio e não reenvia", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1", entregas: 1, pending_delivery: null }) }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: null }],
      retail_subscription_items: [{ data: [] }],
    });
    const r = await handleProgramadaWebhook(deps(client, okFetch()).d, { token: "w", body: paid() });
    expect(r).toEqual({ status: 200, body: "ignorado" });
    expect(calls.some((c) => c.table === "orders" && c.method === "insert")).toBe(false);
    expect(calls.some((c) => c.table === "payment_webhook_events" && c.method === "delete")).toBe(false);
  });

  it("M2: valor cobrado diferente da entrega gera aviso só com ids", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { client } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1" }) }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-1", number: 77 } }],
      ...itemsAndProducts(),
    });
    await handleProgramadaWebhook(deps(client, okFetch()).d, { token: "w", body: paid({ value: 90 }) });
    const msg = warn.mock.calls.flat().join(" ");
    expect(msg).toContain("sub-1");
    expect(msg).toContain("pay_1");
    expect(msg).not.toContain("52998224725");
  });

  // ---- Correções da 2ª revisão ----
  it.each(["cancelada", "expirada"])("troca de cartão paga em assinatura %s: cancela a assinatura nova, não a adota e ainda cria o pedido", async (status) => {
    const fetchFn = okFetch();
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: null }, { data: null }, { data: sub({ status, asaas_subscription_id: "sub_velha", replacement_checkout_id: "chk_2", replacement_delivery: delivery, entregas: 3 }) }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-9", number: 90 } }],
    });
    const r = await handleProgramadaWebhook(deps(client, fetchFn).d, { token: "w", body: paid({ id: "pay_9", subscription: "sub_nova", checkoutSession: "chk_2" }) });
    expect(r?.status).toBe(200);
    const urls = (fetchFn as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.map(([u, i]) => `${i.method} ${u}`);
    expect(urls).toEqual(["DELETE https://asaas.test/v3/subscriptions/sub_nova"]);
    expect(calls.some((c) => c.table === "orders" && c.method === "insert")).toBe(true);
    for (const u of subUpdates(calls)) {
      expect(u).not.toHaveProperty("asaas_subscription_id");
      expect(u).not.toHaveProperty("status");
    }
  });

  it("troca de cartão paga em assinatura cancelada: se o cancelamento da nova falha, devolve 500 sem criar pedido", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: null }, { data: null }, { data: sub({ status: "cancelada", asaas_subscription_id: "sub_velha", replacement_checkout_id: "chk_2" }) }],
      payment_webhook_events: [{ data: null }],
    });
    const r = await handleProgramadaWebhook(deps(client, fail500()).d, { token: "w", body: paid({ id: "pay_9", subscription: "sub_nova", checkoutSession: "chk_2" }) });
    expect(r).toEqual({ status: 500, body: "erro" });
    expect(calls.some((c) => c.table === "orders")).toBe(false);
  });

  it("N2: assinatura já avançada mas a trava do 1º pedido faltou: o reenvio grava a trava", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1", entregas: 1, pending_delivery: null }) }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-1", subscription_cycle: 1, discount: 35, shipping_price: 20 } }],
      retail_first_order_discounts: [{ data: null }],
    });
    const r = await handleProgramadaWebhook(deps(client, okFetch()).d, { token: "w", body: { ...paid(), id: "evt_3" } });
    expect(r).toEqual({ status: 200, body: "duplicado" });
    expect(calls.find((c) => c.table === "retail_first_order_discounts" && c.method === "insert")!.args[0]).toEqual({ cpf: "52998224725", subscription_id: "sub-1" });
    expect(calls.some((c) => c.table === "orders" && c.method === "insert")).toBe(false);
  });

  it("N2: no caminho de retomada, a trava já existente (23505) não gera aviso no duplicado", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { client } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1", entregas: 1, pending_delivery: null }) }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-1", subscription_cycle: 1, discount: 35, shipping_price: 20 } }],
      retail_first_order_discounts: [{ error: { message: "dup", code: "23505" } }],
    });
    await handleProgramadaWebhook(deps(client, okFetch()).d, { token: "w", body: { ...paid(), id: "evt_4" } });
    expect(warn).not.toHaveBeenCalled();
  });

  it("sem itens disponíveis: avisa a equipe pelo gancho, só com ids", async () => {
    const { client } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1", entregas: 1, pending_delivery: null }) }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: null }],
      retail_subscription_items: [{ data: [] }],
    });
    const { d } = deps(client, okFetch());
    const onUnfulfilledCharge = vi.fn(async () => {});
    const r = await handleProgramadaWebhook({ ...d, onUnfulfilledCharge }, { token: "w", body: paid() });
    expect(r).toEqual({ status: 200, body: "ignorado" });
    expect(onUnfulfilledCharge).toHaveBeenCalledWith({ subscriptionId: "sub-1", paymentId: "pay_1" });
  });

  // ---- Correções da revisão final ----
  const UUID_SUB = "33333333-3333-4333-8333-333333333333";
  const fetchUrls = (f: typeof fetch) => (f as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.map(([u, i]) => `${i.method} ${u}`);

  it("I2: pagamento sem checkoutSession é achado pelo externalReference prog:<id>", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: null }, { data: sub({ id: UUID_SUB }) }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-1", number: 77 } }],
      ...itemsAndProducts(),
    });
    const r = await handleProgramadaWebhook(deps(client, okFetch()).d, { token: "w", body: paid({ checkoutSession: undefined, externalReference: `prog:${UUID_SUB}` }) });
    expect(r).toEqual({ status: 200, body: "ok" });
    expect(calls.some((c) => c.table === "retail_subscriptions" && c.method === "eq" && c.args[0] === "id" && c.args[1] === UUID_SUB)).toBe(true);
    expect(calls.find((c) => c.table === "orders" && c.method === "insert")!.args[0]).toMatchObject({ subscription_id: UUID_SUB, subscription_cycle: 1 });
  });

  it("I2: SUBSCRIPTION_CREATED da troca (:troca) é reconhecida como troca e não vira a assinatura principal", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: null }, { data: null }, { data: sub({ id: UUID_SUB, asaas_subscription_id: null, replacement_checkout_id: "chk_2" }) }],
      payment_webhook_events: [{ data: null }],
    });
    const fetchFn = okFetch();
    const r = await handleProgramadaWebhook(deps(client, fetchFn).d, {
      token: "w",
      body: { id: "e7", event: "SUBSCRIPTION_CREATED", subscription: { id: "sub_nova", checkoutSession: "chk_x", externalReference: `prog:${UUID_SUB}:troca` } },
    });
    expect(r).toEqual({ status: 200, body: "ok" });
    expect(subUpdates(calls)).toHaveLength(0);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("I2: SUBSCRIPTION_CREATED da troca achada pelo replacement_checkout_id também não é vinculada", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: null }, { data: sub({ asaas_subscription_id: "sub_velha", replacement_checkout_id: "chk_2" }) }],
      payment_webhook_events: [{ data: null }],
    });
    const r = await handleProgramadaWebhook(deps(client, okFetch()).d, { token: "w", body: { id: "e8", event: "SUBSCRIPTION_CREATED", subscription: { id: "sub_nova", checkoutSession: "chk_2" } } });
    expect(r).toEqual({ status: 200, body: "ok" });
    expect(subUpdates(calls)).toHaveLength(0);
  });

  it("I2: pagamento com prog: que não casa com nada devolve 500 (o Asaas reenvia) e avisa a equipe só com ids", async () => {
    const { client, calls } = fakeSupabase({ retail_subscriptions: [{ data: null }, { data: null }, { data: null }, { data: null }] });
    const { d } = deps(client, okFetch());
    const onUnfulfilledCharge = vi.fn(async () => {});
    const r = await handleProgramadaWebhook({ ...d, onUnfulfilledCharge }, { token: "w", body: paid({ externalReference: `prog:${UUID_SUB}` }) });
    expect(r).toEqual({ status: 500, body: "erro" });
    expect(onUnfulfilledCharge).toHaveBeenCalledWith({ subscriptionId: UUID_SUB, paymentId: "pay_1", motivo: "sem_assinatura" });
    expect(calls.some((c) => c.table === "payment_webhook_events")).toBe(false);
    const logs = JSON.stringify((console.error as unknown as { mock: { calls: unknown[] } }).mock.calls);
    expect(logs).not.toMatch(/m@x\.com|52998224725/);
  });

  it("I2: pagamento de assinatura desconhecida sem referência consulta o Asaas; se for prog:, acha pelo id", async () => {
    const fetchFn = vi.fn(async (url: string, init?: RequestInit) =>
      init?.method === "GET" ? new Response(JSON.stringify({ id: "sub_as_9", externalReference: `prog:${UUID_SUB}` }), { status: 200 }) : new Response("{}", { status: 200 }),
    ) as unknown as typeof fetch;
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: null }, { data: sub({ id: UUID_SUB }) }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-1", number: 77 } }],
      ...itemsAndProducts(),
    });
    const r = await handleProgramadaWebhook(deps(client, fetchFn).d, { token: "w", body: paid({ subscription: "sub_as_9", checkoutSession: undefined }) });
    expect(r).toEqual({ status: 200, body: "ok" });
    expect(fetchUrls(fetchFn)[0]).toBe("GET https://asaas.test/v3/subscriptions/sub_as_9");
    expect(calls.some((c) => c.table === "orders" && c.method === "insert")).toBe(true);
  });

  it("I2: pagamento de assinatura que não é da compra programada segue para o fluxo avulso (null), sem 500", async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ id: "sub_x", externalReference: "outra-coisa" }), { status: 200 })) as unknown as typeof fetch;
    const { client, calls } = fakeSupabase({ retail_subscriptions: [{ data: null }] });
    const { d } = deps(client, fetchFn);
    const onUnfulfilledCharge = vi.fn(async () => {});
    expect(await handleProgramadaWebhook({ ...d, onUnfulfilledCharge }, { token: "w", body: paid({ subscription: "sub_x", checkoutSession: undefined }) })).toBeNull();
    expect(onUnfulfilledCharge).not.toHaveBeenCalled();
    expect(calls.some((c) => c.table === "payment_webhook_events")).toBe(false);
  });

  it("I2: pagamento avulso (sem assinatura, sem checkoutSession, sem prog:) nem consulta o banco", async () => {
    const { client, calls } = fakeSupabase({});
    expect(await handleProgramadaWebhook(deps(client, okFetch()).d, { token: "w", body: paid({ subscription: undefined, checkoutSession: undefined, externalReference: "123" }) })).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it("I3: reenvio do pagamento da troca depois de a troca ter sido gravada usa replacement_delivery, não pending_delivery", async () => {
    const outra = { ...delivery, subtotal: 200, discount: 10, shipping: 30, total: 220 };
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_nova", replacement_checkout_id: null, replacement_delivery: delivery, pending_delivery: outra, entregas: 3 }) }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-9", number: 90 } }],
    });
    const r = await handleProgramadaWebhook(deps(client, okFetch()).d, { token: "w", body: paid({ id: "pay_9", subscription: "sub_nova", checkoutSession: "chk_2" }) });
    expect(r?.status).toBe(200);
    expect(calls.find((c) => c.table === "orders" && c.method === "insert")!.args[0]).toMatchObject({ subtotal: 100, discount: 35, subscription_cycle: 4 });
    expect(subUpdates(calls)[0]).toMatchObject({ status: "ativa", pending_delivery: null });
    expect(subUpdates(calls)[1]).toMatchObject({ entregas: 4, replacement_delivery: null });
  });

  it("I3: pagamento recorrente comum usa pending_delivery e não mexe em replacement_delivery de uma troca aberta", async () => {
    const troca = { ...delivery, total: 999 };
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1", replacement_checkout_id: "chk_2", replacement_delivery: troca, entregas: 2 }) }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-3", number: 93 } }],
    });
    await handleProgramadaWebhook(deps(client, okFetch()).d, { token: "w", body: paid({ checkoutSession: undefined }) });
    expect(calls.find((c) => c.table === "orders" && c.method === "insert")!.args[0]).toMatchObject({ subtotal: 100, discount: 35 });
    expect(subUpdates(calls)[0]).not.toHaveProperty("replacement_delivery");
  });

  it("I6: troca paga com a assinatura cancelada no meio: nada é adotado e a assinatura nova é cancelada no Asaas", async () => {
    const fetchFn = okFetch();
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: null }, { data: null }, { data: sub({ asaas_subscription_id: "sub_velha", replacement_checkout_id: "chk_2", replacement_delivery: delivery, entregas: 3 }) }, { data: [] }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-9", number: 90 } }],
    });
    const r = await handleProgramadaWebhook(deps(client, fetchFn).d, { token: "w", body: paid({ id: "pay_9", subscription: "sub_nova", checkoutSession: "chk_2" }) });
    expect(r?.status).toBe(200);
    expect(fetchUrls(fetchFn)).toEqual(["DELETE https://asaas.test/v3/subscriptions/sub_velha", "DELETE https://asaas.test/v3/subscriptions/sub_nova"]);
    const ups = subUpdates(calls);
    expect(ups[1]).toMatchObject({ entregas: 4, replacement_delivery: null });
    expect(ups[1]).not.toHaveProperty("status");
  });

  it("I6: a ativação depois do pagamento tem a guarda neq(status, cancelada)", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1" }) }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-1", number: 77 } }],
      ...itemsAndProducts(),
    });
    await handleProgramadaWebhook(deps(client, okFetch()).d, { token: "w", body: paid() });
    expect(calls.some((c) => c.table === "retail_subscriptions" && c.method === "neq" && c.args[0] === "status" && c.args[1] === "cancelada")).toBe(true);
  });

  it("I5: se o ajuste da próxima data no Asaas falha, marca asaas_sync_pending e responde 200", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1" }) }, { data: null }, { data: null }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-1", number: 77 } }],
      ...itemsAndProducts(),
    });
    const r = await handleProgramadaWebhook(deps(client, fail500()).d, { token: "w", body: paid() });
    expect(r).toEqual({ status: 200, body: "ok" });
    const ups = subUpdates(calls);
    expect(ups[ups.length - 1]).toMatchObject({ asaas_sync_pending: true });
  });

  it("I5: ajuste no Asaas que dá certo não marca asaas_sync_pending", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1" }) }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-1", number: 77 } }],
      ...itemsAndProducts(),
    });
    await handleProgramadaWebhook(deps(client, okFetch()).d, { token: "w", body: paid() });
    expect(subUpdates(calls).some((u) => "asaas_sync_pending" in u)).toBe(false);
  });

  it("aviso falso: 1º pedido com só 5% (CPF que voltou) não avisa reuso do desconto", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const cinco = { ...delivery, discount: 5, total: 115 };
    const { client } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1", pending_delivery: cinco }) }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-1", number: 77 } }],
      retail_first_order_discounts: [{ error: { message: "dup", code: "23505" } }],
      ...itemsAndProducts(),
    });
    await handleProgramadaWebhook(deps(client, okFetch()).d, { token: "w", body: paid({ value: 115 }) });
    expect(warn).not.toHaveBeenCalled();
  });

  it("índice (assinatura, ciclo): conflito sem pedido deste pagamento devolve 500 e libera o evento", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1", entregas: 1 }) }],
      payment_webhook_events: [{ data: null }],
      orders: [{ error: { message: "dup", code: "23505" } }, { data: null }],
    });
    const r = await handleProgramadaWebhook(deps(client, okFetch()).d, { token: "w", body: paid({ id: "pay_outro" }) });
    expect(r).toEqual({ status: 500, body: "erro" });
    expect(calls.some((c) => c.table === "payment_webhook_events" && c.method === "delete")).toBe(true);
    expect(subUpdates(calls)).toHaveLength(0);
  });

  it("follow-up: o avanço do ciclo não tem guarda de status; só a reativação tem neq(cancelada)", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1" }) }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-1", number: 77 } }],
      ...itemsAndProducts(),
    });
    await handleProgramadaWebhook(deps(client, okFetch()).d, { token: "w", body: paid() });
    // Sequência das chamadas encadeadas em retail_subscriptions: cada update seguido dos seus filtros
    const subCalls = calls.filter((c) => c.table === "retail_subscriptions");
    const iUpd = subCalls.map((c, i) => (c.method === "update" ? i : -1)).filter((i) => i >= 0);
    const filtros = (k: number) => subCalls.slice(iUpd[k] + 1, iUpd[k + 1] ?? subCalls.length).map((c) => `${c.method}:${String(c.args[0])}`);
    const reativa = iUpd.findIndex((i) => "status" in (subCalls[i].args[0] as object));
    const avanca = iUpd.findIndex((i) => "entregas" in (subCalls[i].args[0] as object));
    expect(filtros(reativa)).toEqual(expect.arrayContaining(["lt:entregas", "neq:status"]));
    expect(filtros(avanca)).toContain("lt:entregas");
    expect(filtros(avanca)).not.toContain("neq:status");
    expect(subCalls[iUpd[avanca]].args[0]).not.toHaveProperty("status");
  });

  it("follow-up: cobrança paga tarde em assinatura cancelada no meio ainda avança entregas (não trava o próximo ciclo)", async () => {
    // A assinatura estava ativa na leitura (activate = true) e foi cancelada antes da gravação: a reativação não
    // casa (neq), mas o avanço do ciclo é gravado mesmo assim.
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ asaas_subscription_id: "sub_as_1", entregas: 2, pending_delivery: delivery }) }, { data: null }, { data: null }],
      payment_webhook_events: [{ data: null }],
      orders: [{ data: { id: "ord-3", number: 93 } }],
    });
    const r = await handleProgramadaWebhook(deps(client, okFetch()).d, { token: "w", body: paid({ id: "pay_tarde" }) });
    expect(r?.status).toBe(200);
    const ups = subUpdates(calls);
    const avanco = ups.find((u) => "entregas" in u)!;
    expect(avanco).toEqual(expect.objectContaining({ entregas: 3 }));
    expect(calls.find((c) => c.table === "orders" && c.method === "insert")!.args[0]).toMatchObject({ subscription_cycle: 3 });
  });
});
