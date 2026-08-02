"use server";

import { getHubClient } from "@mypet/core/supabase";
import { getReviewInviteToken, createProductReview } from "@mypet/core/reviews-server";

export async function submitReview(
  token: string,
  input: { orderItemId: string; productId: string; rating: number; comment: string; photoUrl: string | null }
): Promise<{ error: string | null }> {
  const supabase = getHubClient();

  const invite = await getReviewInviteToken(supabase, token);
  if (!invite) {
    return { error: "Link de avaliação inválido ou expirado." };
  }

  const { data: order } = await supabase.from("orders").select("buyer_id").eq("id", invite.orderId).single();
  if (!order) {
    return { error: "Link de avaliação inválido ou expirado." };
  }

  return createProductReview(supabase, {
    orderId: invite.orderId,
    orderItemId: input.orderItemId,
    productId: input.productId,
    buyerId: order.buyer_id as string,
    rating: input.rating,
    comment: input.comment || null,
    photoUrl: input.photoUrl,
  });
}
