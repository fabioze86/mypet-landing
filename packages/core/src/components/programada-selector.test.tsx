// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ClientConfigProvider } from "../theme";
import { testClientConfig } from "../test-utils/client-config";
import { CartProvider } from "./cart-provider";
import { ProgramadaSelector } from "./programada-selector";

const cfg = { firstOrderPct: 0.35, firstOrderCap: 50, recurringPct: 0.05, intervalsWeeks: [2, 4, 6, 8], defaultWeeks: 4 };
const product = { id: "a", name: "Areia", sku: "1", brand: null, img: "/a.png", unitPrice: 100 };

function renderSelector() {
  return render(
    <ClientConfigProvider config={testClientConfig}>
      <CartProvider storageKey="teste_carrinho">
        <ProgramadaSelector product={product} unitPrice={100} cfg={cfg} />
      </CartProvider>
    </ClientConfigProvider>,
  );
}

const carrinho = () => JSON.parse(localStorage.getItem("teste_carrinho") ?? '{"items":[]}');

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("ProgramadaSelector", () => {
  it("vem com a compra programada marcada, mostra os dois preços e o intervalo padrão", () => {
    renderSelector();
    expect(screen.getByLabelText(/Compra programada/)).toBeChecked();
    expect(screen.getByText(/R\$\s*65,00/)).toBeInTheDocument();
    expect(screen.getByText(/R\$\s*95,00/)).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /Intervalo/ })).toHaveValue("4");
    expect(screen.getByText(/Sem fidelidade/)).toBeInTheDocument();
  });

  it("adiciona como programada no intervalo escolhido", () => {
    renderSelector();
    fireEvent.change(screen.getByRole("combobox", { name: /Intervalo/ }), { target: { value: "6" } });
    fireEvent.click(screen.getByRole("button", { name: /Adicionar ao carrinho/ }));
    expect(carrinho().items[0]).toMatchObject({ id: "a", qty: 1, programavel: true, programada: { weeks: 6 } });
  });

  it("compra única adiciona sem programada", () => {
    renderSelector();
    fireEvent.click(screen.getByLabelText(/Compra única/));
    fireEvent.click(screen.getByRole("button", { name: /Adicionar ao carrinho/ }));
    expect(carrinho().items[0].programada).toBeUndefined();
    expect(carrinho().items[0].programavel).toBe(true);
  });
});
