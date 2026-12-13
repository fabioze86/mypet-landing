// packages/core/src/retail-programada-manage.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase } from "./test-utils/fake-supabase";
import { aplicarAcao, getProgramadaView, linksPorEmail, marcarLinkEnviado, trocarCartao, type ManageDeps } from "./retail-programada-manage";

const ID_A = "11111111-1111-4111-8111-111111111111";
const ID_B = "22222222-2222-4222-8222-222222222222";
const cfg = { firstOrderPct: 0.35, firstOrderCap: 50, recurringPct: 0.05, intervalsWeeks: [2, 4, 6, 8], defaultWeeks: 4 };
const sub = (over: Record<string, unknown> = {}) => ({ id: "sub-1", status: "ativa", access_token: "tok", customer_name: "Maria", customer_cpf: "1", customer_email: "m@x.com", customer_whatsapp: "55", cep: "20040002", logradouro: "R", numero: "1", complemento: null, bairro: "B", cidade: "C", uf: "RJ", service_id: 1, service_name: "Correios PAC", interval_weeks: 4, next_charge_date: "2026-12-20", entregas: 1, falhas_seguidas: 0, pending_delivery: null, asaas_checkout_id: "chk", asaas_subscription_id: "sub_as_1", replacement_checkout_id: null, ...over });
const okFetch = () => vi.fn(async () => new Response(JSON.stringify({ id: "chk_n", link: "https://asaas.com/c/chk_n" }), { status: 200 })) as unknown as typeof fetch;

function deps(supabase: ManageDeps["supabase"], fetchFn: typeof fetch): ManageDeps {
  return {
    supabase, asaas: { baseUrl: "https://asaas.test", apiKey: "k", webhookToken: "w" },
    melhorEnvio: { baseUrl: "https://me.test", token: "t", userAgent: "ua", fromCep: "01001000" },
    channel: "azpetshop", programada: cfg, siteUrl: "https://www.azpetshop.com.br", today: "2026-12-12", fetchFn,
  };
}
const bodies = (f: typeof fetch) => (f as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.map(([u, i]) => ({ u, m: i.method, b: i.body ? JSON.parse(i.body as string) : null }));

beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => vi.restoreAllMocks());

describe("getProgramadaView", () => {
  it("monta a visão com nomes dos itens e as permissões", async () => {
    const { client } = fakeSupabase({
      retail_subscriptions: [{ data: sub() }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [{ id: ID_A, name: "Areia" }] }],
    });
    const r = await getProgramadaView(client, "tok", "2026-12-12");
    expect(r?.view).toEqual({ status: "ativa", intervalWeeks: 4, nextChargeDate: "2026-12-20", customerName: "Maria", entregas: 1, items: [{ productId: ID_A, name: "Areia", qty: 2 }], canChange: true, canChangeQty: true, canResume: false });
  });
  it("token desconhecido devolve null", async () => {
    const { client } = fakeSupabase({ retail_subscriptions: [{ data: null }] });
    expect(await getProgramadaView(client, "x")).toBeNull();
  });
});

