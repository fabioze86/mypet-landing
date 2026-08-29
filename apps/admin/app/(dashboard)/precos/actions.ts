"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth";
import {
  ADMIN_CHANNEL,
  defaultRuleSchema,
  duplicateRuleMessage,
  exceptionRuleSchema,
} from "@/lib/regional-pricing";

const ruleIdSchema = z.object({ id: z.string().uuid() });

export type RegionalPricingFormState = { error?: string } | undefined;

function validationMessage(issues: { message: string }[]): string {
  return issues[0]?.message ?? "Dados inválidos.";
}

export async function updateDefaultRule(formData: FormData): Promise<RegionalPricingFormState> {
  const { supabase } = await requireAdminSession();
  const parsed = defaultRuleSchema.safeParse({ surchargePct: formData.get("surchargePct") });

  if (!parsed.success) return { error: validationMessage(parsed.error.issues) };

  const { error } = await supabase
    .from("regional_price_rules")
    .update({ surcharge_pct: parsed.data.surchargePct, updated_at: new Date().toISOString() })
    .eq("channel", ADMIN_CHANNEL)
    .is("uf", null)
    .is("area", null);

  if (error) {
    console.error("[admin/precos] erro ao salvar regra padrão:", error.message);
    return { error: "Não foi possível salvar o acréscimo padrão." };
  }

  updateTag("regional-pricing");
  return undefined;
}

export async function createRule(
  _state: RegionalPricingFormState,
  formData: FormData,
): Promise<RegionalPricingFormState> {
  const { supabase } = await requireAdminSession();
  const parsed = exceptionRuleSchema.safeParse({
    uf: formData.get("uf"),
    area: formData.get("area"),
    surchargePct: formData.get("surchargePct"),
  });

  if (!parsed.success) return { error: validationMessage(parsed.error.issues) };

  const { error } = await supabase.from("regional_price_rules").insert({
    channel: ADMIN_CHANNEL,
    uf: parsed.data.uf,
    area: parsed.data.area,
    surcharge_pct: parsed.data.surchargePct,
  });

  if (error) {
    if (error.code === "23505") return { error: duplicateRuleMessage(parsed.data.uf, parsed.data.area) };
    console.error("[admin/precos] erro ao criar exceção:", error.message);
    return { error: "Não foi possível salvar a exceção." };
  }

  updateTag("regional-pricing");
  return undefined;
}

export async function updateRule(
  _state: RegionalPricingFormState,
  formData: FormData,
): Promise<RegionalPricingFormState> {
  const { supabase } = await requireAdminSession();
  const parsed = exceptionRuleSchema.extend({ id: z.string().uuid() }).safeParse({
    id: formData.get("id"),
    uf: formData.get("uf"),
    area: formData.get("area"),
    surchargePct: formData.get("surchargePct"),
  });

  if (!parsed.success) return { error: validationMessage(parsed.error.issues) };

  const { error } = await supabase
    .from("regional_price_rules")
    .update({
      uf: parsed.data.uf,
      area: parsed.data.area,
      surcharge_pct: parsed.data.surchargePct,
      updated_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.id)
    .eq("channel", ADMIN_CHANNEL);

  if (error) {
    if (error.code === "23505") return { error: duplicateRuleMessage(parsed.data.uf, parsed.data.area) };
    console.error("[admin/precos] erro ao atualizar exceção:", error.message);
    return { error: "Não foi possível salvar a exceção." };
  }

  updateTag("regional-pricing");
  return undefined;
}

export async function deleteRule(formData: FormData): Promise<void> {
  const { supabase } = await requireAdminSession();
  const parsed = ruleIdSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) return;

  const { error } = await supabase
    .from("regional_price_rules")
    .delete()
    .eq("id", parsed.data.id)
    .eq("channel", ADMIN_CHANNEL);

  if (error) {
    console.error("[admin/precos] erro ao excluir exceção:", error.message);
    return;
  }

  updateTag("regional-pricing");
}
