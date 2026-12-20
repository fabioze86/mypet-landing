"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@mypet/core/components/cart-provider";
import type { CartItem } from "@mypet/core/cart";

type Item = Omit<CartItem, "qty">;

/** Ação principal do card, fixa abaixo do preço: põe 1 no carrinho e continua na página. */
export function BotaoAdicionar({ item }: { item: Item }) {
  const { addItem } = useCart();
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      aria-label={`Adicionar ao carrinho: ${item.name}`}
      onClick={() => {
        addItem(item, 1);
        setOk(true);
        setTimeout(() => setOk(false), 1500);
      }}
      className="min-h-11 w-full rounded-full bg-cobalto px-3 text-[15px] font-bold text-white transition hover:bg-cobalto-noite"
    >
      <span aria-live="polite">{ok ? "Adicionado ✓" : "Adicionar"}</span>
    </button>
  );
}

/** Botão redondo sobre a foto: põe 1 no carrinho e abre o carrinho para fechar a compra. */
export function CompraRapida({ item }: { item: Item }) {
  const { addItem } = useCart();
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label={`Compra rápida: ${item.name}`}
      title="Compra rápida"
      onClick={() => {
        addItem(item, 1);
        router.push("/cotacao");
      }}
      className="absolute bottom-2.5 right-2.5 grid size-11 place-items-center rounded-full bg-cobalto text-white shadow-md transition hover:bg-cobalto-noite"
    >
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 8h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9L5 8Z" />
        <path d="M9 8V6a3 3 0 0 1 6 0v2" />
        <path d="M12 11.5v5M9.5 14h5" />
      </svg>
    </button>
  );
}
