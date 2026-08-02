import { getProductReviews } from "../reviews-server";

export async function ProductReviews({ productId }: { productId: string }) {
  const summary = await getProductReviews(productId);

  if (summary.count === 0) return null;

  return (
    <div style={{ marginTop: 32 }}>
      <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 12 }}>
        Avaliações ({summary.count})
      </h2>

      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
        <span style={{ fontSize: 28, fontWeight: 900 }}>{summary.averageRating.toFixed(1)}</span>
        <span style={{ fontSize: 18 }}>{"★".repeat(Math.round(summary.averageRating))}</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 24 }}>
        {([5, 4, 3, 2, 1] as const).map((n) => {
          const pct = Math.round((summary.distribution[n] / summary.count) * 100);
          return (
            <div key={n} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
              <span style={{ width: 32 }}>{n}★</span>
              <div style={{ flex: 1, background: "#eee", borderRadius: 4, height: 8 }}>
                <div style={{ width: `${pct}%`, background: "#f0c419", borderRadius: 4, height: 8 }} />
              </div>
              <span style={{ width: 36, textAlign: "right", color: "#666" }}>{pct}%</span>
            </div>
          );
        })}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {summary.reviews.map((review) => (
          <div key={review.id} style={{ borderTop: "1px solid #eee", paddingTop: 12 }}>
            <div style={{ fontSize: 14, marginBottom: 4 }}>{"★".repeat(review.rating)}</div>
            {review.comment && <p style={{ fontSize: 14, color: "#333", marginBottom: 8 }}>{review.comment}</p>}
            {review.photoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={review.photoUrl} alt="Foto do produto enviada na avaliação" style={{ maxWidth: 160, borderRadius: 8 }} />
            )}
            <div style={{ fontSize: 12, color: "#999", marginTop: 4 }}>
              {new Date(review.createdAt).toLocaleDateString("pt-BR")}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