describe("aplicarAcao", () => {
  it("pular: soma um intervalo, atualiza o Asaas e depois o banco", async () => {
    const { client, calls } = fakeSupabase({ retail_subscriptions: [{ data: sub() }, { data: null }] });
    const f = okFetch();
    expect((await aplicarAcao(deps(client, f), "tok", { tipo: "pular" })).ok).toBe(true);
    expect(bodies(f)[0]).toEqual({ u: "https://asaas.test/v3/subscriptions/sub_as_1", m: "PUT", b: { nextDueDate: "2027-01-17", updatePendingPayments: true } });
    expect(calls.find((c) => c.table === "retail_subscriptions" && c.method === "update")!.args[0]).toMatchObject({ next_charge_date: "2027-01-17", pending_delivery: null });
  });

  it("adiar 1 semana", async () => {
    const { client, calls } = fakeSupabase({ retail_subscriptions: [{ data: sub() }, { data: null }] });
    await aplicarAcao(deps(client, okFetch()), "tok", { tipo: "adiar", semanas: 1 });
    expect(calls.find((c) => c.table === "retail_subscriptions" && c.method === "update")!.args[0]).toMatchObject({ next_charge_date: "2026-12-27" });
  });

  it("perto da cobrança, pular é recusado", async () => {
    const { client } = fakeSupabase({ retail_subscriptions: [{ data: sub({ next_charge_date: "2026-12-13" }) }] });
    const r = await aplicarAcao(deps(client, okFetch()), "tok", { tipo: "pular" });
    expect(r).toEqual({ ok: false, error: "A entrega de 13/12/2026 já está sendo preparada. Você pode mudar a partir da próxima." });
  });

  it("intervalo inválido é recusado; válido só grava", async () => {
    const { client, calls } = fakeSupabase({ retail_subscriptions: [{ data: sub() }, { data: sub() }, { data: null }] });
    expect((await aplicarAcao(deps(client, okFetch()), "tok", { tipo: "intervalo", weeks: 3 })).ok).toBe(false);
    expect((await aplicarAcao(deps(client, okFetch()), "tok", { tipo: "intervalo", weeks: 8 })).ok).toBe(true);
    expect(calls.find((c) => c.table === "retail_subscriptions" && c.method === "update")!.args[0]).toMatchObject({ interval_weeks: 8 });
  });

  it("quantidade 0 do último item é recusada", async () => {
    const { client } = fakeSupabase({ retail_subscriptions: [{ data: sub() }], retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }] });
    const r = await aplicarAcao(deps(client, okFetch()), "tok", { tipo: "quantidade", productId: ID_A, qty: 0 });
    expect(r).toEqual({ ok: false, error: "Para parar as entregas, cancele a compra programada." });
  });

  it("quantidade 0 remove um item quando há outros", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub() }, { data: null }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }, { product_id: ID_B, qty: 1 }] }, { data: null }],
    });
    expect((await aplicarAcao(deps(client, okFetch()), "tok", { tipo: "quantidade", productId: ID_A, qty: 0 })).ok).toBe(true);
    expect(calls.some((c) => c.table === "retail_subscription_items" && c.method === "delete")).toBe(true);
  });

  it("cancelar: DELETE no Asaas e status cancelada, mesmo perto da cobrança", async () => {
    const { client, calls } = fakeSupabase({ retail_subscriptions: [{ data: sub({ next_charge_date: "2026-12-13" }) }, { data: null }] });
    const f = okFetch();
    expect((await aplicarAcao(deps(client, f), "tok", { tipo: "cancelar" })).ok).toBe(true);
    expect(bodies(f)[0]).toMatchObject({ u: "https://asaas.test/v3/subscriptions/sub_as_1", m: "DELETE" });
    expect(calls.find((c) => c.table === "retail_subscriptions" && c.method === "update")!.args[0]).toMatchObject({ status: "cancelada" });
  });
});

describe("trocarCartao", () => {
  it("abre um checkout recorrente com a próxima entrega e grava como troca", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ status: "pausada" }) }, { data: null }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [{ id: ID_A, name: "Areia", stock_qty: 10, product_channel_prices: [{ channel: "azpetshop", sale_price: 50, sale_updated_at: "2026-12-01" }] }] }],
    });
    const f = vi.fn(async (url: string) =>
      url.includes("me.test")
        ? new Response(JSON.stringify([{ id: 1, name: "PAC", custom_price: "20.00", custom_delivery_time: 7, company: { name: "Correios" } }]), { status: 200 })
        : new Response(JSON.stringify({ id: "chk_n", link: "https://asaas.com/c/chk_n" }), { status: 200 }),
    ) as unknown as typeof fetch;
    expect(await trocarCartao(deps(client, f), "tok")).toEqual({ ok: true, paymentUrl: "https://asaas.com/c/chk_n" });
    const checkout = bodies(f).find((c) => c.u.includes("/v3/checkouts"))!.b;
    expect(checkout).toMatchObject({ chargeTypes: ["RECURRENT"], externalReference: "prog:sub-1:troca", subscription: { nextDueDate: "2027-01-09" } });
    expect(checkout.items[0].value).toBe(115);
    expect(calls.find((c) => c.table === "retail_subscriptions" && c.method === "update")!.args[0]).toMatchObject({ replacement_checkout_id: "chk_n" });
  });
});

