import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { checkoutOptions } from "@mypet/core/features";
import { clientConfig } from "@/client.config";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "Finalizar compra", robots: { index: false } };

export default function PaginaCheckout() {
  if (!checkoutOptions(clientConfig.features).online) redirect("/carrinho");
  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      <Link href="/carrinho" className="text-sm font-semibold text-marca">← Voltar à cesta</Link>
      <h1 className="mb-4 mt-3 text-2xl font-bold text-texto">Finalizar compra</h1>
      <CheckoutForm />
    </main>
  );
}
