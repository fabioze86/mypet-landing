"use client";

import Link from "next/link";
import { useState } from "react";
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

export function MenuMobile({ arvore }: { arvore: NoLoja[] }) {
  const [aberto, setAberto] = useState(false);
  const fechar = () => setAberto(false);
  return (
    <div className="md:hidden">
      <button type="button" onClick={() => setAberto(true)} aria-label="Abrir menu de departamentos" aria-expanded={aberto} className="flex h-10 w-10 items-center justify-center text-marca">
        <IconeMenu />
      </button>
      {aberto && (
        <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Departamentos">
          <div className="h-full w-[85%] max-w-sm overflow-y-auto bg-white p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-base font-bold text-marca">Departamentos</span>
              <button type="button" onClick={fechar} aria-label="Fechar menu" className="h-10 w-10 text-2xl leading-none">×</button>
            </div>
            <Link href="/busca?oferta=1" onClick={fechar} className="block py-2 text-sm font-semibold text-destaque">Ofertas</Link>
            {arvore.map((n) => (
              <Ramo key={n.id} no={n} fechar={fechar} />
            ))}
          </div>
          <button type="button" aria-label="Fechar menu" onClick={fechar} className="flex-1 bg-black/40" />
        </div>
      )}
    </div>
  );
}
