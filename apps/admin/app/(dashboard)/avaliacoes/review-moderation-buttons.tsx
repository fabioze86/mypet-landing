"use client";

export function ReviewModerationButtons({
  reviewId,
  approveAction,
  rejectAction,
}: {
  reviewId: string;
  approveAction: (formData: FormData) => void;
  rejectAction: (formData: FormData) => void;
}) {
  return (
    <div className="flex gap-2">
      <form action={approveAction}>
        <input type="hidden" name="id" value={reviewId} />
        <button type="submit" className="rounded-lg bg-green-600 px-3 py-1 text-xs font-semibold text-white hover:bg-green-700">
          Aprovar
        </button>
      </form>
      <form action={rejectAction}>
        <input type="hidden" name="id" value={reviewId} />
        <button type="submit" className="rounded-lg bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-700">
          Rejeitar
        </button>
      </form>
    </div>
  );
}
