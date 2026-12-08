import { beforeEach, describe, expect, it, vi } from "vitest";

const quoteCheckout = vi.fn();
const startCheckout = vi.fn();
vi.mock("@mypet/core/retail-checkout-server", () => ({
  quoteCheckout: (...a: unknown[]) => quoteCheckout(...a),
  startCheckout: (...a: unknown[]) => startCheckout(...a),
}));
let online = true;
vi.mock("@mypet/core/features", async (orig) => ({
  ...(await orig<typeof import("@mypet/core/features")>()),
  checkoutOptions: () => ({ online, whatsapp: true }),
}));
vi.mock("@mypet/core/supabase", () => ({ getHubServiceClient: () => ({}) }));
vi.mock("@/lib/checkout-env", () => ({
  checkoutEnv: () => ({ asaas: {}, melhorEnvio: {}, siteUrl: "https://loja.test", equipeEmail: "e@x.com" }),
}));

import { cotarFrete, iniciarPagamento } from "./actions";

const ID = "11111111-1111-4111-8111-111111111111";
const pedido = (doc: string) => ({
  items: [{ id: ID, qty: 1 }],
  customer: { nome: "Pet Shop Bicho Feliz", cpf: doc, email: "compras@bicho.com.br", whatsapp: "11988887777" },
  address: { cep: "01001000", logradouro: "Rua A", numero: "1", complemento: "", bairro: "Sé", cidade: "São Paulo", uf: "SP" },
  shippingServiceId: 1,
});

beforeEach(() => {
  quoteCheckout.mockReset();
  startCheckout.mockReset();
  online = true;
});

describe("checkout da Distribuidora", () => {
  it("cota no canal distribuidora cobrando a promoção, com regra de 3x", async () => {
    quoteCheckout.mockResolvedValue({ ok: true, subtotal: 10, options: [] });
    await cotarFrete({ items: [{ id: ID, qty: 1 }], cep: "01001-000" });
    expect(quoteCheckout.mock.calls[0][0]).toMatchObject({
      channel: "distribuidora",
      usePromoPrice: true,
      installments: { max: 3, minInstallment: 40 },
      siteUrl: "https://loja.test",
    });
    expect(quoteCheckout.mock.calls[0][1]).toEqual({ items: [{ id: ID, qty: 1 }], cep: "01001000" });
  });

  it("aceita CNPJ no pagamento", async () => {
    startCheckout.mockResolvedValue({ ok: true, orderId: "o1", paymentUrl: "https://asaas.test/c/1" });
    expect(await iniciarPagamento(pedido("11.222.333/0001-81"))).toEqual({ ok: true, paymentUrl: "https://asaas.test/c/1" });
    expect(startCheckout.mock.calls[0][1].customer.cpf).toBe("11222333000181");
  });

  it("documento inválido não cria pedido", async () => {
    expect(await iniciarPagamento(pedido("123"))).toEqual({ ok: false, error: "Informe um CPF ou CNPJ válido." });
    expect(startCheckout).not.toHaveBeenCalled();
  });

  it("checkout online desligado recusa sem chamar o servidor", async () => {
    online = false;
    const msg = "Pagamento indisponível no momento. Tente novamente mais tarde.";
    expect(await cotarFrete({ items: [{ id: ID, qty: 1 }], cep: "01001000" })).toEqual({ ok: false, error: msg });
    expect(await iniciarPagamento(pedido("52998224725"))).toEqual({ ok: false, error: msg });
    expect(quoteCheckout).not.toHaveBeenCalled();
    expect(startCheckout).not.toHaveBeenCalled();
  });
});
