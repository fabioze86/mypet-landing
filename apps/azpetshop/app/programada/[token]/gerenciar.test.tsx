import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ProgramadaView } from "@mypet/core/retail-programada-manage";

vi.mock("./actions", () => ({ acaoProgramada: vi.fn(), novoCartao: vi.fn() }));

import { Gerenciar } from "./gerenciar";

const view = (over: Partial<ProgramadaView> = {}): ProgramadaView => ({
  status: "ativa", intervalWeeks: 4, nextChargeDate: "2027-01-09", customerName: "Maria", entregas: 1,
  items: [{ productId: "p1", name: "Areia", qty: 2 }], canChange: true, canChangeQty: true, canResume: false, ...over,
});

describe("Gerenciar", () => {
  it("I1: antes do 1º pagamento confirmado não oferece pular, adiar nem trocar o cartão", () => {
    render(<Gerenciar token="tok" view={view({ entregas: 0, canChange: false, canChangeQty: false })} intervals={[2, 4, 6, 8]} />);
    expect(screen.getByText(/primeira entrega ainda está sendo confirmada/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pular a próxima" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Trocar o cartão" })).toBeNull();
    expect(screen.getByRole("button", { name: "Cancelar compra programada" })).toBeInTheDocument();
  });

  it("com a 1ª entrega paga oferece as ações", () => {
    render(<Gerenciar token="tok" view={view()} intervals={[2, 4, 6, 8]} />);
    expect(screen.getByRole("button", { name: "Pular a próxima" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Trocar o cartão" })).toBeInTheDocument();
    expect(screen.queryByText(/primeira entrega ainda está sendo confirmada/)).toBeNull();
  });
});
