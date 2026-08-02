"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireAdminSession } from "@/lib/auth";

const ModerateSchema = z.object({
  id: z.string().uuid(),
});

export async function approveReview(formData: FormData): Promise<void> {
  const { supabase } = await requireAdminSession();
  const parsed = ModerateSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) return;

  const { error } = await supabase
    .from("product_reviews")
    .update({ status: "aprovado", moderated_at: new Date().toISOString() })
    .eq("id", parsed.data.id);

  if (error) {
    console.error("[admin/avaliacoes] erro ao aprovar avaliação:", error.message);
    return;
  }

  revalidatePath("/avaliacoes");
}

export async function rejectReview(formData: FormData): Promise<void> {
  const { supabase } = await requireAdminSession();
  const parsed = ModerateSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) return;

  const { error } = await supabase
    .from("product_reviews")
    .update({ status: "rejeitado", moderated_at: new Date().toISOString() })
    .eq("id", parsed.data.id);

  if (error) {
    console.error("[admin/avaliacoes] erro ao rejeitar avaliação:", error.message);
    return;
  }

  revalidatePath("/avaliacoes");
}
