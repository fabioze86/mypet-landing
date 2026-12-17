import Link from "next/link";
import type { CatalogProduct } from "@mypet/core/catalog-utils";
import { productPath } from "@mypet/core/features";
import { clientConfig } from "@/client.config";
import { esgotado, linhasDePreco } from "@/lib/card";
import { CompraRapida } from "./compra-rapida";

export function CardProduto({ produto: p }: { produto: CatalogProduct }) {
  const href = productPath(p, clientConfig.features);
  const precos = linhasDePreco(p);
  const semEstoque = esgotado(p);
  return (
    <article className="group">
      <div className="relative aspect-square overflow-hidden rounded-md bg-[#F3F4F8]">
        <Link href={href} tabIndex={-1} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element -- imagens do Storage do hub, host variável */}
          <img src={p.img} alt="" loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]" />
        </Link>
        {p.badge && <span className="absolute left-2.5 top-2.5 rounded bg-alfinete px-2 py-0.5 text-[13px] font-bold text-white">{p.badge.label}</span>}
        {!semEstoque &&
          (p.hasVariants ? (
            <Link
              href={href}
              aria-label={`Escolher opções: ${p.name}`}
              className="absolute inset-x-2.5 bottom-2.5 grid min-h-11 place-items-center rounded-full bg-cobalto font-bold text-white"
            >
              Escolher opções
            </Link>
          ) : (
            <CompraRapida item={{ id: p.id, name: p.name, sku: p.sku, brand: p.brand, img: p.img, unitPrice: p.salePrice ?? undefined }} />
          ))}
      </div>
      <h3 className="mt-2.5 text-[15px] font-medium leading-snug">
        <Link href={href} className="hover:underline focus-visible:outline-offset-[-3px]">{p.name}</Link>
      </h3>
      {p.sku && <span className="text-[13px] text-cinza">{p.sku}</span>}
      {semEstoque ? (
        <p className="mt-0.5 text-[15px] font-bold text-alfinete">Esgotado</p>
      ) : (
        precos && (
          <p className="mt-0.5 text-[15px] font-bold text-cobalto-noite">
            <span className="so-pet">{precos.pet}</span>
            <span className="so-tutor">{precos.tutor}</span>
          </p>
        )
      )}
    </article>
  );
}
