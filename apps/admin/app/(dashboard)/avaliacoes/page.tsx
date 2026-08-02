import { Suspense } from "react";
import { requireAdminSession } from "@/lib/auth";
import type { ReviewRow } from "@/lib/reviews";
import { approveReview, rejectReview } from "./actions";
import { ReviewModerationButtons } from "./review-moderation-buttons";

const STATUS_LABEL: Record<string, string> = {
  pendente: "Pendente",
  aprovado: "Aprovado",
  rejeitado: "Rejeitado",
};

async function AvaliacoesContent() {
  const { supabase } = await requireAdminSession();

  const { data, error } = await supabase
    .from("product_reviews")
    .select("id, rating, comment, photo_url, status, created_at, buyers(nome, empresa), order_items(product_name_snapshot)")
    .order("status", { ascending: true })
    .order("created_at", { ascending: false });

  const reviews = (data ?? []) as unknown as ReviewRow[];

  return (
    <div>
      <h1 className="mb-6 text-xl font-bold text-slate-800">Avaliações</h1>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Data</th>
              <th className="px-4 py-3">Produto</th>
              <th className="px-4 py-3">Comprador</th>
              <th className="px-4 py-3">Nota</th>
              <th className="px-4 py-3">Comentário</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {error && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-red-600">
                  Erro ao carregar avaliações: {error.message}
                </td>
              </tr>
            )}
            {reviews.map((review) => (
              <tr key={review.id}>
                <td className="px-4 py-3">{new Date(review.created_at).toLocaleDateString("pt-BR")}</td>
                <td className="px-4 py-3">{review.order_items?.product_name_snapshot}</td>
                <td className="px-4 py-3">
                  {review.buyers?.nome} — {review.buyers?.empresa}
                </td>
                <td className="px-4 py-3">{"★".repeat(review.rating)}</td>
                <td className="px-4 py-3 max-w-xs truncate">{review.comment}</td>
                <td className="px-4 py-3">{STATUS_LABEL[review.status] ?? review.status}</td>
                <td className="px-4 py-3">
                  {review.status === "pendente" && (
                    <ReviewModerationButtons reviewId={review.id} approveAction={approveReview} rejectAction={rejectReview} />
                  )}
                </td>
              </tr>
            ))}
            {reviews.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                  Nenhuma avaliação encontrada.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AvaliacoesPage() {
  return (
    <Suspense fallback={null}>
      <AvaliacoesContent />
    </Suspense>
  );
}
