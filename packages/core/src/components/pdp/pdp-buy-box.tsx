"use client";

import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import type { CartItem } from "../../cart";
import { formatBRL, type ProductVariant } from "../../catalog-utils";
import { inStockFromQty, type RetailConfig } from "../../retail";
import { precosVarejo } from "../../retail-pricing";
import { useClientConfig } from "../../theme";
import { buildProductInterestMessage, buildWhatsAppLink } from "../../whatsapp";
import { useCart } from "../cart-provider";
import { useSelectedVariant } from "../variant-selector";
import { PdpPriceBlock } from "./pdp-price-block";
import { ProductGallery } from "./product-gallery";
import { ProductHighlights } from "./product-highlights";
import { RatingSummarySlot } from "./rating-slots";
import { StickyBuyBar } from "./sticky-buy-bar";
import { VariantPriceButtons } from "./variant-price-buttons";
import type { PdpData } from "./types";

type Props = {
  product: PdpData;
  retail: RetailConfig;
  header: ReactNode;
  /** Conteúdo da loja logo abaixo do preço; não muda com a variação escolhida. */
  afterPrice?: ReactNode;
};

/** Adiciona ao carrinho e sinaliza "adicionado" por 1,5 s. */
function useAdicionar(item: Omit<CartItem, "qty">) {
  const { addItem } = useCart();
  const [adicionado, setAdicionado] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const adicionar = (qty: number) => {
    addItem(item, qty);
    setAdicionado(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdicionado(false), 1500);
  };

  return { adicionado, adicionar };
}

/** Botão cheio em navy (compra principal e barra fixa). */
function useBotaoPrimario() {
  const { palette } = useClientConfig();
  return {
    border: "none", borderRadius: 999, background: palette.navy, color: palette.white,
    fontFamily: "inherit", fontWeight: 700, cursor: "pointer",
  } as const;
}

/** Quantidade + botão principal, com alvos de toque de pelo menos 44 px. */
function Comprar({ item }: { item: Omit<CartItem, "qty"> }) {
  const { palette } = useClientConfig();
  const { adicionado, adicionar } = useAdicionar(item);
  const [qty, setQty] = useState(1);
  const primario = useBotaoPrimario();
  const passo = { width: 44, height: 44, border: "none", background: "transparent", cursor: "pointer", fontSize: 20, color: palette.navy } as const;

  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", justifySelf: "start", border: `1px solid ${palette.gray200}`, borderRadius: 999 }}>
        <button type="button" aria-label="Diminuir quantidade" onClick={() => setQty((q) => Math.max(1, q - 1))} style={passo}>−</button>
        <output aria-label="Quantidade" style={{ minWidth: 32, textAlign: "center", fontWeight: 700, color: palette.navy }}>{qty}</output>
        <button type="button" aria-label="Aumentar quantidade" onClick={() => setQty((q) => q + 1)} style={passo}>+</button>
      </div>
      <button
        type="button"
        onClick={() => {
          adicionar(qty);
          setQty(1);
        }}
        style={{ ...primario, width: "100%", minHeight: 48, fontSize: 16 }}
      >
        Adicionar ao carrinho
      </button>
      <span aria-live="polite" style={{ fontSize: 14, fontWeight: 700, textAlign: "center", color: palette.green }}>
        {adicionado ? "Adicionado ✓" : ""}
      </span>
    </div>
  );
}

/** Botão da barra fixa: adiciona 1 unidade. */
function ComprarCompacto({ item }: { item: Omit<CartItem, "qty"> }) {
  const primario = useBotaoPrimario();
  const { adicionado, adicionar } = useAdicionar(item);
  return (
    <button
      type="button"
      onClick={() => adicionar(1)}
      style={{ ...primario, minHeight: 44, padding: "0 22px", fontSize: 15 }}
    >
      <span aria-live="polite">{adicionado ? "Adicionado ✓" : "Adicionar"}</span>
    </button>
  );
}

/** Disponíveis primeiro (ordenação estável): o primeiro da lista é a seleção padrão; todos esgotados mantém variants[0]. */
function disponiveisPrimeiro(variants: ProductVariant[]): ProductVariant[] {
  const esgotada = (v: ProductVariant) => Number(inStockFromQty(v.stockQty) === false);
  return [...variants].sort((a, b) => esgotada(a) - esgotada(b));
}

