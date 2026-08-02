"use client";

import { useState } from "react";
import { useClientConfig } from "../theme";
import { uploadImageToCloudflare } from "../cloudflare-images";
import type { OrderItemForReview } from "../reviews-server";

type SubmitResult = { error: string | null };

export function ReviewForm({
  items,
  submitReview,
}: {
  items: OrderItemForReview[];
  submitReview: (input: {
    orderItemId: string;
    productId: string;
    rating: number;
    comment: string;
    photoUrl: string | null;
  }) => Promise<SubmitResult>;
}) {
  const { palette } = useClientConfig();
  const [submittedIds, setSubmittedIds] = useState<Set<string>>(new Set());

  const pending = items.filter((item) => !item.alreadyReviewed && !submittedIds.has(item.orderItemId));
  const done = items.filter((item) => item.alreadyReviewed || submittedIds.has(item.orderItemId));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      {pending.map((item) => (
        <ReviewItemForm
          key={item.orderItemId}
          item={item}
          submitReview={submitReview}
          onSubmitted={() => setSubmittedIds((prev) => new Set(prev).add(item.orderItemId))}
        />
      ))}
      {done.length > 0 && (
        <div>
          <h2 style={{ fontSize: 16, fontWeight: 800, color: palette.navy, marginBottom: 8 }}>Já avaliados</h2>
          <ul style={{ listStyle: "none" }}>
            {done.map((item) => (
              <li key={item.orderItemId} style={{ fontSize: 14, color: palette.gray600, marginBottom: 4 }}>
                {item.name}
              </li>
            ))}
          </ul>
        </div>
      )}
      {pending.length === 0 && done.length === 0 && (
        <p style={{ fontSize: 14, color: palette.gray600 }}>Este pedido não tem itens para avaliar.</p>
      )}
    </div>
  );
}

function ReviewItemForm({
  item,
  submitReview,
  onSubmitted,
}: {
  item: OrderItemForReview;
  submitReview: (input: {
    orderItemId: string;
    productId: string;
    rating: number;
    comment: string;
    photoUrl: string | null;
  }) => Promise<SubmitResult>;
  onSubmitted: () => void;
}) {
  const { palette } = useClientConfig();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (rating === 0) {
      setError("Selecione uma nota de 1 a 5.");
      return;
    }
    setSubmitting(true);
    setError("");

    let photoUrl: string | null = null;
    if (photo) {
      const uploadResult = await uploadImageToCloudflare(photo);
      if ("error" in uploadResult) {
        setError(uploadResult.error);
        setSubmitting(false);
        return;
      }
      photoUrl = uploadResult.url;
    }

    const result = await submitReview({
      orderItemId: item.orderItemId,
      productId: item.productId,
      rating,
      comment,
      photoUrl,
    });

    if (result.error) {
      setError(result.error);
      setSubmitting(false);
      return;
    }

    onSubmitted();
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{ border: `1px solid ${palette.gray200}`, borderRadius: 16, padding: 20 }}
    >
      <h3 style={{ fontSize: 16, fontWeight: 800, color: palette.navy, marginBottom: 12 }}>{item.name}</h3>

      <div style={{ display: "flex", gap: 4, marginBottom: 12 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setRating(n)}
            aria-label={`${n} estrela${n > 1 ? "s" : ""}`}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              fontSize: 24,
              color: n <= rating ? palette.pink : palette.gray200,
            }}
          >
            ★
          </button>
        ))}
      </div>

      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Conte como foi sua experiência com este produto (opcional)"
        rows={3}
        style={{
          width: "100%",
          padding: 12,
          border: `1.5px solid ${palette.gray200}`,
          borderRadius: 10,
          fontSize: 14,
          marginBottom: 12,
          fontFamily: "inherit",
        }}
      />

      <input
        type="file"
        accept="image/*"
        onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
        style={{ marginBottom: 12, fontSize: 13 }}
      />

      {error && <p style={{ color: palette.orange, fontSize: 13, marginBottom: 8 }}>{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        style={{
          background: palette.pink,
          color: palette.white,
          border: "none",
          borderRadius: 10,
          padding: "10px 20px",
          fontWeight: 800,
          fontSize: 14,
          cursor: submitting ? "default" : "pointer",
          opacity: submitting ? 0.6 : 1,
        }}
      >
        {submitting ? "Enviando..." : "Enviar avaliação"}
      </button>
    </form>
  );
}
