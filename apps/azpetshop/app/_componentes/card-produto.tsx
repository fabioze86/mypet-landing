import Link from "next/link";
import type { CatalogProduct } from "@mypet/core/catalog-utils";
import { productPath } from "@mypet/core/features";
import { clientConfig } from "@/client.config";
import { DESCONTO_PIX, esgotado, precosDoCard } from "@/lib/card";
import { RETAIL } from "@/lib/empresa";
import { BotaoAdicionar, CompraRapida } from "./compra-rapida";

const whatsapp = (texto: string) => `https://wa.me/${RETAIL.consultWhatsApp}?text=${encodeURIComponent(texto)}`;
const botaoContorno =
  "grid min-h-11 w-full place-items-center rounded-full border-2 border-cobalto px-3 text-center text-[14px] font-bold leading-tight text-cobalto-noite transition hover:bg-nevoa";

/**
 * Card de produto da loja (home, categoria). Altura igual na grade: nome com 2 linhas fixas
 * e o bloco de preço + botão empurrado para o pé do card.
 */
export function CardProduto({ produto: p }: { produto: CatalogProduct }) {
  const href = productPath(p, clientConfig.features);
  const precos = precosDoCard(p);
  const semEstoque = esgotado(p);
  const compravel = !!precos && !semEstoque;
  const item = { id: p.id, name: p.name, sku: p.sku, brand: p.brand, img: p.img, unitPrice: p.salePrice ?? undefined };
  return (
    <article className="group flex h-full flex-col">
      <div className="relative aspect-square overflow-hidden rounded-md bg-[#F3F4F8]">
        <Link href={href} tabIndex={-1} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element -- imagens do Storage do hub, host variável */}
          <img src={p.img} alt="" loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]" />
        </Link>
        <div className="absolute right-2.5 top-2.5 flex flex-col items-end gap-1">
          {p.badge && <span className="rounded bg-alfinete px-2 py-0.5 text-[13px] font-bold text-linha">{p.badge.label}</span>}
          {compravel && (
            <span className="rounded bg-pix px-2 py-0.5 text-[12px] font-bold uppercase text-white">
              {Math.round(DESCONTO_PIX * 100)}% off no Pix
            </span>
          )}
        </div>
        {compravel && !p.hasVariants && <CompraRapida item={item} />}
      </div>

      <h3 className="mt-2.5 line-clamp-2 min-h-[2lh] text-[15px] font-medium leading-snug">
        <Link href={href} className="hover:underline focus-visible:outline-offset-[-3px]">{p.name}</Link>
      </h3>

      <div className="mt-auto flex flex-col gap-3 pt-2">
        {semEstoque ? (
          <p className="text-[15px] font-bold text-cinza">Esgotado</p>
        ) : precos ? (
          <div>
            <p className="leading-tight text-cobalto-noite">
              {precos.aPartir && <span className="mr-1 text-[13px] font-medium text-cinza">a partir de</span>}
              <span className="text-[22px] font-extrabold">{precos.pix}</span>
              <span className="ml-1 text-[13px] font-medium text-cinza">no Pix</span>
            </p>
            <p className="text-[13px] text-cinza">{precos.cartao}</p>
            {precos.peca && <p className="so-pet text-[13px] font-medium text-cobalto-noite">{precos.peca}</p>}
          </div>
        ) : (
          <p className="text-[15px] font-bold text-cinza">Preço sob consulta</p>
        )}

        {!compravel ? (
          <a
            href={whatsapp(`Olá! Quero saber do produto ${p.name}${p.sku ? ` (cód. ${p.sku})` : ""}.`)}
            target="_blank"
            rel="noopener"
            className={botaoContorno}
          >
            {semEstoque ? "Avisar no WhatsApp" : "Consultar preço no WhatsApp"}
          </a>
        ) : p.hasVariants ? (
          <Link href={href} aria-label={`Escolher opções: ${p.name}`} className={botaoContorno}>
            Escolher opções
          </Link>
        ) : (
          <BotaoAdicionar item={item} />
        )}
      </div>
    </article>
  );
}
