import { cacheLife, cacheTag } from "next/cache";
import { getHubClient } from "./supabase";
import type { RegionalPriceRule, Uf, RegionalArea } from "./pricing-shared";

export {
  UFS,
  applySurcharge,
  formatRegion,
  parseRegion,
  resolveSurcharge,
  type Region,
  type RegionalArea,
  type RegionalPriceRule,
  type Uf,
} from "./pricing-shared";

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
  if (error) throw new Error("Não foi possível carregar as regras de preço regional");
  return ((data as RegionalPriceRow[] | null) ?? []).map((row) => ({
    channel: row.channel,
    uf: row.uf,
    area: row.area,
    surchargePct: Number(row.surcharge_pct),
  }));
}
