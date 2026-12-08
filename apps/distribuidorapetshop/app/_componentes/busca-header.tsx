"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { formatBRL } from "@mypet/core/catalog-utils";
import { IconeBusca } from "./icones";

type Sugestao = { nome: string; href: string; img: string; preco: number };

export function BuscaHeader() {
  const [termo, setTermo] = useState("");
  const [sugestoes, setSugestoes] = useState<Sugestao[]>([]);
  const [aberto, setAberto] = useState(false);
  const lista = useId();

  useEffect(() => {
    const q = termo.trim();
    if (q.length < 2) {
      setSugestoes([]);
      return;
    }
    const ctrl = new AbortController();
    const t = window.setTimeout(async () => {
      try {
        const r = await fetch(`/api/sugestoes?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        const json = (await r.json()) as { itens: Sugestao[] };
        setSugestoes(json.itens);
        setAberto(true);
      } catch {
        // Sem sugestão a busca normal continua funcionando.
      }
    }, 250);
    return () => {
      window.clearTimeout(t);
      ctrl.abort();
    };
  }, [termo]);

  return (
    <form action="/busca" method="get" role="search" className="relative flex-1" onKeyDown={(e) => e.key === "Escape" && setAberto(false)}>
      <label className="flex h-11 items-center gap-2 rounded-lg bg-fundo px-3">
        <IconeBusca />
        <input
          name="q"
          type="search"
          role="combobox"
          aria-label="Buscar produtos"
          aria-autocomplete="list"
          aria-expanded={aberto && sugestoes.length > 0}
          aria-controls={lista}
          autoComplete="off"
          placeholder="O que você procura?"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          onBlur={() => window.setTimeout(() => setAberto(false), 150)}
          onFocus={() => sugestoes.length > 0 && setAberto(true)}
          className="h-full w-full bg-transparent text-sm outline-none placeholder:text-texto-suave"
        />
      </label>
      {aberto && sugestoes.length > 0 && (
        <ul id={lista} role="listbox" className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-lg bg-white shadow-lg">
          {sugestoes.map((s) => (
            <li key={s.href} role="option" aria-selected={false}>
              <Link href={s.href} className="flex items-center gap-3 px-3 py-2 hover:bg-fundo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.img} alt="" width={40} height={40} className="h-10 w-10 object-contain" />
                <span className="flex-1 text-sm text-texto">{s.nome}</span>
                <span className="text-sm font-bold text-marca">{formatBRL(s.preco)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
