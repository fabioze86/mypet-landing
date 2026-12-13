// Regras puras da "Compra programada" (assinatura de varejo). Sem I/O.

export type ProgramadaConfig = {
  /** Desconto do 1º pedido sobre os itens programados (0.35 = 35%). */
  firstOrderPct: number;
  /** Teto do desconto do 1º pedido, em reais. */
  firstOrderCap: number;
  /** Desconto das entregas seguintes (0.05 = 5%), sem teto. */
  recurringPct: number;
  /** Intervalos oferecidos, em semanas. */
  intervalsWeeks: number[];
  defaultWeeks: number;
};

export type DeliveryLine = { id: string; name: string; qty: number; unitPrice: number; programada: boolean };
export type Delivery = { lines: DeliveryLine[]; subtotal: number; discount: number; shipping: number; total: number };

const round2 = (n: number) => Math.round(n * 100) / 100;

export function isValidInterval(cfg: ProgramadaConfig, weeks: unknown): weeks is number {
  return typeof weeks === "number" && cfg.intervalsWeeks.includes(weeks);
}

export function intervalLabel(weeks: number): string {
  return `a cada ${weeks} semanas`;
}

/** Plano A: toda assinatura nasce mensal no Asaas e a loja move a próxima data (ver spike na spec). */
export function cycleFor(weeks: number): "MONTHLY" | "BIWEEKLY" | "BIMONTHLY" {
  void weeks;
  return "MONTHLY";
}

export function programadaDiscount(cfg: ProgramadaConfig, programadosSubtotal: number, firstOrder: boolean): number {
  if (!(programadosSubtotal > 0)) return 0;
  if (firstOrder) return round2(Math.min(programadosSubtotal * cfg.firstOrderPct, cfg.firstOrderCap));
  return round2(programadosSubtotal * cfg.recurringPct);
}

export function buildDelivery(lines: DeliveryLine[], cfg: ProgramadaConfig, firstOrder: boolean, shipping: number): Delivery {
  const subtotal = round2(lines.reduce((t, l) => t + l.unitPrice * l.qty, 0));
  const programados = round2(lines.filter((l) => l.programada).reduce((t, l) => t + l.unitPrice * l.qty, 0));
  const discount = programadaDiscount(cfg, programados, firstOrder);
  return { lines, subtotal, discount, shipping: round2(shipping), total: round2(subtotal - discount + shipping) };
}

export function todayInSaoPaulo(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

export function addWeeks(date: string, weeks: number): string {
  return addDays(date, weeks * 7);
}

/** Preço de uma unidade para exibir na página do produto (1º pedido com teto, e seguintes). */
export function previewPrices(cfg: ProgramadaConfig, unitPrice: number): { first: number; recurring: number } {
  return {
    first: round2(unitPrice - programadaDiscount(cfg, unitPrice, true)),
    recurring: round2(unitPrice - programadaDiscount(cfg, unitPrice, false)),
  };
}
