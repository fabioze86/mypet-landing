"use client";

import Link from "next/link";
import { cartTotals } from "@mypet/core/cart";
import { formatBRL } from "@mypet/core/catalog-utils";
import { useCart } from "@mypet/core/components/cart-provider";
import { IconeCesta } from "./botao-cesta";

export function CestaHeader() {
  const { cart, totalItems } = useCart();
  const { totalValue } = cartTotals(cart.items);
  return (
    <Link href="/carrinho" className="flex items-center gap-2 text-marca" aria-label={`Cesta com ${totalItems} ${totalItems === 1 ? "item" : "itens"}`}>
      <span className="relative">
        <IconeCesta />
        {totalItems > 0 && (
          <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-destaque px-1 text-[11px] font-bold text-white">{totalItems}</span>
        )}
      </span>
      <span className="hidden text-xs leading-tight lg:block">
        <span className="block text-texto-suave">Cesta</span>
        <span className="block font-bold">{formatBRL(totalValue)}</span>
      </span>
    </Link>
  );
}
