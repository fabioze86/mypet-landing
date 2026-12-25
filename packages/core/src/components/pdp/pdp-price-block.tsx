"use client";

import { formatBRL } from "../../catalog-utils";
import { useClientConfig } from "../../theme";
import type { PrecosVarejo } from "../../retail-pricing";

/** Preço da página de produto: Pix em destaque, cartão no preço cheio, unidade do kit. */
export function PdpPriceBlock({ precos, unidades }: { precos: PrecosVarejo | null; unidades: number | null }) {
  const { palette } = useClientConfig();
  if (!precos) return <p style={{ fontSize: 18, fontWeight: 700, color: palette.gray600 }}>Preço sob consulta</p>;
  // O preço cheio aparece sempre: é o que o JSON-LD publica e o Google confere na página.
  const cartao = precos.parcelas
    ? `ou ${formatBRL(precos.cheio)} em até ${precos.parcelas.count}x de ${formatBRL(precos.parcelas.value)} sem juros no cartão`
    : `ou ${formatBRL(precos.cheio)} no cartão`;
  return (
    <div>
      <p style={{ margin: 0, color: palette.navy, lineHeight: 1.15 }}>
        <span style={{ fontSize: 32, fontWeight: 800 }}>{formatBRL(precos.pix)}</span>
        {precos.descontoPix > 0 && <span style={{ fontSize: 15, color: palette.gray600, marginLeft: 6 }}>no Pix</span>}
      </p>
      <p style={{ margin: "4px 0 0", fontSize: 15, color: palette.gray600 }}>{cartao}</p>
      {precos.unidadePix !== null && unidades && (
        <p style={{ margin: "6px 0 0", fontSize: 15, fontWeight: 600, color: palette.navy }}>
          {`${formatBRL(precos.unidadePix)} a unidade no Pix · kit com ${unidades}`}
        </p>
      )}
    </div>
  );
}
