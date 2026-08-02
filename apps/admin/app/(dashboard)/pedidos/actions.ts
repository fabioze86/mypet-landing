"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireAdminSession } from "@/lib/auth";
import { ORDER_STATUSES, shouldSendReviewInvite } from "@/lib/orders";
import { createReviewInviteToken, sendReviewInviteEmail } from "@mypet/core/review-invites-server";
import { channelDomain, isChannel } from "@mypet/core/channels";

const UpdateStatusSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(ORDER_STATUSES),
});

export async function updateOrderStatus(formData: FormData): Promise<void> {
  const { supabase } = await requireAdminSession();
  const parsed = UpdateStatusSchema.safeParse({
    id: formData.get("id"),
    status: formData.get("status"),
  });

  if (!parsed.success) return;

  const { data: current } = await supabase
    .from("orders")
    .select("status, channel, buyers(email)")
    .eq("id", parsed.data.id)
    .single();

  const { error } = await supabase
    .from("orders")
    .update({ status: parsed.data.status, updated_at: new Date().toISOString() })
    .eq("id", parsed.data.id);

  if (error) {
    console.error("[admin/pedidos] erro ao atualizar status:", error.message);
    return;
  }

  if (current && shouldSendReviewInvite(current.status, parsed.data.status) && isChannel(current.channel)) {
    const buyerEmail = (current.buyers as unknown as { email: string } | null)?.email;
    if (buyerEmail) {
      const { token, error: tokenError } = await createReviewInviteToken(supabase, parsed.data.id);
      if (tokenError) {
        console.error("[admin/pedidos] erro ao gerar convite de avaliação:", tokenError);
      } else if (token) {
        const { error: emailError } = await sendReviewInviteEmail({
          to: buyerEmail,
          token,
          domain: channelDomain(current.channel),
        });
        if (emailError) {
          console.error("[admin/pedidos] erro ao enviar convite de avaliação:", emailError);
        }
      }
    }
  }

  revalidatePath("/pedidos");
}
