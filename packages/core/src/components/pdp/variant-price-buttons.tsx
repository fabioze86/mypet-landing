"use client";

import { formatBRL, type ProductVariant } from "../../catalog-utils";
import { inStockFromQty, type RetailConfig } from "../../retail";
import { precosVarejo } from "../../retail-pricing";
import { useClientConfig } from "../../theme";
import { variantDisplayLabel } from "../variant-selector";

/** Tamanhos como botões, cada um com o próprio preço no Pix; esgotado riscado e sem clique. */
export function VariantPriceButtons({
  variants,
  selectedId,
  onSelect,
  retail,
}: {
  variants: ProductVariant[];
  selectedId: string;
  onSelect: (id: string) => void;
  retail: RetailConfig;
}) {
  const { palette } = useClientConfig();
  const eixo = variants[0]?.axis[0]?.eixo ?? "Opção";
  return (
    <div role="group" aria-label={eixo} style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {variants.map((v, i) => {
        const esgotado = inStockFromQty(v.stockQty) === false;
        const preco = precosVarejo(v.salePrice, retail, null);
        const ativo = v.id === selectedId;
        const rotulo = variantDisplayLabel(v, i);
        return (
          <button
            key={v.id}
            type="button"
            disabled={esgotado}
            aria-pressed={ativo}
            aria-label={`${rotulo}${preco ? `, ${formatBRL(preco.pix)}` : ""}${esgotado ? ", esgotado" : ""}`}
            onClick={() => onSelect(v.id)}
            style={{
              minHeight: 44, minWidth: 64, padding: "6px 14px", borderRadius: 10, cursor: esgotado ? "not-allowed" : "pointer",
              border: `2px solid ${ativo ? palette.navy : palette.gray200}`, background: ativo ? palette.navyLight : palette.white,
              color: esgotado ? palette.gray400 : palette.navy, textDecoration: esgotado ? "line-through" : "none",
              display: "flex", flexDirection: "column", alignItems: "center", lineHeight: 1.2,
            }}
          >
            <span style={{ fontWeight: 700, fontSize: 15 }}>{rotulo}</span>
            {preco && <span style={{ fontSize: 13 }}>{formatBRL(preco.pix)}</span>}
          </button>
        );
      })}
    </div>
  );
}
