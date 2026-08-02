import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createReviewInviteToken, sendReviewInviteEmail } from "./review-invites-server";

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

describe("sendReviewInviteEmail", () => {
  beforeEach(() => {
    process.env.RESEND_API_KEY = "re_test_123";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.RESEND_API_KEY;
  });

  it("chama a API do Resend com o link de avaliação correto", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: "email-1" }) });
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendReviewInviteEmail({ to: "lojista@example.com", token: "tok-1", domain: "mypetbrasil.com.br" });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ Authorization: "Bearer re_test_123" }),
      }),
    );
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(body.to).toEqual(["lojista@example.com"]);
    expect(body.html).toContain("https://mypetbrasil.com.br/avaliar/tok-1");
    expect(result).toEqual({ error: null });
  });

  it("retorna erro quando falta RESEND_API_KEY", async () => {
    delete process.env.RESEND_API_KEY;
    const result = await sendReviewInviteEmail({ to: "lojista@example.com", token: "tok-1", domain: "mypetbrasil.com.br" });
    expect(result).toEqual({ error: expect.stringContaining("RESEND_API_KEY") });
  });

  it("retorna erro genérico quando a API do Resend falha", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, json: async () => ({ message: "invalid" }) }));
    const result = await sendReviewInviteEmail({ to: "lojista@example.com", token: "tok-1", domain: "mypetbrasil.com.br" });
    expect(result).toEqual({ error: "Não foi possível enviar o convite de avaliação." });
  });
});