/** Topo da página de produto: galeria + compra. A variação escolhida troca foto, preço e estoque. */
export function PdpBuyBox(props: Props) {
  const variants = props.product.variants;
  return (
    <Suspense fallback={<Conteudo {...props} selected={disponiveisPrimeiro(variants)[0] ?? null} onSelect={() => {}} />}>
      <ComSelecao {...props} />
    </Suspense>
  );
}

function ComSelecao(props: Props) {
  const variants = props.product.variants;
  // useSelectedVariant exige lista não vazia; produto simples passa uma lista com ele mesmo e ignora.
  const lista: ProductVariant[] = variants.length > 0 ? disponiveisPrimeiro(variants) : [{ id: props.product.id, name: props.product.name, sku: props.product.sku, barcode: props.product.barcode, img: props.product.img, axis: [], salePrice: props.product.salePrice, priceLabel: null }];
  const { selected, select } = useSelectedVariant(lista);
  return <Conteudo {...props} selected={variants.length > 0 ? selected : null} onSelect={select} />;
}

function Conteudo({ product, retail, header, afterPrice, selected, onSelect }: Props & { selected: ProductVariant | null; onSelect: (id: string) => void }) {
  const { palette } = useClientConfig();
  const alvo = useRef<HTMLDivElement>(null);

  const nome = selected?.name ?? product.name;
  const sku = selected?.sku ?? product.sku;
  const preco = selected ? selected.salePrice : product.salePrice;
  const estoque = selected ? selected.stockQty : product.stockQty;
  const unidades = selected?.unidadesPorKit ?? product.unidadesPorKit;
  const imagens = selected?.images && selected.images.length > 0 ? selected.images : product.images;
  const img = imagens[0] ?? product.img;

  const precos = precosVarejo(preco, retail, unidades);
  const esgotado = inStockFromQty(estoque) === false;
  const compravel = !!precos && !esgotado;
  const whatsapp = buildWhatsAppLink(retail.consultWhatsApp, buildProductInterestMessage(nome));
  const item = { id: selected?.id ?? product.id, name: nome, sku, brand: product.brand, img, unitPrice: preco ?? undefined };

  const botaoSecundario = {
    display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: 48, padding: "0 20px", borderRadius: 999,
    border: `2px solid ${palette.navy}`, color: palette.navy, fontWeight: 700, textDecoration: "none",
  } as const;

  return (
    <div className="pdp-top">
      <style>{`
        .pdp-top { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 48px; align-items: start; }
        @media (max-width: 768px) { .pdp-top { grid-template-columns: 1fr; gap: 24px; } }
      `}</style>
      <ProductGallery key={selected?.id ?? product.id} images={imagens} alt={nome} />

      <div style={{ display: "grid", gap: 18 }}>
        {header}
        <RatingSummarySlot />
        <div style={{ display: "grid", gap: 6 }}>
          <PdpPriceBlock precos={precos} unidades={unidades} />
          {afterPrice}
          {sku && <p style={{ margin: 0, fontSize: 13, color: palette.gray600 }}>{`Código: ${sku}`}</p>}
        </div>

        {product.variants.length > 0 && selected && (
          <VariantPriceButtons variants={product.variants} selectedId={selected.id} onSelect={onSelect} retail={retail} />
        )}

        <div ref={alvo} style={{ display: "grid", gap: 10 }}>
          {compravel ? (
            <>
              <Comprar key={item.id} item={item} />
              <a href={whatsapp} target="_blank" rel="noopener" style={botaoSecundario}>Pedir pelo WhatsApp</a>
            </>
          ) : (
            <>
              {esgotado && <p style={{ margin: 0, fontWeight: 700, color: palette.gray600 }}>Esgotado</p>}
              <a href={whatsapp} target="_blank" rel="noopener" style={botaoSecundario}>
                {esgotado ? "Avisar no WhatsApp" : "Consultar no WhatsApp"}
              </a>
            </>
          )}
        </div>

        <ProductHighlights bullets={product.bullets} />
      </div>

      {compravel && precos && (
        <StickyBuyBar targetRef={alvo}>
          <span style={{ fontWeight: 800, fontSize: 18, color: palette.navy }}>
            {formatBRL(precos.pix)}
            {precos.descontoPix > 0 && <span style={{ fontWeight: 500, fontSize: 13, color: palette.gray600 }}> no Pix</span>}
          </span>
          <ComprarCompacto key={item.id} item={item} />
        </StickyBuyBar>
      )}
    </div>
  );
}
