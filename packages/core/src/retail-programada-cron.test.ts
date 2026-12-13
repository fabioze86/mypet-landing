// packages/core/src/retail-programada-cron.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase } from "./test-utils/fake-supabase";
import { prepararCobrancas, type CronDeps } from "./retail-programada-cron";

const ID_A = "11111111-1111-4111-8111-111111111111";
const cfg = { firstOrderPct: 0.35, firstOrderCap: 50, recurringPct: 0.05, intervalsWeeks: [2, 4, 6, 8], defaultWeeks: 4 };
const sub = { id: "sub-1", status: "ativa", access_token: "tok", customer_name: "Maria", customer_cpf: "1", customer_email: "m@x.com", customer_whatsapp: "55", cep: "20040002", logradouro: "R", numero: "1", complemento: null, bairro: "B", cidade: "C", uf: "RJ", service_id: 1, service_name: "Correios PAC", interval_weeks: 4, next_charge_date: "2026-12-15", entregas: 1, falhas_seguidas: 0, pending_delivery: null, asaas_checkout_id: "chk", asaas_subscription_id: "sub_as_1", replacement_checkout_id: null };
const row = (price: number, stock: number) => ({ id: ID_A, name: "Areia", stock_qty: stock, product_channel_prices: [{ channel: "azpetshop", sale_price: price, sale_updated_at: "2026-12-01" }] });

function fetchMock() {
  return vi.fn(async (url: string) =>
    url.includes("me.test")
      ? new Response(JSON.stringify([{ id: 1, name: "PAC", custom_price: "22.00", custom_delivery_time: 7, company: { name: "Correios" } }]), { status: 200 })
      : new Response("{}", { status: 200 }),
  ) as unknown as typeof fetch;
}
function deps(supabase: CronDeps["supabase"], fetchFn: typeof fetch) {
  const onNotice = vi.fn(async () => {});
  const d: CronDeps = {
    supabase, asaas: { baseUrl: "https://asaas.test", apiKey: "k", webhookToken: "w" },
    melhorEnvio: { baseUrl: "https://me.test", token: "t", userAgent: "ua", fromCep: "01001000" },
    channel: "azpetshop", programada: cfg, today: "2026-12-12", fetchFn, onNotice,
  };
  return { d, onNotice };
}

beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => vi.restoreAllMocks());

