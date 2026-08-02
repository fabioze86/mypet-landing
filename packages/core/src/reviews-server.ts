import type { SupabaseClient } from "@supabase/supabase-js";
import { getHubClient } from "./supabase";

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

export type ApprovedReview = {
  id: string;
  rating: number;
  comment: string | null;
  photoUrl: string | null;
  createdAt: string;
};

export type ProductReviewsSummary = {
  averageRating: number;
  count: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
  reviews: ApprovedReview[];
};

type RawReviewRow = {
  id: string;
  rating: number;
  comment: string | null;
  photo_url: string | null;
  created_at: string;
};

export async function getProductReviews(productId: string): Promise<ProductReviewsSummary> {
  const supabase = getHubClient();
  const { data, error } = await supabase
    .from("product_reviews")
    .select("id, rating, comment, photo_url, created_at")
    .eq("product_id", productId)
    .eq("status", "aprovado")
    .order("created_at", { ascending: false });

  const empty: ProductReviewsSummary = {
    averageRating: 0,
    count: 0,
    distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    reviews: [],
  };

  if (error || !data) {
    if (error) console.error("[reviews] erro ao buscar avaliações do produto:", error.message);
    return empty;
  }

  const rows = data as RawReviewRow[];
  if (rows.length === 0) return empty;

  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;
  for (const row of rows) {
    distribution[row.rating as 1 | 2 | 3 | 4 | 5] += 1;
    sum += row.rating;
  }

  return {
    averageRating: Math.round((sum / rows.length) * 10) / 10,
    count: rows.length,
    distribution,
    reviews: rows.map((row) => ({
      id: row.id,
      rating: row.rating,
      comment: row.comment,
      photoUrl: row.photo_url,
      createdAt: row.created_at,
    })),
  };
}
