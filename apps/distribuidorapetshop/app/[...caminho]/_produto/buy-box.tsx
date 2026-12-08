"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatBRL } from "@mypet/core/catalog-utils";
import { useCart } from "@mypet/core/components/cart-provider";
import { VariantSelector, useSelectedVariant } from "@mypet/core/components/variant-selector";
import { hasSellablePrice, inStockFromQty, installmentLabel } from "@mypet/core/retail";
import { buildProductInterestMessage, buildWhatsAppLink } from "@mypet/core/whatsapp";
import { EMPRESA, RETAIL } from "@/lib/empresa";
import { nomeLegivel } from "@mypet/core/seo";
import { DIAS_PARA_DEVOLUCAO, variantesDaCompra, type ProdutoCompra, type VarianteLoja } from "@/lib/produto";
import { CalculoFrete } from "./calculo-frete";

export function BuyBox({ produto, online }: { produto: ProdutoCompra; online: boolean }) {
  const variantes = variantesDaCompra(produto);
  const { selected, select } = useSelectedVariant(variantes);
  const v = selected as VarianteLoja;
  const [qtd, setQtd] = useState(1);
  const [aviso, setAviso] = useState("");
  const { addItem } = useCart();
  const router = useRouter();

  const preco = v.salePrice;
  const temPreco = hasSellablePrice(preco);
  const emEstoque = inStockFromQty(v.stockQty) !== false;
  const vendavel = temPreco && emEstoque;
  const max = typeof v.stockQty === "number" && v.stockQty > 0 ? v.stockQty : 999;
  const parcela = vendavel ? installmentLabel(preco, RETAIL.installments) : null;
  const nomeItem = produto.variants.length > 0 ? nomeLegivel(v.name) : produto.nome;
  const consulta = buildWhatsAppLink(EMPRESA.whatsapp, buildProductInterestMessage(nomeItem));

  const linha = () => ({
    id: v.id,
    name: nomeItem,
    sku: v.sku,
    brand: produto.marca,
    img: v.img,
    unitPrice: preco as number,
    ...(v.precoDe !== null ? { listPrice: v.precoDe } : {}),
  });
  const adicionar = () => {
    addItem(linha(), qtd);
    setAviso(`${qtd} ${qtd === 1 ? "unidade adicionada" : "unidades adicionadas"} à cesta.`);
  };
  const comprarAgora = () => {
    addItem(linha(), qtd);
    router.push("/carrinho");
  };
  const trocar = (id: string) => {
    select(id);
    setQtd(1);
    setAviso("");
  };

  return (
    <div>
      {produto.marca && (
        <Link href={`/busca?marca=${encodeURIComponent(produto.marca)}`} className="text-sm font-bold uppercase text-marca hover:underline">{produto.marca}</Link>
      )}
      <h1 className="mt-1 text-2xl font-semibold leading-tight text-texto">{produto.nome}</h1>
      <p className="mt-1 text-xs text-texto-suave">
        Cód.: {v.sku || produto.sku}
        {v.barcode ? ` · EAN ${v.barcode}` : ""}
      </p>

      <div className="mt-4 rounded-lg border border-borda p-4">
        {v.descontoPct !== null && (
          <span className="mb-2 inline-block rounded bg-destaque-claro px-2 py-0.5 text-xs font-semibold text-destaque">Oferta -{v.descontoPct}%</span>
        )}
        {v.precoDe !== null && (
          <p className="text-sm text-texto-suave">de <s>{formatBRL(v.precoDe)}</s> por</p>
        )}
        {temPreco ? <p className="text-3xl font-bold text-marca">{formatBRL(preco)}</p> : <p className="text-lg font-semibold text-texto">Preço sob consulta</p>}
        {parcela && <p className="text-sm text-texto-suave">{parcela}</p>}
        <p className={`mt-2 text-sm font-semibold ${emEstoque ? "text-green-700" : "text-texto-suave"}`}>{emEstoque ? "Em estoque" : "Indisponível no momento"}</p>
      </div>

      <div className="mt-4">
        <VariantSelector variants={variantes} selectedId={v.id} onSelect={trocar} />
      </div>

      {vendavel ? (
        <div className="mt-4 grid gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 items-center rounded-full border border-borda">
              <button type="button" onClick={() => setQtd((q) => Math.max(1, q - 1))} aria-label="Diminuir quantidade" className="h-12 w-10 text-xl">−</button>
              <input
                aria-label="Quantidade"
                inputMode="numeric"
                value={qtd}
                onChange={(e) => {
                  const n = Number.parseInt(e.target.value.replace(/\D/g, ""), 10);
                  setQtd(Number.isFinite(n) ? Math.min(max, Math.max(1, n)) : 1);
                }}
                className="w-12 text-center font-bold outline-none"
              />
              <button type="button" onClick={() => setQtd((q) => Math.min(max, q + 1))} aria-label="Aumentar quantidade" className="h-12 w-10 text-xl">+</button>
            </div>
            <button type="button" onClick={adicionar} className="h-12 flex-1 rounded-full bg-marca px-6 font-semibold text-white hover:bg-marca-escuro">Adicionar à cesta</button>
          </div>
          <button type="button" onClick={comprarAgora} className="h-12 rounded-full bg-destaque font-semibold text-white hover:bg-destaque-escuro">Comprar agora</button>
          <p role="status" className="min-h-5 text-sm font-semibold text-green-700">{aviso}</p>
        </div>
      ) : (
        <a href={consulta} target="_blank" rel="noopener noreferrer" className="mt-4 flex h-12 items-center justify-center rounded-full border-2 border-green-600 font-semibold text-green-700">
          Consultar no WhatsApp
        </a>
      )}

      {online && vendavel && <CalculoFrete id={v.id} qtd={qtd} />}

      <ul className="mt-6 grid gap-2 text-sm text-texto-suave">
        <li>🔒 Compra segura: pagamento processado pelo Asaas</li>
        <li>🚚 Entrega para todo o Brasil, frete calculado pelo CEP</li>
        <li>↩️ Troca e devolução em até {DIAS_PARA_DEVOLUCAO} dias — <Link href="/politicas/troca-e-devolucao" className="text-marca underline">ver política</Link></li>
      </ul>

      {vendavel && (
        <div className="barra-compra-mobile fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-borda bg-white p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:hidden">
          <span className="flex-1 text-lg font-bold text-marca">{formatBRL(preco)}</span>
          <button type="button" onClick={adicionar} className="h-11 rounded-full bg-marca px-5 text-sm font-semibold text-white">Adicionar</button>
        </div>
      )}
    </div>
  );
}