describe("linksPorEmail", () => {
  it("busca ativas e pausadas pelo e-mail em minúsculas", async () => {
    const { client, calls } = fakeSupabase({ retail_subscriptions: [{ data: [sub()] }] });
    expect(await linksPorEmail(client, "M@X.com ")).toHaveLength(1);
    expect(calls.some((c) => c.method === "eq" && c.args[0] === "customer_email" && c.args[1] === "m@x.com")).toBe(true);
    expect(calls.some((c) => c.method === "in" && c.args[0] === "status")).toBe(true);
  });
});

describe("falhas (ajustes da revisão)", () => {
  const erro = { message: "boom" };
  const ERRO = "Não foi possível salvar agora. Tente novamente em instantes.";
  const subUpdates = (calls: { table: string; method: string }[]) => calls.filter((c) => c.table === "retail_subscriptions" && c.method === "update");

  it("quantidade: erro ao gravar o item devolve erro genérico e não toca a assinatura", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub() }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }, { error: erro }],
    });
    expect(await aplicarAcao(deps(client, okFetch()), "tok", { tipo: "quantidade", productId: ID_A, qty: 3 })).toEqual({ ok: false, error: ERRO });
    expect(subUpdates(calls)).toHaveLength(0);
  });

  it("quantidade: erro ao limpar pending_delivery não é ignorado", async () => {
    const { client } = fakeSupabase({
      retail_subscriptions: [{ data: sub() }, { error: erro }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }, { data: null }],
    });
    expect(await aplicarAcao(deps(client, okFetch()), "tok", { tipo: "quantidade", productId: ID_A, qty: 3 })).toEqual({ ok: false, error: ERRO });
  });

  it("intervalo: erro no banco devolve erro genérico", async () => {
    const { client } = fakeSupabase({ retail_subscriptions: [{ data: sub() }, { error: erro }] });
    expect(await aplicarAcao(deps(client, okFetch()), "tok", { tipo: "intervalo", weeks: 8 })).toEqual({ ok: false, error: ERRO });
  });

  it.each([["pular", { tipo: "pular" } as const], ["adiar", { tipo: "adiar", semanas: 2 } as const]])("%s: se o Asaas falha, o banco não muda", async (_n, acao) => {
    const { client, calls } = fakeSupabase({ retail_subscriptions: [{ data: sub() }] });
    const f = vi.fn(async () => new Response("{}", { status: 500 })) as unknown as typeof fetch;
    expect(await aplicarAcao(deps(client, f), "tok", acao)).toEqual({ ok: false, error: ERRO });
    expect(subUpdates(calls)).toHaveLength(0);
  });

  it("pular: erro do banco depois do Asaas devolve erro", async () => {
    const { client } = fakeSupabase({ retail_subscriptions: [{ data: sub() }, { error: erro }] });
    expect(await aplicarAcao(deps(client, okFetch()), "tok", { tipo: "pular" })).toEqual({ ok: false, error: ERRO });
  });

  it("cancelar: se o Asaas falha, a assinatura não é cancelada no banco", async () => {
    const { client, calls } = fakeSupabase({ retail_subscriptions: [{ data: sub() }] });
    const f = vi.fn(async () => new Response("{}", { status: 500 })) as unknown as typeof fetch;
    expect(await aplicarAcao(deps(client, f), "tok", { tipo: "cancelar" })).toEqual({ ok: false, error: ERRO });
    expect(subUpdates(calls)).toHaveLength(0);
  });

  it("cancelar: erro do banco devolve erro e cancelar de novo é idempotente", async () => {
    const { client } = fakeSupabase({ retail_subscriptions: [{ data: sub() }, { error: erro }, { data: sub({ status: "cancelada" }) }] });
    expect(await aplicarAcao(deps(client, okFetch()), "tok", { tipo: "cancelar" })).toEqual({ ok: false, error: ERRO });
    expect((await aplicarAcao(deps(client, okFetch()), "tok", { tipo: "cancelar" })).ok).toBe(true);
  });

  it("token inválido ou vazio é recusado sem consultar o banco quando vazio", async () => {
    const { client, calls } = fakeSupabase({ retail_subscriptions: [{ data: null }] });
    expect((await aplicarAcao(deps(client, okFetch()), "", { tipo: "pular" })).ok).toBe(false);
    expect(calls).toHaveLength(0);
    expect((await aplicarAcao(deps(client, okFetch()), "x", { tipo: "pular" })).ok).toBe(false);
  });

  it("trocarCartao: erro ao gravar a troca devolve erro genérico", async () => {
    const { client } = fakeSupabase({
      retail_subscriptions: [{ data: sub() }, { error: erro }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [{ id: ID_A, name: "Areia", stock_qty: 10, product_channel_prices: [{ channel: "azpetshop", sale_price: 50, sale_updated_at: "2026-12-01" }] }] }],
    });
    const f = vi.fn(async (url: string) =>
      url.includes("me.test")
        ? new Response(JSON.stringify([{ id: 1, name: "PAC", custom_price: "20.00", custom_delivery_time: 7, company: { name: "Correios" } }]), { status: 200 })
        : new Response(JSON.stringify({ id: "chk_n", link: "https://asaas.com/c/chk_n" }), { status: 200 }),
    ) as unknown as typeof fetch;
    expect(await trocarCartao(deps(client, f), "tok")).toEqual({ ok: false, error: ERRO });
  });

  it("cancelar: sem asaas_subscription_id recusa e não grava", async () => {
    const { client, calls } = fakeSupabase({ retail_subscriptions: [{ data: sub({ asaas_subscription_id: null }) }] });
    const f = okFetch();
    expect(await aplicarAcao(deps(client, f), "tok", { tipo: "cancelar" })).toEqual({ ok: false, error: "Tente de novo em alguns instantes." });
    expect(subUpdates(calls)).toHaveLength(0);
    expect(bodies(f)).toHaveLength(0);
  });

  it("cancelar: assinatura aguardando pagamento é recusada", async () => {
    const { client } = fakeSupabase({ retail_subscriptions: [{ data: sub({ status: "aguardando_pagamento" }) }] });
    expect((await aplicarAcao(deps(client, okFetch()), "tok", { tipo: "cancelar" })).ok).toBe(false);
  });

  it("quantidade: dentro da janela da rotina (D-3) é recusada, mas pular ainda vale", async () => {
    const { client } = fakeSupabase({ retail_subscriptions: [{ data: sub({ next_charge_date: "2026-12-15" }) }, { data: sub({ next_charge_date: "2026-12-15" }) }, { data: null }] });
    expect(await aplicarAcao(deps(client, okFetch()), "tok", { tipo: "quantidade", productId: ID_A, qty: 3 })).toEqual({ ok: false, error: "A quantidade da próxima entrega já foi fechada. Você pode mudar depois que ela for cobrada." });
    expect((await aplicarAcao(deps(client, okFetch()), "tok", { tipo: "pular" })).ok).toBe(true);
  });

  it("view: perto da cobrança canChange vale e canChangeQty não", async () => {
    const { client } = fakeSupabase({ retail_subscriptions: [{ data: sub({ next_charge_date: "2026-12-15" }) }], retail_subscription_items: [{ data: [] }] });
    const r = await getProgramadaView(client, "tok", "2026-12-12");
    expect(r?.view).toMatchObject({ canChange: true, canChangeQty: false });
  });

  describe("troca de cartão já aberta", () => {
    const fixture = (over: Record<string, unknown>) => ({
      retail_subscriptions: [{ data: sub(over) }, { data: null }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      products: [{ data: [{ id: ID_A, name: "Areia", stock_qty: 10, product_channel_prices: [{ channel: "azpetshop", sale_price: 50, sale_updated_at: "2026-12-01" }] }] }],
    });
    const meFetch = () => vi.fn(async (url: string) =>
      url.includes("me.test")
        ? new Response(JSON.stringify([{ id: 1, name: "PAC", custom_price: "20.00", custom_delivery_time: 7, company: { name: "Correios" } }]), { status: 200 })
        : new Response(JSON.stringify({ id: "chk_n", link: "https://asaas.com/c/chk_n" }), { status: 200 }),
    ) as unknown as typeof fetch;

    it("recente: recusa e não cria outro checkout", async () => {
      const { client } = fakeSupabase(fixture({ replacement_checkout_id: "chk_x", replacement_started_at: new Date().toISOString() }));
      const f = meFetch();
      const r = await trocarCartao(deps(client, f), "tok");
      expect(r).toEqual({ ok: false, error: "Já existe uma troca de cartão em andamento. Conclua o pagamento no link aberto ou aguarde uma hora para gerar outro." });
      expect(bodies(f)).toHaveLength(0);
    });

    it("vencida (mais de 2 h): cria outro e regrava o horário", async () => {
      const { client, calls } = fakeSupabase(fixture({ replacement_checkout_id: "chk_x", replacement_started_at: new Date(Date.now() - 3 * 3600_000).toISOString() }));
      expect((await trocarCartao(deps(client, meFetch()), "tok")).ok).toBe(true);
      const up = calls.find((c) => c.table === "retail_subscriptions" && c.method === "update")!.args[0] as Record<string, unknown>;
      expect(up).toMatchObject({ replacement_checkout_id: "chk_n" });
      expect(typeof up.replacement_started_at).toBe("string");
    });
  });

  it("linksPorEmail: link enviado há menos de 15 min devolve vazio; depois disso devolve", async () => {
    const agora = new Date("2026-12-12T12:00:00Z");
    const { client } = fakeSupabase({ retail_subscriptions: [{ data: [sub({ link_sent_at: "2026-12-12T11:50:00Z" })] }, { data: [sub({ link_sent_at: "2026-12-12T11:40:00Z" })] }] });
    expect(await linksPorEmail(client, "m@x.com", agora)).toEqual([]);
    expect(await linksPorEmail(client, "m@x.com", agora)).toHaveLength(1);
  });

  it("marcarLinkEnviado grava link_sent_at nas assinaturas", async () => {
    const { client, calls } = fakeSupabase({ retail_subscriptions: [{ data: null }] });
    await marcarLinkEnviado(client, ["sub-1"], new Date("2026-12-12T12:00:00Z"));
    expect(calls.find((c) => c.method === "update")!.args[0]).toEqual({ link_sent_at: "2026-12-12T12:00:00.000Z" });
    expect(calls.find((c) => c.method === "in")!.args).toEqual(["id", ["sub-1"]]);
  });

  it("trocarCartao: cancelada não pode trocar cartão", async () => {
    const { client } = fakeSupabase({ retail_subscriptions: [{ data: sub({ status: "cancelada" }) }] });
    expect((await trocarCartao(deps(client, okFetch()), "tok")).ok).toBe(false);
  });

  it("linksPorEmail: e-mail inválido não consulta o banco", async () => {
    const { client, calls } = fakeSupabase({});
    expect(await linksPorEmail(client, "nao-e-email")).toEqual([]);
    expect(calls).toHaveLength(0);
  });
});

