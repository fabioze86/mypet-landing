import { describe, it, expect, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getReviewInviteToken, getOrderItemsForReview, createProductReview } from "./reviews-server";

describe("getReviewInviteToken", () => {
  it("retorna o order_id quando o token existe e não expirou", async () => {
    const supabase = {
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        gt: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: { order_id: "order-1" }, error: null }),
      })),
    } as unknown as SupabaseClient;

    const result = await getReviewInviteToken(supabase, "tok-1");

    expect(supabase.from).toHaveBeenCalledWith("review_invite_tokens");
    expect(result).toEqual({ orderId: "order-1" });
  });

  it("retorna null quando o token não existe ou expirou", async () => {
    const supabase = {
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        gt: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      })),
    } as unknown as SupabaseClient;

    const result = await getReviewInviteToken(supabase, "tok-invalido");
    expect(result).toBeNull();
  });
});

describe("getOrderItemsForReview", () => {
  it("mapeia itens do pedido marcando os já avaliados", async () => {
    const supabase = {
      from: vi.fn((table: string) => {
        if (table === "order_items") {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            then: (resolve: (v: unknown) => void) =>
              resolve({
                data: [
                  { id: "item-1", product_id: "p1", product_name_snapshot: "Ração Premium 15kg" },
                  { id: "item-2", product_id: "p2", product_name_snapshot: "Areia Higiênica" },
                ],
                error: null,
              }),
          };
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          then: (resolve: (v: unknown) => void) => resolve({ data: [{ order_item_id: "item-1" }], error: null }),
        };
      }),
    } as unknown as SupabaseClient;

    const items = await getOrderItemsForReview(supabase, "order-1");

    expect(items).toEqual([
      { orderItemId: "item-1", productId: "p1", name: "Ração Premium 15kg", alreadyReviewed: true },
      { orderItemId: "item-2", productId: "p2", name: "Areia Higiênica", alreadyReviewed: false },
    ]);
  });
});

describe("createProductReview", () => {
  const input = {
    orderId: "order-1",
    orderItemId: "item-1",
    productId: "p1",
    buyerId: "buyer-1",
    rating: 5,
    comment: "Ótimo produto",
    photoUrl: null,
  };

  it("grava a avaliação com status pendente", async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const supabase = { from: vi.fn(() => ({ insert })) } as unknown as SupabaseClient;

    const result = await createProductReview(supabase, input);

    expect(supabase.from).toHaveBeenCalledWith("product_reviews");
    expect(insert).toHaveBeenCalledWith({
      order_id: "order-1",
      order_item_id: "item-1",
      product_id: "p1",
      buyer_id: "buyer-1",
      rating: 5,
      comment: "Ótimo produto",
      photo_url: null,
      status: "pendente",
    });
    expect(result).toEqual({ error: null });
  });

  it("retorna erro amigável quando o item já foi avaliado (constraint única)", async () => {
    const supabase = {
      from: vi.fn(() => ({
        insert: vi.fn().mockResolvedValue({ error: { message: "duplicate key value violates unique constraint" } }),
      })),
    } as unknown as SupabaseClient;

    const result = await createProductReview(supabase, input);
    expect(result).toEqual({ error: "Este item já foi avaliado." });
  });

  it("retorna erro genérico pra outras falhas", async () => {
    const supabase = {
      from: vi.fn(() => ({
        insert: vi.fn().mockResolvedValue({ error: { message: "conexão recusada" } }),
      })),
    } as unknown as SupabaseClient;

    const result = await createProductReview(supabase, input);
    expect(result).toEqual({ error: "Não foi possível registrar sua avaliação. Tente novamente em instantes." });
  });
});
