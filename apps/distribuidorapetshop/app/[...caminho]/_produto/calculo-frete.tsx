"use client";

import { useEffect, useState } from "react";
import { formatCep, onlyDigits } from "@mypet/core/br-validation";
import { formatBRL } from "@mypet/core/catalog-utils";
import type { ShippingOption } from "@mypet/core/melhor-envio";
import { cotarFrete } from "../../checkout/actions";

export function CalculoFrete({ id, qtd }: { id: string; qtd: number }) {
  const [cep, setCep] = useState("");
  const [opcoes, setOpcoes] = useState<ShippingOption[]>([]);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  // Variação ou quantidade mudou: a cotação anterior não vale mais.
  useEffect(() => {
    setOpcoes([]);
    setErro("");
  }, [id, qtd]);

  async function calcular(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setOpcoes([]);
    setOcupado(true);
    try {
      const r = await cotarFrete({ items: [{ id, qty: qtd }], cep: onlyDigits(cep) });
      if (r.ok) setOpcoes(r.options);
      else setErro(r.error);
    } catch {
      setErro("Não conseguimos calcular o frete agora. Tente novamente.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <form onSubmit={calcular} className="mt-4 rounded-lg border border-borda p-4">
      <label className="text-sm font-semibold text-texto" htmlFor="cep-frete">Calcular frete e prazo</label>
      <div className="mt-2 flex gap-2">
        <input id="cep-frete" value={cep} onChange={(e) => setCep(formatCep(e.target.value) || e.target.value)} inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" className="h-10 flex-1 rounded-lg border border-borda px-3 text-sm" />
        <button type="submit" disabled={ocupado} className="h-10 rounded-full bg-marca px-4 text-sm font-semibold text-white disabled:opacity-50">{ocupado ? "…" : "Calcular"}</button>
      </div>
      <a href="https://buscacepinter.correios.com.br/" target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs text-marca underline">Não sei meu CEP</a>
      {erro && <p role="alert" className="mt-2 text-sm text-destaque">{erro}</p>}
      {opcoes.length > 0 && (
        <ul className="mt-3 grid gap-1 text-sm">
          {opcoes.map((o) => (
            <li key={o.serviceId} className="flex justify-between gap-2">
              <span>{`${o.company} ${o.name}`.trim()}{o.deliveryDays ? ` — até ${o.deliveryDays} dias úteis` : ""}</span>
              <b>{formatBRL(o.price)}</b>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
