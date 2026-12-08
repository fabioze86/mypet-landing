"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { NoLoja } from "@/lib/categorias";
import { urlCategoria } from "@/lib/seo-loja";
import { IconeMenu } from "./icones";

function Ramo({ no, fechar }: { no: NoLoja; fechar: () => void }) {
  if (no.filhos.length === 0) {
    return (
      <Link href={urlCategoria(no.slug)} onClick={fechar} className="block py-2 text-sm text-texto">{no.nome}</Link>
    );
  }
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center justify-between py-2 text-sm font-semibold text-texto">
        {no.nome}
        <span aria-hidden="true" className="transition group-open:rotate-90">›</span>
      </summary>
      <div className="border-l border-borda pl-3">
        <Link href={urlCategoria(no.slug)} onClick={fechar} className="block py-2 text-sm font-semibold text-marca">Ver todos</Link>
        {no.filhos.map((f) => (
          <Ramo key={f.id} no={f} fechar={fechar} />
        ))}
      </div>
    </details>
  );
}

// Mesma condição da variante `desktop` em globals.css.
const MIDIA_DESKTOP = "(min-width: 64rem) and (hover: hover)";

const FOCAVEIS = 'a[href], button:not([disabled]), summary, input, [tabindex]:not([tabindex="-1"])';

function oculto(el: HTMLElement): boolean {
  // Conteúdo de <details> fechado não recebe foco; o <summary> do próprio details sim.
  for (let n: HTMLElement | null = el; n; n = n.parentElement) {
    const pai = n.parentElement;
    if (pai?.tagName === "DETAILS" && !(pai as HTMLDetailsElement).open && n.tagName !== "SUMMARY") return true;
  }
  return false;
}

function focaveis(raiz: HTMLElement): HTMLElement[] {
  return Array.from(raiz.querySelectorAll<HTMLElement>(FOCAVEIS)).filter((el) => el.tabIndex >= 0 && !oculto(el));
}

export function MenuMobile({ arvore }: { arvore: NoLoja[] }) {
  const [aberto, setAberto] = useState(false);
  const botaoAbrir = useRef<HTMLButtonElement>(null);
  const botaoFechar = useRef<HTMLButtonElement>(null);
  const gaveta = useRef<HTMLDivElement>(null);
  const fechar = () => setAberto(false);
  const pathname = usePathname();

  // Fecha ao mudar de rota.
  useEffect(() => {
    setAberto(false);
  }, [pathname]);

  // Fecha quando a navegação desktop passa a ser a ativa (restaura a rolagem do body).
  useEffect(() => {
    const mq = window.matchMedia(MIDIA_DESKTOP);
    const aoMudar = (e: { matches: boolean }) => {
      if (e.matches) setAberto(false);
    };
    if (mq.matches) setAberto(false);
    mq.addEventListener("change", aoMudar);
    return () => mq.removeEventListener("change", aoMudar);
  }, []);

  useEffect(() => {
    if (!aberto) return;
    const abridor = botaoAbrir.current;
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    botaoFechar.current?.focus();
    return () => {
      document.body.style.overflow = overflowAnterior;
      abridor?.focus();
    };
  }, [aberto]);

  function aoTeclar(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      fechar();
      return;
    }
    if (e.key !== "Tab" || !gaveta.current) return;
    const itens = focaveis(gaveta.current);
    if (itens.length === 0) return;
    const primeiro = itens[0];
    const ultimo = itens[itens.length - 1];
    const atual = document.activeElement;
    if (e.shiftKey && (atual === primeiro || !gaveta.current.contains(atual))) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && (atual === ultimo || !gaveta.current.contains(atual))) {
      e.preventDefault();
      primeiro.focus();
    }
  }

  return (
    <div className="sem-desktop:hidden">
      <button type="button" ref={botaoAbrir} onClick={() => setAberto(true)} aria-label="Abrir menu de departamentos" aria-expanded={aberto} className="flex h-10 w-10 items-center justify-center text-marca">
        <IconeMenu />
      </button>
      {aberto && (
        <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Departamentos" onKeyDown={aoTeclar}>
          <div ref={gaveta} className="h-full w-[85%] max-w-sm overflow-y-auto bg-white p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-base font-bold text-marca">Departamentos</span>
              <button type="button" ref={botaoFechar} onClick={fechar} aria-label="Fechar menu" className="h-10 w-10 text-2xl leading-none">×</button>
            </div>
            <Link href="/busca?oferta=1" onClick={fechar} className="block py-2 text-sm font-semibold text-destaque">Ofertas</Link>
            {arvore.map((n) => (
              <Ramo key={n.id} no={n} fechar={fechar} />
            ))}
          </div>
          <button type="button" tabIndex={-1} aria-label="Fechar menu" onClick={fechar} className="flex-1 bg-black/40" />
        </div>
      )}
    </div>
  );
}
