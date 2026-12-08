import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatCep } from "@mypet/core/br-validation";
import { formatBRL } from "@mypet/core/catalog-utils";
import { RETAIL_STATUS_LABEL, type RetailOrderStatus } from "@mypet/core/retail-order-status";
import { getRetailOrder } from "@mypet/core/retail-orders-server";
import { getHubServiceClient } from "@mypet/core/supabase";

export const metadata: Metadata = { title: "Seu pedido", robots: { index: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string | string[] }> };

export default function PaginaPedido(props: Props) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-2xl px-4 py-10 text-texto-suave">Carregando pedido…</p>}>
      <Pedido {...props} />
    </Suspense>
  );
}

async function Pedido({ params, searchParams }: Props) {
  const { id } = await params;
  const { t } = await searchParams;
  const token = Array.isArray(t) ? t[0] : t;
  const order = await getRetailOrder(getHubServiceClient(), id, token ?? "");
  if (!order) notFound();
  const status = RETAIL_STATUS_LABEL[order.status as RetailOrderStatus] ?? order.status;

  return (
    <main className="mx-auto grid max-w-2xl gap-4 px-4 py-6">
      <h1 className="text-2xl font-bold text-texto">Pedido {order.number}</h1>
      <p className="text-lg font-semibold text-marca">{status}</p>
      {order.status === "aguardando_pagamento" && order.paymentUrl && (
        <p className="text-sm">Ainda não recebemos a confirmação do pagamento. Se você já pagou, ela chega em instantes. <a href={order.paymentUrl} className="font-semibold text-marca underline">Voltar ao pagamento</a></p>
      )}
      {order.status === "expirado" && <p className="text-sm">O prazo para pagar terminou e nada foi cobrado. <Link href="/carrinho" className="font-semibold text-marca underline">Fazer o pedido de novo</Link></p>}
      <section className="grid gap-1 rounded-lg bg-white p-5 text-sm">
        {order.items.map((i) => (
          <p key={i.name} className="flex justify-between"><span>{i.qty}x {i.name}</span><span>{formatBRL(i.unitPrice * i.qty)}</span></p>
        ))}
        <p className="flex justify-between"><span>Frete</span><span>{formatBRL(order.shippingPrice)}</span></p>
        <p className="flex justify-between font-bold"><span>Total</span><span>{formatBRL(order.total)}</span></p>
      </section>
      {order.shipping && (
        <section className="rounded-lg bg-white p-5 text-sm leading-6">
          <b>Entrega:</b> {[order.shipping.logradouro, order.shipping.numero, order.shipping.complemento].filter(Boolean).join(", ")} — {order.shipping.bairro}, {order.shipping.cidade}/{order.shipping.uf} — CEP {formatCep(order.shipping.cep)}
          <br />
          {order.shipping.serviceName}
          {order.shipping.deliveryDays ? `, até ${order.shipping.deliveryDays} dias úteis após a confirmação do pagamento` : ""}
          {order.shipping.trackingCode && (<><br /><b>Rastreio:</b> {order.shipping.trackingCode}</>)}
        </section>
      )}
    </main>
  );
}
