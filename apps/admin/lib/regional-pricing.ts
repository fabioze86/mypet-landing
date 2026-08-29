import { z } from "zod";
import { formatRegion, UFS, type RegionalArea, type Uf } from "@mypet/core/pricing";

export const ADMIN_CHANNEL = "mypetbrasil";

const surchargePctSchema = z
  .union([z.number(), z.string().trim().min(1)])
  .transform((value) => Number(value))
  .pipe(z.number().finite().min(0));

export const defaultRuleSchema = z.object({ surchargePct: surchargePctSchema });

export const exceptionRuleSchema = defaultRuleSchema.extend({
  uf: z.enum(UFS),
  area: z.enum(["capital", "interior"]),
});

export function duplicateRuleMessage(uf: Uf, area: RegionalArea): string {
  return `Já existe exceção para ${formatRegion({ uf, area }).replace("—", "–")}`;
}
