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

export async function sendReviewInviteEmail(input: {
  to: string;
  token: string;
  domain: string;
}): Promise<{ error: string | null }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { error: "Envio de e-mail não está configurado (RESEND_API_KEY)." };
  }

  const link = `https://${input.domain}/avaliar/${input.token}`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: `Avaliações <avaliacoes@${input.domain}>`,
      to: [input.to],
      subject: "Como foi sua compra? Avalie os produtos",
      html: `<p>Seu pedido foi entregue! Conte pra gente como foram os produtos:</p><p><a href="${link}">${link}</a></p>`,
    }),
  });

  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    console.error("[review-invites] erro ao enviar e-mail:", JSON.stringify(json));
    return { error: "Não foi possível enviar o convite de avaliação." };
  }

  return { error: null };
}
