import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./actions", () => ({ finalizeQuote: vi.fn() }));

import { CartProvider } from "@mypet/core/components/cart-provider";
import type { ProgramadaConfig } from "@mypet/core/retail-programada";
import { CotacaoContent } from "./cotacao-content";
import { clientConfig } from "@/client.config";

const CART_KEY = "mypet_cart";
const shampoo = { id: "a", name: "Shampoo", sku: "S", brand: null, img: "/s.jpg", qty: 1, unitPrice: 25 };

function renderCotacao(
  cart: { items: unknown[] } = { items: [shampoo] },
  checkout: { online: boolean; whatsapp: boolean } = { online: true, whatsapp: true },
  programada: ProgramadaConfig | null = null,
) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  return render(
    <CartProvider storageKey={CART_KEY}>
      <CotacaoContent palette={clientConfig.palette} checkout={checkout} programada={programada} />
    </CartProvider>,
  );
}

beforeEach(() => localStorage.clear());
afterEach(() => cleanup());

describe("CotacaoContent — modos de finalização", () => {
  it("ambos: mostra Pagar agora e o formulário do WhatsApp", () => {
    renderCotacao(undefined, { online: true, whatsapp: true });
    expect(screen.getByRole("link", { name: "Pagar agora" })).toHaveAttribute("href", "/checkout");
    expect(screen.getByRole("button", { name: /WhatsApp/ })).toBeInTheDocument();
  });

  it("whatsapp: sem Pagar agora", () => {
    renderCotacao(undefined, { online: false, whatsapp: true });
    expect(screen.queryByRole("link", { name: "Pagar agora" })).toBeNull();
  });

  it("online: sem formulário do WhatsApp", () => {
    renderCotacao(undefined, { online: true, whatsapp: false });
    expect(screen.getByRole("link", { name: "Pagar agora" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /WhatsApp/ })).toBeNull();
  });
});

describe("compra programada no carrinho", () => {
  const cfg = { firstOrderPct: 0.35, firstOrderCap: 50, recurringPct: 0.05, intervalsWeeks: [2, 4, 6, 8], defaultWeeks: 4 };
  const item = { id: "11111111-1111-4111-8111-111111111111", name: "Areia", sku: "1", brand: null, img: "/a.png", qty: 1, unitPrice: 100, programavel: true };

  it("linha programável mostra o seletor e troca para programada", () => {
    renderCotacao({ items: [item] }, { online: true, whatsapp: true }, cfg);
    const select = screen.getByRole("combobox", { name: /Entrega de Areia/ });
    expect(select).toHaveValue("unica");
    fireEvent.change(select, { target: { value: "4" } });
    expect(screen.getByText(/35% de desconto no 1º pedido/)).toBeInTheDocument();
    expect(screen.getByText(/Pagamento no cartão de crédito/)).toBeInTheDocument();
  });

  it("com item programado, esconde o pedido pelo WhatsApp e explica", () => {
    renderCotacao({ items: [{ ...item, programada: { weeks: 4 } }] }, { online: true, whatsapp: true }, cfg);
    expect(screen.queryByRole("button", { name: /Enviar pedido pelo WhatsApp/ })).toBeNull();
    expect(screen.getByText(/Para finalizar pelo WhatsApp, troque os itens para compra única/)).toBeInTheDocument();
  });

  it("sem checkout online, não mostra seletor", () => {
    renderCotacao({ items: [item] }, { online: false, whatsapp: true }, cfg);
    expect(screen.queryByRole("combobox", { name: /Entrega de Areia/ })).toBeNull();
  });
});
