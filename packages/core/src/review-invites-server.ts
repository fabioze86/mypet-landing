import type { SupabaseClient } from "@supabase/supabase-js";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export async function createReviewInviteToken(
  supabase: SupabaseClient,
  orderId: string
): Promise<{ token: string | null; error: string | null }> {
  const token = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + THIRTY_DAYS_MS).toISOString();

  const { data, error } = await supabase
    .from("review_invite_tokens")
    .insert({ order_id: orderId, token, expires_at: expiresAt })
    .select("token")
    .single();

  if (error || !data) {
    console.error("[review-invites] erro ao gerar token de convite:", error?.message);
    return { token: null, error: "Não foi possível gerar o convite de avaliação." };
  }

  return { token: data.token as string, error: null };
}
