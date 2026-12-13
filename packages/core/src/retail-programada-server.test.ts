import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase } from "./test-utils/fake-supabase";
import { parseProgramadaInput, priceAvailable, quoteProgramada, startProgramadaCheckout, type ProgramadaDeps } from "./retail-programada-server";

const ID_A = "11111111-1111-4111-8111-111111111111";
const ID_B = "22222222-2222-4222-8222-222222222222";
const cfg = { firstOrderPct: 0.35, firstOrderCap: 50, recurringPct: 0.05, intervalsWeeks: [2, 4, 6, 8], defaultWeeks: 4 };
const row = (id: string, name: string, price: number, stock: number | null = 10) => ({
  id, name, stock_qty: stock, product_channel_prices: [{ channel: "azpetshop", sale_price: price, sale_updated_at: "2026-12-01" }],
});

function fetchMock() {
  return vi.fn(async (url: string) => {
    if (url.includes("melhorenvio") || url.includes("me.test")) {
      return new Response(JSON.stringify([{ id: 1, name: "PAC", custom_price: "20.00", custom_delivery_time: 7, company: { name: "Correios" } }]), { status: 200 });
    }
    return new Response(JSON.stringify({ id: "chk_1", link: "https://asaas.com/c/chk_1" }), { status: 200 });
  }) as unknown as typeof fetch;
}

function deps(supabase: ProgramadaDeps["supabase"], fetchFn: typeof fetch, programaveis = [ID_A]): ProgramadaDeps {
  return {
    supabase,
    channel: "azpetshop",
    melhorEnvio: { baseUrl: "https://me.test", token: "t", userAgent: "ua", fromCep: "01001000" },
    asaas: { baseUrl: "https://asaas.test", apiKey: "k", webhookToken: "w" },
    installments: { max: 6, minInstallment: 30 },
    siteUrl: "https://www.azpetshop.com.br",
    fetchFn,
    newToken: () => "tok123",
    programada: cfg,
    isProgramavel: async (ids) => new Set(ids.filter((id) => programaveis.includes(id))),
    today: "2026-12-12",
  };
}

const base = {
  items: [{ id: ID_A, qty: 2 }, { id: ID_B, qty: 1 }],
  customer: { nome: "Maria Souza", cpf: "52998224725", email: "maria@exemplo.com", whatsapp: "5511988887777" },
  address: { cep: "20040002", logradouro: "Rua A", numero: "10", complemento: "", bairro: "Centro", cidade: "Rio de Janeiro", uf: "RJ" },
  shippingServiceId: 1,
};

beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => vi.restoreAllMocks());

describe("parseProgramadaInput", () => {
  it("aceita ids programados contidos nos itens e intervalo válido", () => {
    const r = parseProgramadaInput({ ...base, programadaIds: [ID_A], intervalWeeks: 4 }, cfg);
    expect(r.ok && r.value.programadaIds).toEqual([ID_A]);
  });
  it("recusa intervalo inválido, lista vazia ou id fora do carrinho", () => {
    expect(parseProgramadaInput({ ...base, programadaIds: [ID_A], intervalWeeks: 3 }, cfg).ok).toBe(false);
    expect(parseProgramadaInput({ ...base, programadaIds: [], intervalWeeks: 4 }, cfg).ok).toBe(false);
    expect(parseProgramadaInput({ ...base, programadaIds: ["33333333-3333-4333-8333-333333333333"], intervalWeeks: 4 }, cfg).ok).toBe(false);
  });
});

describe("quoteProgramada", () => {
  it("1º pedido: 35% só nos programados, com teto", async () => {
    const { client } = fakeSupabase({
      products: [{ data: [row(ID_A, "Areia", 50), row(ID_B, "Bolinha", 40)] }],
      retail_first_order_discounts: [{ data: null }],
    });
    const r = await quoteProgramada(deps(client, fetchMock()), { items: base.items, cep: "20040002", programadaIds: [ID_A], cpf: "52998224725" });
    expect(r).toMatchObject({ ok: true, subtotal: 140, discount: 35, firstOrder: true });
  });
  it("CPF que já usou: 5%", async () => {
    const { client } = fakeSupabase({
      products: [{ data: [row(ID_A, "Areia", 50), row(ID_B, "Bolinha", 40)] }],
      retail_first_order_discounts: [{ data: { cpf: "52998224725" } }],
    });
    const r = await quoteProgramada(deps(client, fetchMock()), { items: base.items, cep: "20040002", programadaIds: [ID_A], cpf: "52998224725" });
    expect(r).toMatchObject({ ok: true, discount: 5, firstOrder: false });
  });
  it("recusa item programado que não é elegível", async () => {
    const { client } = fakeSupabase({});
    const r = await quoteProgramada(deps(client, fetchMock(), []), { items: base.items, cep: "20040002", programadaIds: [ID_A] });
    expect(r.ok).toBe(false);
  });
});

