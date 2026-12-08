import type { Metadata } from "next";
import { checkoutOptions } from "@mypet/core/features";
import { clientConfig } from "@/client.config";
import { CestaConteudo } from "./cesta-conteudo";

export const metadata: Metadata = { title: "Cesta", robots: { index: false } };

export default function PaginaCesta() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="mb-4 text-2xl font-bold text-texto">Minha cesta</h1>
      <CestaConteudo checkout={checkoutOptions(clientConfig.features)} />
    </main>
  );
}
