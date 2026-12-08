import Link from "next/link";
import { Suspense } from "react";
import { formatWhatsapp } from "@mypet/core/br-validation";
import { getArvoreLoja } from "@/lib/categorias-server";
import { FAIXA_TOPO, linkWhatsApp } from "@/lib/config-loja";
import { EMPRESA } from "@/lib/empresa";
import { BuscaHeader } from "./busca-header";
import { CestaHeader } from "./cesta-header";
import { IconeWhatsApp } from "./icones";
import { Logo } from "./logo";
import { MenuDepartamentos } from "./menu-departamentos";
import { MenuMobile } from "./menu-mobile";

export async function Cabecalho() {
  const arvore = await getArvoreLoja();
  return (
    <>
      <div className="bg-destaque text-sm text-white">
        <Link href={FAIXA_TOPO.href} className="mx-auto block max-w-6xl px-4 py-2 text-center font-medium">
          {FAIXA_TOPO.texto} ›
        </Link>
      </div>
      <div className="hidden bg-marca-escuro text-xs text-white md:block">
        <div className="mx-auto flex max-w-6xl justify-end gap-6 px-4 py-1.5">
          <a href={linkWhatsApp()} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 hover:underline">
            <IconeWhatsApp /> WhatsApp {formatWhatsapp(EMPRESA.whatsapp)}
          </a>
          <span>{EMPRESA.horario}</span>
        </div>
      </div>
      <header className="sticky top-0 z-40 bg-white shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 desktop:gap-6">
          <Suspense fallback={null}>
            <MenuMobile arvore={arvore} />
          </Suspense>
          <Link href="/" aria-label="Distribuidora Pet Shop — página inicial" className="shrink-0">
            <Logo />
          </Link>
          <div className="hidden flex-1 desktop:block">
            <BuscaHeader />
          </div>
          <a href={linkWhatsApp("Olá! Quero acompanhar meu pedido.")} target="_blank" rel="noopener noreferrer" className="ml-auto hidden text-xs leading-tight text-texto desktop:block desktop:ml-0">
            <span className="block text-texto-suave">Já comprou?</span>
            <span className="block font-semibold text-marca">Acompanhar pedido</span>
          </a>
          <div className="ml-auto desktop:ml-0">
            <CestaHeader />
          </div>
        </div>
        <div className="px-4 pb-3 sem-desktop:hidden">
          <BuscaHeader />
        </div>
        <MenuDepartamentos arvore={arvore} />
      </header>
    </>
  );
}
