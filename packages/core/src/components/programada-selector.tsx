"use client";

import { useId, useState } from "react";
import { useClientConfig } from "../theme";
import { formatBRL } from "../catalog-utils";
import { intervalLabel, previewPrices, type ProgramadaConfig } from "../retail-programada";
import { useCart } from "./cart-provider";
import type { CartItem } from "../cart";

/** "Compra única / Compra programada" com intervalo e quantidade. A programada vem marcada. */
export function ProgramadaSelector({
  product,
  unitPrice,
  cfg,
}: {
  product: Omit<CartItem, "qty">;
  unitPrice: number;
  cfg: ProgramadaConfig;
}) {
  const { palette } = useClientConfig();
  const { addItem, setProgramada } = useCart();
  const [modo, setModo] = useState<"programada" | "unica">("programada");
  const [weeks, setWeeks] = useState(cfg.defaultWeeks);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const name = useId();
  const precos = previewPrices(cfg, unitPrice);

  const opcao = (ativo: boolean) => ({
    display: "flex",
    gap: 10,
    alignItems: "flex-start",
    padding: 12,
    borderRadius: 12,
    border: `1.5px solid ${ativo ? palette.pink : palette.gray200}`,
    background: ativo ? palette.pinkLight : palette.white,
    cursor: "pointer",
  });

  const adicionar = () => {
    addItem({ ...product, unitPrice, programavel: true }, qty);
    setProgramada(product.id, modo === "programada" ? weeks : null);
    setQty(1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  return (
    <div style={{ display: "grid", gap: 10, marginTop: 16 }}>
      <label style={opcao(modo === "programada")}>
        <input type="radio" name={name} checked={modo === "programada"} onChange={() => setModo("programada")} />
        <span style={{ flex: 1 }}>
          <b style={{ color: palette.navy }}>Compra programada</b>
          <span style={{ display: "block", fontSize: 14, color: palette.gray800, marginTop: 2 }}>
            <b>{formatBRL(precos.first)}</b> no 1º pedido · <b>{formatBRL(precos.recurring)}</b> nas seguintes
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 6, fontSize: 13, color: palette.gray600 }}>
            <span>Intervalo</span>
            <select
              aria-label="Intervalo"
              value={String(weeks)}
              onChange={(e) => {
                setWeeks(Number(e.target.value));
                setModo("programada");
              }}
              style={{ padding: "4px 8px", borderRadius: 8, border: `1px solid ${palette.gray200}` }}
            >
              {cfg.intervalsWeeks.map((w) => (
                <option key={w} value={String(w)}>{intervalLabel(w)}</option>
              ))}
            </select>
          </span>
          <span style={{ display: "block", fontSize: 12, color: palette.green, fontWeight: 800, marginTop: 6 }}>
            Cancele, pule ou adie quando quiser · Sem fidelidade
          </span>
        </span>
      </label>

      <label style={opcao(modo === "unica")}>
        <input type="radio" name={name} checked={modo === "unica"} onChange={() => setModo("unica")} />
        <span style={{ flex: 1 }}>
          <b style={{ color: palette.navy }}>Compra única</b>
          <span style={{ display: "block", fontSize: 14, color: palette.gray800, marginTop: 2 }}>{formatBRL(unitPrice)}</span>
        </span>
      </label>

      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", border: `1.5px solid ${palette.gray200}`, borderRadius: 10 }}>
          <button type="button" aria-label="Diminuir quantidade" onClick={() => setQty((q) => Math.max(1, q - 1))} style={{ width: 36, height: 44, border: "none", background: "transparent", cursor: "pointer" }}>−</button>
          <span style={{ minWidth: 28, textAlign: "center", fontWeight: 800 }}>{qty}</span>
          <button type="button" aria-label="Aumentar quantidade" onClick={() => setQty((q) => q + 1)} style={{ width: 36, height: 44, border: "none", background: "transparent", cursor: "pointer" }}>+</button>
        </div>
        <button
          type="button"
          onClick={adicionar}
          style={{ flex: 1, height: 44, border: "none", borderRadius: 10, background: palette.pink, color: "#fff", fontWeight: 800, fontSize: 15, cursor: "pointer" }}
        >
          {added ? "Adicionado ✓" : "Adicionar ao carrinho"}
        </button>
      </div>
    </div>
  );
}