describe("startProgramadaCheckout", () => {
  it("grava a assinatura com a 1ª entrega, os itens programados e abre o checkout recorrente", async () => {
    const { client, calls } = fakeSupabase({
      products: [{ data: [row(ID_A, "Areia", 50), row(ID_B, "Bolinha", 40)] }],
      retail_first_order_discounts: [{ data: null }],
      retail_subscriptions: [{ data: { id: "sub-uuid" } }, { data: null }],
      retail_subscription_items: [{ data: null }],
    });
    const fetchFn = fetchMock();
    const r = await startProgramadaCheckout(deps(client, fetchFn), { ...base, programadaIds: [ID_A], intervalWeeks: 4 });
    expect(r).toEqual({ ok: true, subscriptionId: "sub-uuid", paymentUrl: "https://asaas.com/c/chk_1" });

    const insert = calls.find((c) => c.table === "retail_subscriptions" && c.method === "insert")!.args[0] as Record<string, unknown>;
    expect(insert).toMatchObject({ channel: "azpetshop", status: "aguardando_pagamento", interval_weeks: 4, next_charge_date: "2027-01-09", access_token: "tok123", service_id: 1 });
    expect(insert.pending_delivery).toMatchObject({ subtotal: 140, discount: 35, shipping: 20, total: 125 });

    const items = calls.find((c) => c.table === "retail_subscription_items" && c.method === "insert")!.args[0];
    expect(items).toEqual([{ subscription_id: "sub-uuid", product_id: ID_A, qty: 2 }]);

    const asaasCall = (fetchFn as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.find(([u]) => u.includes("/v3/checkouts"))!;
    const body = JSON.parse(asaasCall[1].body as string);
    expect(body).toMatchObject({ chargeTypes: ["RECURRENT"], externalReference: "prog:sub-uuid", subscription: { cycle: "MONTHLY", nextDueDate: "2027-01-09" } });
    expect(body.items[0].value).toBe(125);
  });

  it("apaga a assinatura se o Asaas falhar", async () => {
    const { client, calls } = fakeSupabase({
      products: [{ data: [row(ID_A, "Areia", 50), row(ID_B, "Bolinha", 40)] }],
      retail_first_order_discounts: [{ data: null }],
      retail_subscriptions: [{ data: { id: "sub-uuid" } }, { data: null }],
      retail_subscription_items: [{ data: null }],
    });
    const fetchFn = vi.fn(async (url: string) =>
      url.includes("me.test")
        ? new Response(JSON.stringify([{ id: 1, name: "PAC", custom_price: "20.00", custom_delivery_time: 7, company: { name: "Correios" } }]), { status: 200 })
        : new Response("{}", { status: 500 }),
    ) as unknown as typeof fetch;
    const r = await startProgramadaCheckout(deps(client, fetchFn), { ...base, programadaIds: [ID_A], intervalWeeks: 4 });
    expect(r.ok).toBe(false);
    expect(calls.some((c) => c.table === "retail_subscriptions" && c.method === "delete")).toBe(true);
  });
});

describe("startProgramadaCheckout (revisão final, T8)", () => {
  it("CPF que já usou o 1º pedido: a assinatura e o checkout saem com 5%", async () => {
    const { client, calls } = fakeSupabase({
      products: [{ data: [row(ID_A, "Areia", 50), row(ID_B, "Bolinha", 40)] }],
      retail_first_order_discounts: [{ data: { cpf: "52998224725" } }],
      retail_subscriptions: [{ data: { id: "sub-uuid" } }, { data: null }],
      retail_subscription_items: [{ data: null }],
    });
    const fetchFn = fetchMock();
    const r = await startProgramadaCheckout(deps(client, fetchFn), { ...base, programadaIds: [ID_A], intervalWeeks: 4 });
    expect(r.ok).toBe(true);
    const insert = calls.find((c) => c.table === "retail_subscriptions" && c.method === "insert")!.args[0] as Record<string, unknown>;
    // 140 de produtos, 5% sobre os 100 programados = 5, frete 20 ⇒ 155
    expect(insert.pending_delivery).toMatchObject({ subtotal: 140, discount: 5, shipping: 20, total: 155 });
    const asaasCall = (fetchFn as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.find(([u]) => u.includes("/v3/checkouts"))!;
    expect(JSON.parse(asaasCall[1].body as string).items[0].value).toBe(155);
  });

  it("item programado não elegível: recusa sem gravar nada nem abrir checkout", async () => {
    const { client, calls } = fakeSupabase({});
    const fetchFn = fetchMock();
    const r = await startProgramadaCheckout(deps(client, fetchFn, [ID_A]), { ...base, programadaIds: [ID_A, ID_B], intervalWeeks: 4 });
    expect(r).toEqual({ ok: false, error: "Algum item não pode ser programado. Troque para compra única." });
    expect(calls).toHaveLength(0);
    expect(fetchFn).not.toHaveBeenCalled();
  });
});

describe("priceAvailable", () => {
  it("separa o que tem preço e estoque do que ficou indisponível", async () => {
    const { client } = fakeSupabase({ products: [{ data: [row(ID_A, "Areia", 50, 10), row(ID_B, "Bolinha", 40, 0)] }] });
    const r = await priceAvailable(client, "azpetshop", [{ id: ID_A, qty: 1 }, { id: ID_B, qty: 1 }]);
    expect(r).toEqual({ ok: true, lines: [{ id: ID_A, name: "Areia", qty: 1, unitPrice: 50 }], missing: ["Bolinha"] });
  });
});
