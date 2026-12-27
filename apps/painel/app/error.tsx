"use client";

import { Botao, Cartao } from "./_componentes/ui";

export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return (
    <Cartao titulo="O painel está indisponível">
      <p className="mb-4 text-sm text-slate-600">Tente de novo em alguns instantes.</p>
      <Botao onClick={reset}>Tentar de novo</Botao>
    </Cartao>
  );
}
