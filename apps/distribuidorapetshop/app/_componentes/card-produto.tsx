import Image from "next/image";
import Link from "next/link";
import { formatBRL } from "@mypet/core/catalog-utils";
import { installmentLabel } from "@mypet/core/retail";
import { RETAIL } from "@/lib/empresa";
import { urlProduto } from "@/lib/seo-loja";
import type { ItemVitrine } from "@/lib/vitrine";
import { BotaoCesta } from "./botao-cesta";

export function CardProduto({ item, prioridade = false }: { item: ItemVitrine; prioridade?: boolean }) {
  const href = urlProduto(item.slug);
  const parcela = item.emEstoque ? installmentLabel(item.preco, RETAIL.installments) : null;

  return (
    <article className="relative flex h-full flex-col rounded-lg bg-white p-3 shadow-[0_1px_3px_rgba(0,0,0,0.08)] transition-shadow hover:shadow-md">
      {item.descontoPct !== null && (
        <span className="absolute left-1/2 top-0 -translate-x-1/2 rounded-b-md bg-destaque-claro px-2 py-0.5 text-[11px] font-semibold text-destaque">
          Oferta -{item.descontoPct}%
        </span>
      )}
      <Link href={href} className="mt-4 block aspect-square overflow-hidden" tabIndex={-1} aria-hidden="true">
        <Image
          src={item.img}
          alt=""
          width={300}
          height={300}
          sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 200px"
          className="h-full w-full object-contain"
          priority={prioridade}
          unoptimized={item.img.endsWith(".svg")}
        />
      </Link>
      <Link href={href} className="mt-2 line-clamp-2 min-h-10 text-sm font-medium leading-5 text-texto hover:text-marca">
        {item.nome}
      </Link>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="truncate text-[11px] font-bold uppercase italic text-texto">{item.marca ?? " "}</span>
        <BotaoCesta item={item} />
      </div>
      <div className="mt-auto border-t border-borda pt-2">
        {item.precoDe !== null && (
          <p className="text-xs text-texto-suave">
            <s>{formatBRL(item.precoDe)}</s> <span className="font-semibold text-destaque">↓ {item.descontoPct}%</span>
          </p>
        )}
        <p className="text-xl font-bold text-marca">
          {item.temVariacoes && <span className="mr-1 text-xs font-medium text-texto-suave">a partir de</span>}
          {formatBRL(item.preco)}
        </p>
        {parcela && <p className="text-xs text-texto-suave">{parcela}</p>}
        {!item.emEstoque && <p className="text-xs font-semibold text-texto-suave">Indisponível</p>}
      </div>
    </article>
  );
}