describe("prepararCobrancas", () => {
  it("busca as ativas com cobrança em 3 dias, reprecifica, recota, atualiza o Asaas, grava a entrega e avisa", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: [] }, { data: [sub] }, { data: [{ id: "sub-1" }] }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [row(50, 10)] }],
    });
    const fetchFn = fetchMock();
    const { d, onNotice } = deps(client, fetchFn);
    expect(await prepararCobrancas(d)).toEqual({ avisadas: 1, adiadas: 0, falhas: 0 });

    expect(calls.some((c) => c.table === "retail_subscriptions" && c.method === "lte" && c.args[0] === "next_charge_date" && c.args[1] === "2026-12-15")).toBe(true);
    const put = (fetchFn as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.find(([u]) => u.includes("/v3/subscriptions/"))!;
    // 100 − 5% + 22 = 117
    expect(JSON.parse(put[1].body as string)).toEqual({ value: 117, updatePendingPayments: true });
    const upd = calls.find((c) => c.table === "retail_subscriptions" && c.method === "update")!.args[0] as Record<string, unknown>;
    expect(upd.pending_delivery).toMatchObject({ subtotal: 100, discount: 5, shipping: 22, total: 117 });
    expect(onNotice).toHaveBeenCalledWith(expect.objectContaining({ kind: "aviso", missing: [] }));
  });

  it("sem nenhum item disponível: adia um ciclo e avisa", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: [] }, { data: [sub] }, { data: [{ id: "sub-1" }] }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [row(50, 0)] }],
    });
    const fetchFn = fetchMock();
    const { d, onNotice } = deps(client, fetchFn);
    expect(await prepararCobrancas(d)).toEqual({ avisadas: 0, adiadas: 1, falhas: 0 });
    expect(calls.find((c) => c.table === "retail_subscriptions" && c.method === "update")!.args[0]).toMatchObject({ next_charge_date: "2027-01-12" });
    const put = (fetchFn as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.find(([u]) => u.includes("/v3/subscriptions/"))!;
    expect(JSON.parse(put[1].body as string)).toEqual({ nextDueDate: "2027-01-12", updatePendingPayments: true });
    expect(onNotice).toHaveBeenCalledWith(expect.objectContaining({ kind: "adiada", missing: ["Areia"] }));
  });

  it("falha no Asaas não grava a entrega e conta como falha", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: [] }, { data: [sub] }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [row(50, 10)] }],
    });
    const fetchFn = vi.fn(async (url: string) =>
      url.includes("me.test")
        ? new Response(JSON.stringify([{ id: 1, name: "PAC", custom_price: "22.00", custom_delivery_time: 7, company: { name: "Correios" } }]), { status: 200 })
        : new Response("{}", { status: 500 }),
    ) as unknown as typeof fetch;
    const { d, onNotice } = deps(client, fetchFn);
    expect(await prepararCobrancas(d)).toEqual({ avisadas: 0, adiadas: 0, falhas: 1 });
    expect(calls.some((c) => c.table === "retail_subscriptions" && c.method === "update")).toBe(false);
    expect(onNotice).not.toHaveBeenCalled();
  });
  it("só consulta ativas ainda sem entrega gravada (re-execução não avisa de novo)", async () => {
    const { client, calls } = fakeSupabase({ retail_subscriptions: [{ data: [] }, { data: [] }] });
    const { d, onNotice } = deps(client, fetchMock());
    expect(await prepararCobrancas(d)).toEqual({ avisadas: 0, adiadas: 0, falhas: 0 });
    expect(calls.some((c) => c.table === "retail_subscriptions" && c.method === "eq" && c.args[0] === "status" && c.args[1] === "ativa")).toBe(true);
    expect(calls.some((c) => c.table === "retail_subscriptions" && c.method === "is" && c.args[0] === "pending_delivery" && c.args[1] === null)).toBe(true);
    expect(onNotice).not.toHaveBeenCalled();
  });

  it("uma falha não aborta as demais e o log não traz dados pessoais", async () => {
    const outra = { ...sub, id: "sub-2", asaas_subscription_id: "sub_as_2" };
    const { client } = fakeSupabase({
      retail_subscriptions: [{ data: [] }, { data: [sub, outra] }, { data: [{ id: "sub-2" }] }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }, { data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [row(50, 10)] }, { data: [row(50, 10)] }],
    });
    let n = 0;
    const fetchFn = vi.fn(async (url: string) =>
      url.includes("me.test")
        ? new Response(JSON.stringify([{ id: 1, name: "PAC", custom_price: "22.00", custom_delivery_time: 7, company: { name: "Correios" } }]), { status: 200 })
        : new Response("{}", { status: n++ === 0 ? 500 : 200 }),
    ) as unknown as typeof fetch;
    const { d, onNotice } = deps(client, fetchFn);
    expect(await prepararCobrancas(d)).toEqual({ avisadas: 1, adiadas: 0, falhas: 1 });
    expect(onNotice).toHaveBeenCalledTimes(1);
    const logs = JSON.stringify((console.error as unknown as { mock: { calls: unknown[] } }).mock.calls);
    expect(logs).not.toMatch(/m@x\.com|Maria|20040002/);
  });
  it("janela de 1 dia: consulta de D-2 a D-3 e prepara a que vence em D-2", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: [] }, { data: [{ ...sub, next_charge_date: "2026-12-14" }] }, { data: [{ id: "sub-1" }] }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [row(50, 10)] }],
    });
    const { d } = deps(client, fetchMock());
    expect(await prepararCobrancas(d)).toEqual({ avisadas: 1, adiadas: 0, falhas: 0 });
    expect(calls.some((c) => c.method === "gte" && c.args[0] === "next_charge_date" && c.args[1] === "2026-12-14")).toBe(true);
    expect(calls.some((c) => c.method === "lte" && c.args[0] === "next_charge_date" && c.args[1] === "2026-12-15")).toBe(true);
  });

  it("aviso não enviado: libera pending_delivery, conta falha e não loga dados pessoais", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: [] }, { data: [sub] }, { data: [{ id: "sub-1" }] }, { data: null }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [row(50, 10)] }],
    });
    const { d, onNotice } = deps(client, fetchMock());
    onNotice.mockRejectedValueOnce(new Error("smtp"));
    expect(await prepararCobrancas(d)).toEqual({ avisadas: 0, adiadas: 0, falhas: 1 });
    const updates = calls.filter((c) => c.table === "retail_subscriptions" && c.method === "update");
    expect(updates).toHaveLength(2);
    expect(updates[1].args[0]).toMatchObject({ pending_delivery: null });
    expect(JSON.stringify((console.error as unknown as { mock: { calls: unknown[] } }).mock.calls)).not.toMatch(/m@x\.com|Maria/);
  });

  it("serviço de frete que sumiu: grava o substituto na assinatura", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: [] }, { data: [{ ...sub, service_id: 99, service_name: "Antigo" }] }, { data: [{ id: "sub-1" }] }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [row(50, 10)] }],
    });
    const { d } = deps(client, fetchMock());
    await prepararCobrancas(d);
    const upd = calls.find((c) => c.table === "retail_subscriptions" && c.method === "update")!.args[0];
    expect(upd).toMatchObject({ service_id: 1, service_name: "Correios PAC" });
  });

  // ---- Revisão final ----
  const asaasCalls = (f: typeof fetch) =>
    (f as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.filter(([u]) => u.includes("/v3/subscriptions/")).map(([u, i]) => ({ u, b: JSON.parse(i.body as string) }));
  const logs = () => JSON.stringify((console.error as unknown as { mock: { calls: unknown[] } }).mock.calls);

  it("I5: reenvia ao Asaas a data das assinaturas marcadas e limpa a marca", async () => {
    const marcada = { ...sub, next_charge_date: "2027-01-23", asaas_sync_pending: true };
    const { client, calls } = fakeSupabase({ retail_subscriptions: [{ data: [marcada] }, { data: null }, { data: [] }] });
    const fetchFn = fetchMock();
    const { d } = deps(client, fetchFn);
    expect(await prepararCobrancas(d)).toEqual({ avisadas: 0, adiadas: 0, falhas: 0 });
    expect(calls.some((c) => c.method === "eq" && c.args[0] === "asaas_sync_pending" && c.args[1] === true)).toBe(true);
    expect(asaasCalls(fetchFn)).toEqual([{ u: "https://asaas.test/v3/subscriptions/sub_as_1", b: { nextDueDate: "2027-01-23", updatePendingPayments: true } }]);
    const upd = calls.find((c) => c.table === "retail_subscriptions" && c.method === "update")!.args[0];
    expect(upd).toMatchObject({ asaas_sync_pending: false });
    expect(calls.some((c) => c.method === "eq" && c.args[0] === "next_charge_date" && c.args[1] === "2027-01-23")).toBe(true);
  });

  it("I5: se o reenvio falha, a marca fica, conta falha e o log só tem o id", async () => {
    const marcada = { ...sub, next_charge_date: "2027-01-23", asaas_sync_pending: true };
    const { client, calls } = fakeSupabase({ retail_subscriptions: [{ data: [marcada] }, { data: [] }] });
    const fetchFn = vi.fn(async () => new Response("{}", { status: 500 })) as unknown as typeof fetch;
    const { d } = deps(client, fetchFn);
    expect(await prepararCobrancas(d)).toEqual({ avisadas: 0, adiadas: 0, falhas: 1 });
    expect(calls.some((c) => c.table === "retail_subscriptions" && c.method === "update")).toBe(false);
    expect(logs()).toContain("sub-1");
    expect(logs()).not.toMatch(/m@x\.com|Maria|20040002/);
  });

  it("I6: gravação condicional à data lida e a pending_delivery nula; se ninguém casa, não avisa", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: [] }, { data: [sub] }, { data: [] }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [row(50, 10)] }],
    });
    const fetchFn = fetchMock();
    const { d, onNotice } = deps(client, fetchFn);
    expect(await prepararCobrancas(d)).toEqual({ avisadas: 0, adiadas: 0, falhas: 1 });
    expect(asaasCalls(fetchFn)[0].b).not.toHaveProperty("nextDueDate");
    expect(calls.some((c) => c.method === "eq" && c.args[0] === "next_charge_date" && c.args[1] === "2026-12-15")).toBe(true);
    expect(calls.filter((c) => c.method === "is" && c.args[0] === "pending_delivery" && c.args[1] === null).length).toBeGreaterThanOrEqual(2);
    expect(onNotice).not.toHaveBeenCalled();
    expect(logs()).toContain("sub-1");
  });

  it("I6: adiamento que perde a corrida marca asaas_sync_pending e não avisa", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: [] }, { data: [sub] }, { data: [] }, { data: null }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [row(50, 0)] }],
    });
    const { d, onNotice } = deps(client, fetchMock());
    expect(await prepararCobrancas(d)).toEqual({ avisadas: 0, adiadas: 0, falhas: 1 });
    const ups = calls.filter((c) => c.table === "retail_subscriptions" && c.method === "update").map((c) => c.args[0]);
    expect(ups[1]).toMatchObject({ asaas_sync_pending: true });
    expect(onNotice).not.toHaveBeenCalled();
  });
});
