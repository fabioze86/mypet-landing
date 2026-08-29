import { requireAdminSession } from "@/lib/auth";
import { ADMIN_CHANNEL } from "@/lib/regional-pricing";
import { UFS } from "@mypet/core/pricing";
import PrecosClient, { type RegionalPricingRow } from "./precos-client";

export default async function PrecosPage() {
  const { supabase } = await requireAdminSession();
  const { data, error } = await supabase
    .from("regional_price_rules")
    .select("id, channel, uf, area, surcharge_pct")
    .eq("channel", ADMIN_CHANNEL)
    .order("uf", { ascending: true })
    .order("area", { ascending: true });

  if (error) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-800">
        <h1 className="mb-2 text-xl font-bold">Preços regionais</h1>
        <p>Não foi possível carregar os preços regionais. Tente novamente em alguns instantes.</p>
      </div>
    );
  }

  const rows = (data ?? []) as RegionalPricingRow[];
  const defaultRule = rows.find((rule) => rule.uf === null && rule.area === null) ?? null;
  const exceptions = rows.filter((rule) => rule.uf !== null && rule.area !== null);

  return <PrecosClient defaultRule={defaultRule} exceptions={exceptions} ufs={UFS} />;
}
