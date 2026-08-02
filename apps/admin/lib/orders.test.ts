import { describe, it, expect } from "vitest";
import { ORDER_STATUSES, shouldSendReviewInvite } from "./orders";

describe("ORDER_STATUSES", () => {
  it("contém os quatro status esperados, na ordem do fluxo", () => {
    expect(ORDER_STATUSES).toEqual(["pendente", "confirmado", "entregue", "cancelado"]);
  });
});

describe("shouldSendReviewInvite", () => {
  it("dispara convite quando o status muda para entregue", () => {
    expect(shouldSendReviewInvite("confirmado", "entregue")).toBe(true);
  });

  it("não dispara se já estava entregue", () => {
    expect(shouldSendReviewInvite("entregue", "entregue")).toBe(false);
  });

  it("não dispara para outras transições", () => {
    expect(shouldSendReviewInvite("pendente", "confirmado")).toBe(false);
    expect(shouldSendReviewInvite("entregue", "cancelado")).toBe(false);
  });
});
