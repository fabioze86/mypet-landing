import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const cotarProgramada = vi.fn();
vi.mock("./actions", () => ({
  cotarFrete: vi.fn(),
  iniciarPagamento: vi.fn(),
  cotarProgramada: (...a: unknown[]) => cotarProgramada(...a),
  iniciarProgramada: vi.fn(),
}));
const ID = "11111111-1111-4111-8111-111111111111";
const cart = { items: [{ id: ID, name: "Areia", sku: "A", brand: null, img: "/a.jpg", qty: 2, unitPrice: 50, programavel: true, programada: { weeks: 4 } }] };
vi.mock("@mypet/core/components/cart-provider", () => ({ useCart: () => ({ cart, clear: vi.fn() }) }));

import { CheckoutForm } from "./checkout-form";

const opcoes = [{ serviceId: 1, name: "PAC", company: "Correios", price: 20, deliveryDays: 7 }];

beforeEach(() => {
  cotarProgramada.mockReset();
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ erro: true }))));
});

describe("CheckoutForm (compra programada)", () => {
  it("T8: recota o desconto quando um CPF válido é digitado depois do frete (CPF que já usou: 5%)", async () => {
    cotarProgramada
      .mockResolvedValueOnce({ ok: true, subtotal: 100, discount: 35, firstOrder: true, options: opcoes })
      .mockResolvedValueOnce({ ok: true, subtotal: 100, discount: 5, firstOrder: false, options: opcoes });
    render(<CheckoutForm />);
    fireEvent.change(screen.getByLabelText("CEP"), { target: { value: "01001000" } });
    fireEvent.click(screen.getByRole("button", { name: "Calcular frete" }));
    await waitFor(() => expect(screen.getByText("Desconto compra programada").parentElement).toHaveTextContent("35,00"));

    // CPF incompleto não recota
    fireEvent.change(screen.getByLabelText("CPF"), { target: { value: "529.982" } });
    expect(cotarProgramada).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByLabelText("CPF"), { target: { value: "529.982.247-25" } });
    await waitFor(() => expect(screen.getByText("Desconto compra programada").parentElement).toHaveTextContent("5,00"));
    expect(cotarProgramada).toHaveBeenCalledTimes(2);
    expect(cotarProgramada.mock.calls[1][0]).toMatchObject({ cep: "01001000", programadaIds: [ID], cpf: "52998224725" });

    // O mesmo CPF de novo não recota
    fireEvent.change(screen.getByLabelText("CPF"), { target: { value: "52998224725" } });
    expect(cotarProgramada).toHaveBeenCalledTimes(2);
  });

  it("T8: sem frete calculado, digitar o CPF não recota (a cotação do frete já leva o CPF)", async () => {
    render(<CheckoutForm />);
    fireEvent.change(screen.getByLabelText("CPF"), { target: { value: "529.982.247-25" } });
    expect(cotarProgramada).not.toHaveBeenCalled();
  });
});
