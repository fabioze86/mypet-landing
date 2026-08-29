import { cacheLife, cacheTag } from "next/cache";
import { getHubClient } from "./supabase";

export type Uf =
  | "AC" | "AL" | "AP" | "AM" | "BA" | "CE" | "DF" | "ES" | "GO"
  | "MA" | "MT" | "MS" | "MG" | "PA" | "PB" | "PR" | "PE" | "PI"
  | "RJ" | "RN" | "RS" | "RO" | "RR" | "SC" | "SP" | "SE" | "TO";

export type RegionalArea = "capital" | "interior";

export type Region = { uf: Uf; area: RegionalArea };

export type RegionalPriceRule = {
  channel: string;
  uf: Uf | null;
  area: RegionalArea | null;
  surchargePct: number;
};

export const UFS: readonly Uf[] = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT",
  "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO",
  "RR", "SC", "SP", "SE", "TO",
];

const ufSet: ReadonlySet<string> = new Set(UFS);

export function parseRegion(value: string | null | undefined): Region | null {
  if (!value) return null;
  const parts = value.split(":");
  if (parts.length !== 2) return null;
  const [uf, area] = parts;
  if (!ufSet.has(uf) || (area !== "capital" && area !== "interior")) return null;
  return { uf: uf as Uf, area };
}

export function formatRegion(region: Region): string {
  const area = region.area === "capital" ? "Capital" : "Interior";
  return `${region.uf} — ${area}`;
}

type RegionalPriceRow = {
  channel: string;
  uf: Uf | null;
  area: RegionalArea | null;
  surcharge_pct: number | string;
};

export async function getRegionalPricing(channel: string): Promise<RegionalPriceRule[]> {
  "use cache";
  cacheLife("days");
  cacheTag("regional-pricing");

  const { data, error } = await getHubClient()
    .from("regional_price_rules")
    .select("channel, uf, area, surcharge_pct")
    .eq("channel", channel);
  if (error) return [];
  return ((data as RegionalPriceRow[] | null) ?? []).map((row) => ({
    channel: row.channel,
    uf: row.uf,
    area: row.area,
    surchargePct: Number(row.surcharge_pct),
  }));
}

export function resolveSurcharge(
  rules: RegionalPriceRule[],
  uf: Uf,
  area: RegionalArea,
): number {
  return rules.find((rule) => rule.uf === uf && rule.area === area)?.surchargePct
    ?? rules.find((rule) => rule.uf === null && rule.area === null)?.surchargePct
    ?? 0;
}

export function applySurcharge(base: number, pct: number): number {
  return pct === 0 ? base : Math.round(base * (1 + pct / 100) * 100) / 100;
}
