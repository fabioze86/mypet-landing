"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@mypet/core/components/cart-provider";
import { clientConfig } from "@/client.config";
import { lerUltimoPedido, type UltimoPedido } from "@/lib/ultimo-pedido";
import { itensAtuais } from "./repetir-pedido-actions";

const { palette: PALETTE } = clientConfig;

/** Atalho "Repetir último pedido": só aparece se este navegador já fez um pedido. */
export function RepetirPedido() {
  const { setLine } = useCart();
  const router = useRouter();
  const [pedido, setPedido] = useState<UltimoPedido | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    setPedido(lerUltimoPedido());
  }, []);

  if (!pedido) return null;

  const total = pedido.itens.reduce((s, i) => s + i.qty, 0);
  // Preço e dados vêm da loja agora; o que saiu de venda não volta ao carrinho.
  const repetir = async () => {
    setOcupado(true);
    setAviso("");
    const atuais = new Map((await itensAtuais(pedido.itens.map((i) => i.id))).map((i) => [i.id, i]));
    let colocados = 0;
    for (const guardado of pedido.itens) {
      const atual = atuais.get(guardado.id);
      if (!atual || atual.unitPrice == null) continue;
      setLine(
        { id: atual.id, name: atual.name, sku: atual.sku, brand: atual.brand, img: atual.img, unitPrice: atual.unitPrice },
        guardado.qty,
      );
      colocados++;
    }
    setOcupado(false);
    if (colocados === 0) {
      setAviso("Os itens do seu último pedido não estão disponíveis agora.");
      return;
    }
    router.push("/cotacao");
  };

  return (
    <div
      style={{
        marginTop: 18,
        display: "inline-flex",
        alignItems: "center",
        gap: 12,
        flexWrap: "wrap",
        background: PALETTE.white,
        border: `2px solid ${PALETTE.navy}`,
        borderRadius: 16,
        padding: "10px 14px",
      }}
    >
      <span style={{ fontSize: 14, fontWeight: 700, color: PALETTE.navy }}>
        🔁 Acabou? Seu último pedido tem {total} {total === 1 ? "item" : "itens"}.
      </span>
      <button
        type="button"
        onClick={repetir}
        disabled={ocupado}
        style={{
          background: PALETTE.navy,
          color: PALETTE.white,
          border: "none",
          borderRadius: 100,
          padding: "8px 16px",
          fontSize: 14,
          fontWeight: 800,
          cursor: "pointer",
        }}
      >
        {ocupado ? "Colocando no carrinho…" : "Compre de novo"}
      </button>
      {aviso && <span role="status" style={{ fontSize: 13, color: PALETTE.gray600 }}>{aviso}</span>}
    </div>
  );
}
