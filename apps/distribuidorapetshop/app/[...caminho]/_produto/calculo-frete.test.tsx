import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("../../checkout/actions", () => ({
  cotarFrete: vi.fn(async () => ({
    ok: true,
    options: [{ serviceId: 1, company: "Correios", name: "PAC", price: 20, deliveryDays: 5 }],
  })),
}));
import { CalculoFrete } from "./calculo-frete";

describe("CalculoFrete", () => {
  it("limpa as opções quando a variação ou a quantidade muda", async () => {
    const { rerender } = render(<CalculoFrete id="a" qtd={1} />);
    fireEvent.change(screen.getByLabelText("Calcular frete e prazo"), { target: { value: "01001000" } });
    fireEvent.click(screen.getByRole("button", { name: "Calcular" }));
    await waitFor(() => expect(screen.getByText(/Correios PAC/)).toBeInTheDocument());
    rerender(<CalculoFrete id="a" qtd={2} />);
    await waitFor(() => expect(screen.queryByText(/Correios PAC/)).toBeNull());
  });
});
