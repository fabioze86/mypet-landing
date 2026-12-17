"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@mypet/core/components/cart-provider";
import type { ItemMenu } from "@/lib/menu";

const icone = "h-[26px] w-[26px] fill-none stroke-linha stroke-[1.8]";

export function BuscaCabecalho() {
  const [aberta, setAberta] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (aberta) campo.current?.focus(); }, [aberta]);
  return (
    <div className="flex items-center gap-2">
      <button ref={botao} type="button" onClick={() => setAberta((a) => !a)} aria-expanded={aberta} className="flex min-h-11 min-w-11 items-center justify-center gap-2 text-[15px]">
        <svg viewBox="0 0 24 24" className={icone} aria-hidden="true"><circle cx="10.5" cy="10.5" r="7" /><path d="M16 16l5.5 5.5" /></svg>
        <span className="max-md:sr-only">Buscar</span>
      </button>
      {aberta && (
        <form action="/busca" role="search" onKeyDown={(e) => { if (e.key === "Escape") { setAberta(false); botao.current?.focus(); } }} className="absolute inset-x-0 top-full z-20 border-b border-borda bg-white px-4 py-3">
          <input ref={campo} type="search" name="q" aria-label="Buscar produtos" placeholder="Buscar laço, bandana, tapete…"
            className="mx-auto block min-h-12 w-full max-w-[640px] rounded-full border-[1.5px] border-borda px-5 text-base" />
        </form>
      )}
    </div>
  );
}

export function CarrinhoCabecalho() {
  const { totalItems } = useCart();
  const rotulo = totalItems > 0 ? `Carrinho com ${totalItems} ${totalItems === 1 ? "item" : "itens"}` : "Carrinho vazio";
  return (
    <Link href="/cotacao" aria-label={rotulo} className="relative flex min-h-11 min-w-11 items-center justify-center gap-2 text-[15px]">
      <span className="max-md:sr-only" aria-hidden="true">Carrinho</span>
      <svg viewBox="0 0 24 24" className={icone} aria-hidden="true"><path d="M5 8h14l-1 13H6z" /><path d="M9 8V6a3 3 0 016 0v2" /></svg>
      {totalItems > 0 && (
        <span aria-hidden="true" className="absolute -right-2 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-cobalto text-xs font-bold text-white">
          {totalItems}
        </span>
      )}
    </Link>
  );
}

/** Item do menu com filhos ("Datas", "Dia a dia"): botão que abre um painel. */
export function PainelMenu({ item }: { item: ItemMenu }) {
  const [aberto, setAberto] = useState(false);
  const raiz = useRef<HTMLLIElement>(null);
  const gatilho = useRef<HTMLButtonElement>(null);
  const [topo, setTopo] = useState(0);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => { if (!raiz.current?.contains(e.target as Node)) setAberto(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAberto(false); };
    document.addEventListener("mousedown", fora);
    const fecha = () => setAberto(false);
    document.addEventListener("keydown", esc);
    window.addEventListener("scroll", fecha, true);
    window.addEventListener("resize", fecha);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", esc);
      window.removeEventListener("scroll", fecha, true);
      window.removeEventListener("resize", fecha);
    };
  }, [aberto]);
  return (
    <li ref={raiz} className="relative shrink-0">
      <button type="button" aria-expanded={aberto} ref={gatilho}
        onClick={() => { setTopo(gatilho.current?.getBoundingClientRect().bottom ?? 0); setAberto((a) => !a); }}
        className="block border-b-[3px] border-transparent pb-3 pt-4 text-base font-bold text-cobalto-noite hover:border-cobalto">
        {item.nome}
      </button>
      {aberto && (
        <ul style={{ "--topo": `${topo}px` } as React.CSSProperties}
          className="fixed inset-x-4 top-(--topo) z-20 md:absolute md:inset-x-auto md:left-1/2 md:top-full md:min-w-56 md:-translate-x-1/2 rounded-xl border border-borda bg-white p-2 shadow-lg">
          {item.href.startsWith("/") && (
            <li><Link href={item.href} className="block rounded-lg px-3 py-2.5 font-bold text-cobalto hover:bg-nevoa">Ver tudo em {item.nome}</Link></li>
          )}
          {item.filhos?.map((f) => (
            <li key={f.slug}><Link href={f.href} className="block rounded-lg px-3 py-2.5 hover:bg-nevoa">{f.nome}</Link></li>
          ))}
        </ul>
      )}
    </li>
  );
}
