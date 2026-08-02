import type { SupabaseClient } from "@supabase/supabase-js";

export async function getReviewInviteToken(
  supabase: SupabaseClient,
  token: string
): Promise<{ orderId: string } | null> {
  const { data, error } = await supabase
    .from("review_invite_tokens")
    .select("order_id")
    .eq("token", token)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();

  if (error || !data) return null;
  return { orderId: data.order_id as string };
}

export type OrderItemForReview = {
  orderItemId: string;
  productId: string;
  name: string;
  alreadyReviewed: boolean;
};

type RawOrderItemRow = {
  id: string;
  product_id: string;
  product_name_snapshot: string;
};

export async function getOrderItemsForReview(
  supabase: SupabaseClient,
  orderId: string
): Promise<OrderItemForReview[]> {
  const { data: items, error: itemsError } = await supabase
    .from("order_items")
    .select("id, product_id, product_name_snapshot")
    .eq("order_id", orderId);

  if (itemsError || !items) {
    console.error("[reviews] erro ao buscar itens do pedido:", itemsError?.message);
    return [];
  }

  const { data: reviewed, error: reviewedError } = await supabase
    .from("product_reviews")
    .select("order_item_id")
    .eq("order_id", orderId);

  if (reviewedError) {
    console.error("[reviews] erro ao buscar avaliações existentes:", reviewedError.message);
  }

  const reviewedIds = new Set(((reviewed ?? []) as { order_item_id: string }[]).map((r) => r.order_item_id));

  return (items as RawOrderItemRow[]).map((item) => ({
    orderItemId: item.id,
    productId: item.product_id,
    name: item.product_name_snapshot,
    alreadyReviewed: reviewedIds.has(item.id),
  }));
}

export async function createProductReview(
  supabase: SupabaseClient,
  input: {
    orderId: string;
    orderItemId: string;
    productId: string;
    buyerId: string;
    rating: number;
    comment: string | null;
    photoUrl: string | null;
  }
): Promise<{ error: string | null }> {
  const { error } = await supabase.from("product_reviews").insert({
    order_id: input.orderId,
    order_item_id: input.orderItemId,
    product_id: input.productId,
    buyer_id: input.buyerId,
    rating: input.rating,
    comment: input.comment,
    photo_url: input.photoUrl,
    status: "pendente",
  });

  if (error) {
    if (error.message.includes("duplicate key")) {
      return { error: "Este item já foi avaliado." };
    }
    console.error("[reviews] erro ao gravar avaliação:", error.message);
    return { error: "Não foi possível registrar sua avaliação. Tente novamente em instantes." };
  }

  return { error: null };
}
