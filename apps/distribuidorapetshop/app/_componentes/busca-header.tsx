"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { formatBRL } from "@mypet/core/catalog-utils";
import { IconeBusca } from "./icones";

type Sugestao = { nome: string; href: string; img: string; preco: number };

export function BuscaHeader() {
  const [termo, setTermo] = useState("");
  const [sugestoes, setSugestoes] = useState<Sugestao[]>([]);
  const [aberto, setAberto] = useState(false);
  const [ativo, setAtivo] = useState(-1);
  const router = useRouter();
  const lista = useId();
  const prefixo = useId();
  const blurTimer = useRef<number | undefined>(undefined);
  const idOpcao = (i: number) => `${prefixo}-opt-${i}`;
  const visivel = aberto && sugestoes.length > 0;

  useEffect(() => () => window.clearTimeout(blurTimer.current), []);

  useEffect(() => {
    const q = termo.trim();
    if (q.length < 2) {
      setSugestoes([]);
      setAtivo(-1);
      return;
    }
    const ctrl = new AbortController();
    const t = window.setTimeout(async () => {
      try {
        const r = await fetch(`/api/sugestoes?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        const json = r.ok ? ((await r.json()) as { itens?: Sugestao[] }) : { itens: [] };
        setSugestoes(json.itens ?? []);
        setAtivo(-1);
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

  function aoTeclar(e: React.KeyboardEvent<HTMLInputElement>) {
    const n = sugestoes.length;
    if (e.key === "Escape") {
      setAberto(false);
      setAtivo(-1);
    } else if (e.key === "ArrowDown" && n > 0) {
      e.preventDefault();
      if (!visivel) {
        setAberto(true);
        setAtivo(0);
      } else {
        setAtivo((i) => (i + 1) % n);
      }
    } else if (e.key === "ArrowUp" && n > 0) {
      e.preventDefault();
      if (!visivel) setAberto(true);
      setAtivo((i) => (i <= 0 ? n - 1 : i - 1));
    } else if (e.key === "Enter" && visivel && ativo >= 0 && sugestoes[ativo]) {
      e.preventDefault();
      router.push(sugestoes[ativo].href);
    }
  }

  return (
    <form action="/busca" method="get" role="search" className="relative flex-1">
      <label className="flex h-11 items-center gap-2 rounded-lg bg-fundo px-3">
        <IconeBusca />
        <input
          name="q"
          type="search"
          role="combobox"
          aria-label="Buscar produtos"
          aria-autocomplete="list"
          aria-expanded={visivel}
          aria-controls={lista}
          aria-activedescendant={visivel && ativo >= 0 ? idOpcao(ativo) : undefined}
          autoComplete="off"
          placeholder="O que você procura?"
          value={termo}
          onChange={(e) => {
            setTermo(e.target.value);
            setAtivo(-1);
          }}
          onKeyDown={aoTeclar}
          onBlur={() => {
            window.clearTimeout(blurTimer.current);
            blurTimer.current = window.setTimeout(() => setAberto(false), 150);
          }}
          onFocus={() => sugestoes.length > 0 && setAberto(true)}
          className="h-full w-full bg-transparent text-sm outline-none placeholder:text-texto-suave"
        />
      </label>
      {visivel && (
        <ul id={lista} role="listbox" className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-lg bg-white shadow-lg">
          {sugestoes.map((s, i) => (
            <li key={s.href} id={idOpcao(i)} role="option" aria-selected={i === ativo} className={i === ativo ? "bg-fundo" : undefined}>
              <Link href={s.href} tabIndex={-1} className="flex items-center gap-3 px-3 py-2 hover:bg-fundo">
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