describe("revisão final", () => {
  const PRIMEIRA = "Sua primeira entrega ainda está sendo confirmada. Tente de novo em alguns minutos.";
  const meFetch = () => vi.fn(async (url: string) =>
    url.includes("me.test")
      ? new Response(JSON.stringify([{ id: 1, name: "PAC", custom_price: "20.00", custom_delivery_time: 7, company: { name: "Correios" } }]), { status: 200 })
      : new Response(JSON.stringify({ id: "chk_n", link: "https://asaas.com/c/chk_n" }), { status: 200 }),
  ) as unknown as typeof fetch;
  const produtos = { products: [{ data: [{ id: ID_A, name: "Areia", stock_qty: 10, product_channel_prices: [{ channel: "azpetshop", sale_price: 50, sale_updated_at: "2026-12-01" }] }] }] };

  it.each([
    ["pular", { tipo: "pular" } as const],
    ["adiar", { tipo: "adiar", semanas: 1 } as const],
    ["intervalo", { tipo: "intervalo", weeks: 8 } as const],
    ["quantidade", { tipo: "quantidade", productId: ID_A, qty: 3 } as const],
  ])("I1: %s antes do 1º pagamento confirmado (entregas = 0) é recusado sem gravar nada", async (_n, acao) => {
    const { client, calls } = fakeSupabase({ retail_subscriptions: [{ data: sub({ entregas: 0, pending_delivery: { total: 85 } }) }] });
    const f = okFetch();
    expect(await aplicarAcao(deps(client, f), "tok", acao)).toEqual({ ok: false, error: PRIMEIRA });
    expect(calls.some((c) => c.method === "update" || c.method === "delete")).toBe(false);
    expect(bodies(f)).toHaveLength(0);
  });

  it("I1: troca de cartão antes do 1º pagamento confirmado é recusada", async () => {
    const { client, calls } = fakeSupabase({ retail_subscriptions: [{ data: sub({ entregas: 0 }) }] });
    const f = meFetch();
    expect(await trocarCartao(deps(client, f), "tok")).toEqual({ ok: false, error: PRIMEIRA });
    expect(bodies(f)).toHaveLength(0);
    expect(calls.some((c) => c.method === "update")).toBe(false);
  });

  it("I1: a visão não oferece mudanças com entregas = 0", async () => {
    const { client } = fakeSupabase({ retail_subscriptions: [{ data: sub({ entregas: 0 }) }], retail_subscription_items: [{ data: [] }] });
    const r = await getProgramadaView(client, "tok", "2026-12-12");
    expect(r?.view).toMatchObject({ canChange: false, canChangeQty: false, entregas: 0 });
  });

  it("I1: cancelar continua valendo com entregas = 0 (já exige o id da assinatura no Asaas)", async () => {
    const { client } = fakeSupabase({ retail_subscriptions: [{ data: sub({ entregas: 0 }) }, { data: null }] });
    expect((await aplicarAcao(deps(client, okFetch()), "tok", { tipo: "cancelar" })).ok).toBe(true);
  });

  it("I3: trocarCartao grava a entrega em replacement_delivery e não toca pending_delivery", async () => {
    const { client, calls } = fakeSupabase({
      retail_subscriptions: [{ data: sub() }, { data: null }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }],
      ...produtos,
    });
    expect((await trocarCartao(deps(client, meFetch()), "tok")).ok).toBe(true);
    const up = calls.find((c) => c.table === "retail_subscriptions" && c.method === "update")!.args[0] as Record<string, unknown>;
    expect(up.replacement_delivery).toMatchObject({ subtotal: 100, discount: 5, shipping: 20, total: 115 });
    expect(up).not.toHaveProperty("pending_delivery");
  });

  it("I3: quantidade é recusada com uma troca de cartão aberta (menos de 2 h); vencida, volta a valer", async () => {
    const aberta = fakeSupabase({ retail_subscriptions: [{ data: sub({ replacement_checkout_id: "chk_x", replacement_started_at: new Date().toISOString() }) }] });
    const r = await aplicarAcao(deps(aberta.client, okFetch()), "tok", { tipo: "quantidade", productId: ID_A, qty: 3 });
    expect(r).toEqual({ ok: false, error: "Há uma troca de cartão em andamento. Conclua o pagamento ou aguarde para mudar a quantidade." });
    expect(aberta.calls.some((c) => c.table === "retail_subscription_items")).toBe(false);

    const vencida = fakeSupabase({
      retail_subscriptions: [{ data: sub({ replacement_checkout_id: "chk_x", replacement_started_at: new Date(Date.now() - 3 * 3600_000).toISOString() }) }, { data: null }],
      retail_subscription_items: [{ data: [{ product_id: ID_A, qty: 2 }] }, { data: null }],
    });
    expect((await aplicarAcao(deps(vencida.client, okFetch()), "tok", { tipo: "quantidade", productId: ID_A, qty: 3 })).ok).toBe(true);
  });

  it("I3: a visão esconde a mudança de quantidade com uma troca aberta", async () => {
    const { client } = fakeSupabase({
      retail_subscriptions: [{ data: sub({ replacement_checkout_id: "chk_x", replacement_started_at: new Date().toISOString() }) }],
      retail_subscription_items: [{ data: [] }],
    });
    const r = await getProgramadaView(client, "tok", "2026-12-12");
    expect(r?.view).toMatchObject({ canChange: true, canChangeQty: false });
  });
});
