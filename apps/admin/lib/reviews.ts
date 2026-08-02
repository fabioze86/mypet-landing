export const REVIEW_STATUSES = ["pendente", "aprovado", "rejeitado"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export type ReviewRow = {
  id: string;
  rating: number;
  comment: string | null;
  photo_url: string | null;
  status: ReviewStatus;
  created_at: string;
  buyers: { nome: string; empresa: string } | null;
  order_items: { product_name_snapshot: string } | null;
};
