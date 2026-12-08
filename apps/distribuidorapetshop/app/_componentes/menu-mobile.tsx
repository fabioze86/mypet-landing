"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { NoLoja } from "@/lib/categorias";
import { urlCategoria } from "@/lib/seo-loja";
import { IconeMenu } from "./icones";
import { useDialogo } from "./use-dialogo";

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

// Lê o pathname isoladamente: em rota dinâmica `usePathname` suspende, e assim só este filho
// (que renderiza null) fica fora do shell estático, não o botão do menu.
function FecharAoNavegar({ aoMudar }: { aoMudar: () => void }) {
  const pathname = usePathname();
  const anterior = useRef(pathname);
  useEffect(() => {
    if (anterior.current === pathname) return;
    anterior.current = pathname;
    aoMudar();
  }, [pathname, aoMudar]);
  return null;
}

export function MenuMobile({ arvore }: { arvore: NoLoja[] }) {
  const [aberto, setAberto] = useState(false);
  const botaoAbrir = useRef<HTMLButtonElement>(null);
  const botaoFechar = useRef<HTMLButtonElement>(null);
  const gaveta = useRef<HTMLDivElement>(null);
  const fechar = useCallback(() => setAberto(false), []);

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

  const aoTeclar = useDialogo({ aberto, fechar, abridor: botaoAbrir, inicial: botaoFechar, raiz: gaveta });

  return (
    <div className="sem-desktop:hidden">
      <Suspense fallback={null}>
        <FecharAoNavegar aoMudar={fechar} />
      </Suspense>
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
