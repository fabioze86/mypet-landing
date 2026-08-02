import { describe, it, expect, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createReviewInviteToken } from "./review-invites-server";

describe("createReviewInviteToken", () => {
  it("gera um token, grava com expiração de 30 dias e retorna o token", async () => {
    const insert = vi.fn().mockReturnThis();
    const select = vi.fn().mockReturnThis();
    const single = vi.fn().mockResolvedValue({ data: { token: "abc123" }, error: null });

    const supabase = {
      from: vi.fn(() => ({ insert, select, single })),
    } as unknown as SupabaseClient;

    const result = await createReviewInviteToken(supabase, "order-1");

    expect(supabase.from).toHaveBeenCalledWith("review_invite_tokens");
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        order_id: "order-1",
        token: expect.any(String),
        expires_at: expect.any(String),
      }),
    );
    expect(result).toEqual({ token: "abc123", error: null });
  });

  it("retorna erro genérico quando a gravação falha", async () => {
    const supabase = {
      from: vi.fn(() => ({
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null, error: { message: "conexão recusada" } }),
      })),
    } as unknown as SupabaseClient;

    const result = await createReviewInviteToken(supabase, "order-1");
    expect(result).toEqual({ token: null, error: "Não foi possível gerar o convite de avaliação." });
  });
});
