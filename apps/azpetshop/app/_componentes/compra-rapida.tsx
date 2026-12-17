"use client";

import { useState } from "react";
import { useCart } from "@mypet/core/components/cart-provider";
import type { CartItem } from "@mypet/core/cart";

export function CompraRapida({ item }: { item: Omit<CartItem, "qty"> }) {
  const { addItem } = useCart();
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      aria-label={`Compra rápida: ${item.name}`}
      onClick={() => {
        addItem(item, 1);
        setOk(true);
        setTimeout(() => setOk(false), 1500);
      }}
      className="absolute inset-x-2.5 bottom-2.5 min-h-11 rounded-full bg-cobalto font-bold text-white transition [@media(hover:hover)]:translate-y-2 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:translate-y-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100"
    >
      {ok ? "Adicionado" : "Compra rápida"}
    </button>
  );
}
