"use client";

import { useEffect, type KeyboardEvent, type RefObject } from "react";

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

type Opcoes = {
  aberto: boolean;
  fechar: () => void;
  /** Botão que abriu o diálogo: recebe o foco de volta ao fechar. */
  abridor: RefObject<HTMLElement | null>;
  /** Elemento que recebe o foco ao abrir. */
  inicial: RefObject<HTMLElement | null>;
  /** Contêiner onde o Tab fica preso. */
  raiz: RefObject<HTMLElement | null>;
};

/**
 * Comportamento comum das gavetas: foco para dentro ao abrir, prisão de foco com Tab/Shift+Tab,
 * Esc fecha, foco volta ao botão e a rolagem do body fica travada (e sempre restaurada).
 * Devolve o `onKeyDown` do elemento com role="dialog".
 */
export function useDialogo({ aberto, fechar, abridor, inicial, raiz }: Opcoes) {
  useEffect(() => {
    if (!aberto) return;
    const botao = abridor.current;
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    inicial.current?.focus();
    return () => {
      document.body.style.overflow = overflowAnterior;
      botao?.focus();
    };
  }, [aberto, abridor, inicial]);

  return function aoTeclar(e: KeyboardEvent<HTMLElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      fechar();
      return;
    }
    const r = raiz.current;
    if (e.key !== "Tab" || !r) return;
    const itens = focaveis(r);
    if (itens.length === 0) return;
    const primeiro = itens[0];
    const ultimo = itens[itens.length - 1];
    const atual = document.activeElement;
    if (e.shiftKey && (atual === primeiro || !r.contains(atual))) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && (atual === ultimo || !r.contains(atual))) {
      e.preventDefault();
      primeiro.focus();
    }
  };
}
