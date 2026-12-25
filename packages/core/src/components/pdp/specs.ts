import { UNIDADES_POR_KIT } from "../../catalog-utils";
import type { PdpData } from "./types";

const num = (v: number) => v.toLocaleString("pt-BR");

/** Linhas da aba Especificações; só o que está preenchido. */
export function pdpSpecs(p: PdpData): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = [];
  if (p.sku) out.push({ label: "Código", value: p.sku });
  if (p.barcode) out.push({ label: "EAN", value: p.barcode });
  if (p.unidadesPorKit) out.push({ label: "Unidades por kit", value: String(p.unidadesPorKit) });
  if (p.weight_kg) out.push({ label: "Peso", value: `${num(p.weight_kg)} kg` });
  if (p.width_cm) out.push({ label: "Largura", value: `${num(p.width_cm)} cm` });
  if (p.height_cm) out.push({ label: "Altura", value: `${num(p.height_cm)} cm` });
  if (p.length_cm) out.push({ label: "Comprimento", value: `${num(p.length_cm)} cm` });
  for (const a of p.attributes) if (a.name !== UNIDADES_POR_KIT) out.push({ label: a.name, value: a.value });
  return out;
}
