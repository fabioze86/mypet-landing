"use client";

import Link from "next/link";
import { useCart } from "@mypet/core/components/cart-provider";
import { urlProduto } from "@/lib/seo-loja";
import type { ItemVitrine } from "@/lib/vitrine";

const REDONDO = "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-marca text-white transition-colors hover:bg-marca-escuro";

export function IconeCesta() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h16l-1.6 11.2a1 1 0 0 1-1 .8H6.6a1 1 0 0 1-1-.8z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
      <path d="M12 11.5v5M9.5 14h5" />
    </svg>
  );
}

export function BotaoCesta({ item }: { item: ItemVitrine }) {
  const { cart, addItem, updateQty } = useCart();
  const qtd = cart.items.find((l) => l.id === item.id && !l.campaignId)?.qty ?? 0;

  // Indisponível nunca vai à cesta (nem leva à escolha de variação).
  if (!item.emEstoque) {
    return (
      <span className={`${REDONDO} cursor-not-allowed opacity-40`} aria-label="Indisponível" aria-disabled="true">
        <IconeCesta />
      </span>
    );
  }
  if (item.temVariacoes) {
    return (
      <Link href={urlProduto(item.slug)} className={REDONDO} aria-label={`Escolher opção de ${item.nome}`} title="Escolher opção">
        <IconeCesta />
      </Link>
    );
  }
  if (qtd > 0) {
    return (
      <div role="group" aria-label={`Quantidade de ${item.nome}`} className="flex h-9 items-center rounded-full border border-marca text-marca">
        <button type="button" onClick={() => updateQty(item.id, qtd - 1)} className="h-9 w-8 text-lg leading-none" aria-label="Diminuir">−</button>
        <span className="min-w-6 text-center text-sm font-bold" aria-live="polite">{qtd}</span>
        <button type="button" onClick={() => updateQty(item.id, qtd + 1)} className="h-9 w-8 text-lg leading-none" aria-label="Aumentar">+</button>
      </div>
    );
  }
  return (
    <button
      type="button"
      className={REDONDO}
      aria-label={`Adicionar ${item.nome} à cesta`}
      onClick={() =>
        addItem(
          {
            id: item.id,
            name: item.nome,
            sku: "",
            brand: item.marca,
            img: item.img,
            unitPrice: item.preco,
            ...(item.precoDe !== null ? { listPrice: item.precoDe } : {}),
          },
          1,
        )
      }
    >
      <IconeCesta />
    </button>
  );
}
