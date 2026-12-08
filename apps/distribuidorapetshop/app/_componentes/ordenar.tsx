"use client";

import type { ReactNode } from "react";

/** Menu de ordenação em <details>: fecha ao escolher uma opção. Sem JS, os links seguem funcionando. */
export function Ordenar({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <details className="relative flex-1 sm:flex-none" onClick={(e) => {
      if ((e.target as HTMLElement).closest("a")) e.currentTarget.removeAttribute("open");
    }}>
      <summary className="flex h-10 cursor-pointer list-none items-center justify-center rounded-full border border-marca px-4 text-sm font-semibold text-marca">
        {rotulo}
      </summary>
      {children}
    </details>
  );
}
