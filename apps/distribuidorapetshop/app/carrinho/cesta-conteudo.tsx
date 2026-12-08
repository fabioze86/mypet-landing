"use client";

import Link from "next/link";
import { useState } from "react";
import { cartTotals } from "@mypet/core/cart";
import { formatBRL } from "@mypet/core/catalog-utils";
import { useCart } from "@mypet/core/components/cart-provider";
import { buildRetailQuoteMessage, buildWhatsAppLink } from "@mypet/core/whatsapp";
import { EMPRESA } from "@/lib/empresa";
import { finalizarNoWhatsApp } from "./actions";

export function CestaConteudo({ checkout }: { checkout: { online: boolean; whatsapp: boolean } }) {
  const { cart, updateQty, removeItem, clear } = useCart();
  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [enviado, setEnviado] = useState(false);
  const { totalValue, totalUnits } = cartTotals(cart.items);

  if (enviado) {
    return (
      <div className="rounded-lg bg-white p-8 text-center">
        <p className="text-xl font-bold text-marca">Pedido enviado!</p>
        <p className="mt-2 text-texto-suave">Abrimos o WhatsApp com os itens. Nossa equipe responde por lá.</p>
        <Link href="/" className="mt-6 inline-block rounded-full bg-destaque px-6 py-3 font-semibold text-white">Voltar à loja</Link>
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="rounded-lg bg-white p-8 text-center">
        <p className="text-xl font-bold text-texto">Sua cesta está vazia</p>
        <Link href="/" className="mt-6 inline-block rounded-full bg-destaque px-6 py-3 font-semibold text-white">Ver produtos</Link>
      </div>
    );
  }

  const enviarWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setErro("");
    const r = await finalizarNoWhatsApp({ nome, whatsapp });
    if (!r.ok) {
      setErro(r.error);
      setEnviando(false);
      return;
    }
    window.open(buildWhatsAppLink(EMPRESA.whatsapp, buildRetailQuoteMessage(cart.items, { nome, whatsapp })), "_blank");
    clear();
    setEnviado(true);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <ul className="divide-y divide-borda rounded-lg bg-white">
        {cart.items.map((i) => (
          <li key={`${i.id}-${i.campaignId ?? ""}`} className="flex items-center gap-4 p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={i.img} alt="" className="h-16 w-16 shrink-0 rounded object-contain" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-texto">{i.name}</p>
              {typeof i.unitPrice === "number" && <p className="text-xs text-texto-suave">{formatBRL(i.unitPrice)} cada</p>}
              <button type="button" onClick={() => removeItem(i.id)} aria-label={`Remover ${i.name}`} className="mt-1 text-xs font-semibold text-destaque">Remover</button>
            </div>
            <div className="flex h-9 items-center rounded-full border border-borda">
              <button type="button" onClick={() => updateQty(i.id, i.qty - 1)} aria-label={`Diminuir quantidade de ${i.name}`} className="h-9 w-8">−</button>
              <span className="min-w-6 text-center text-sm font-bold">{i.qty}</span>
              <button type="button" onClick={() => updateQty(i.id, i.qty + 1)} aria-label={`Aumentar quantidade de ${i.name}`} className="h-9 w-8">+</button>
            </div>
            {typeof i.unitPrice === "number" && <p className="w-24 text-right font-bold text-marca">{formatBRL(i.unitPrice * i.qty)}</p>}
          </li>
        ))}
      </ul>

      <aside className="h-fit rounded-lg bg-white p-5">
        <p className="flex justify-between text-sm text-texto-suave"><span>{totalUnits} {totalUnits === 1 ? "item" : "itens"}</span><span>{formatBRL(totalValue)}</span></p>
        <p className="mt-2 flex justify-between text-lg font-bold text-texto"><span>Subtotal</span><span>{formatBRL(totalValue)}</span></p>
        <p className="mt-1 text-xs text-texto-suave">Frete calculado no próximo passo. Os valores são conferidos de novo antes do pagamento.</p>
        {checkout.online && (
          <Link href="/checkout" className="mt-4 flex h-12 items-center justify-center rounded-full bg-destaque font-semibold text-white hover:bg-destaque-escuro">Fechar compra</Link>
        )}
        {checkout.whatsapp && (
          <form onSubmit={enviarWhatsApp} className="mt-4 grid gap-2">
            {checkout.online && <p className="text-sm font-semibold text-texto">Prefere fechar pelo WhatsApp?</p>}
            <input required value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Seu nome ou nome da loja" aria-label="Seu nome ou nome da loja" className="h-11 rounded-lg border border-borda px-3 text-sm" />
            <input required value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="WhatsApp com DDD" aria-label="WhatsApp com DDD" inputMode="tel" className="h-11 rounded-lg border border-borda px-3 text-sm" />
            {erro && <p role="alert" className="text-sm text-destaque">{erro}</p>}
            <button type="submit" disabled={enviando} className="h-12 rounded-full bg-green-600 font-semibold text-white disabled:opacity-50">
              {enviando ? "Enviando…" : "Enviar pedido pelo WhatsApp"}
            </button>
          </form>
        )}
      </aside>
    </div>
  );
}
