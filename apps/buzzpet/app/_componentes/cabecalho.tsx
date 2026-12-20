import Link from "next/link";
import { getMenuLoja } from "@/lib/arvore-server";
import { LOJA } from "@/lib/loja-config";
import type { ItemMenu } from "@/lib/menu";
import { BuscaCabecalho, CarrinhoCabecalho, PainelMenu } from "./cabecalho-cliente";
import { ChavePublico } from "./chave-publico";
import { Logo } from "./logo";
import { IconesRedes } from "./icones-redes";

export function CabecalhoVisual({ menu, curto = false }: { menu: ItemMenu[]; curto?: boolean }) {
  return (
    <header className="relative bg-white">
      {!curto && (
        <div className="bg-cobalto-noite text-sm text-white">
          <div className="mx-auto grid min-h-[46px] max-w-[1240px] grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5 px-4 py-1.5 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:px-6">
            <div className="hidden md:block"><IconesRedes /></div>
            <p className="col-span-2 row-start-2 text-center text-[13px] md:col-span-1 md:row-start-1 md:text-sm">
              <b className="text-fita">{LOJA.avisoTopo.destaque}</b> {LOJA.avisoTopo.resto}
            </p>
            <div className="justify-self-start md:justify-self-end"><ChavePublico /></div>
          </div>
        </div>
      )}
      <div className="mx-auto grid max-w-[1240px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-4 py-3 md:px-6 md:py-[18px]">
        <div>{!curto && <BuscaCabecalho />}</div>
        <Link href="/" aria-label={`${LOJA.marca}, página inicial`}><Logo altura={curto ? 40 : 54} /></Link>
        <div className="justify-self-end"><CarrinhoCabecalho /></div>
      </div>
      {!curto && menu.length > 0 && (
        <nav aria-label="Menu principal" className="border-y border-borda">
          <ul className="mx-auto flex max-w-[1240px] gap-[clamp(14px,2.4vw,40px)] overflow-x-auto px-4 md:overflow-visible [scrollbar-width:none] md:justify-center md:px-6 [&::-webkit-scrollbar]:hidden">
            {menu.map((m) =>
              m.filhos?.length ? (
                <PainelMenu key={m.slug} item={m} />
              ) : (
                <li key={m.slug} className="shrink-0">
                  <Link href={m.href} className="block border-b-[3px] border-transparent pb-3 pt-4 text-base font-bold text-cobalto-noite hover:border-cobalto">
                    {m.nome}
                  </Link>
                </li>
              ),
            )}
          </ul>
        </nav>
      )}
    </header>
  );
}

export async function Cabecalho({ curto = false }: { curto?: boolean }) {
  const menu = curto ? [] : await getMenuLoja();
  return <CabecalhoVisual menu={menu} curto={curto} />;
}
