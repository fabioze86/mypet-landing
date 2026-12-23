"use client";

import Link from "next/link";
import { useState } from "react";
import type { NoLoja } from "@/lib/categorias";
import { urlCategoria } from "@/lib/seo-loja";

/** Barra de departamentos com mega menu por CSS (hover e foco de teclado), sem JS. */
export function MenuDepartamentos({ arvore }: { arvore: NoLoja[] }) {
  // Painel fechado com Esc: some mesmo com foco/hover até o usuário sair do item.
  const [fechado, setFechado] = useState<string | null>(null);
  return (
    <nav aria-label="Departamentos" className="hidden border-t border-borda bg-white desktop:block">
      {/* O painel se prende à barra (ul relative), não ao item: assim nunca passa da borda da tela.
          Os itens ocupam a altura toda da barra para o mouse chegar ao painel sem vão. */}
      <ul className="relative mx-auto flex max-w-6xl items-stretch gap-8 px-4">
        <li className="flex">
          <Link href="/busca?oferta=1" className="flex items-center py-2.5 text-sm font-semibold text-destaque">Ofertas</Link>
        </li>
        {arvore.map((dep) => (
          <li
            key={dep.id}
            className="group flex"
            onMouseLeave={() => setFechado((f) => (f === dep.id ? null : f))}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFechado((f) => (f === dep.id ? null : f));
            }}
            onKeyDown={(e) => {
              if (e.key !== "Escape" || dep.filhos.length === 0) return;
              setFechado(dep.id);
              e.currentTarget.querySelector<HTMLAnchorElement>(":scope > a")?.focus();
            }}
          >
            <Link href={urlCategoria(dep.slug)} className="flex items-center py-2.5 text-sm text-texto group-hover:text-marca">
              {dep.nome}
            </Link>
            {dep.filhos.length > 0 && (
              <div
                className={`invisible absolute inset-x-4 top-full z-50 rounded-b-lg border-t-2 border-marca bg-white p-5 opacity-0 shadow-lg transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 ${fechado === dep.id ? "invisible! opacity-0!" : ""}`}
              >
                <div className="grid grid-cols-4 gap-6">
                  {dep.filhos.map((sub) => (
                    <div key={sub.id}>
                      <Link href={urlCategoria(sub.slug)} className="text-sm font-bold text-marca hover:underline">{sub.nome}</Link>
                      {sub.filhos.length > 0 && (
                        <ul className="mt-2 space-y-1">
                          {sub.filhos.map((f) => (
                            <li key={f.id}>
                              <Link href={urlCategoria(f.slug)} className="text-sm text-texto-suave hover:text-marca">{f.nome}</Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
                <Link href={urlCategoria(dep.slug)} className="mt-4 inline-block text-sm font-semibold text-destaque hover:underline">
                  + Ver todos os produtos de {dep.nome}
                </Link>
              </div>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
