// apps/azpetshop/app/programada/[token]/gerenciar.tsx
"use client";

import { useState, useTransition } from "react";
import { intervalLabel } from "@mypet/core/retail-programada";
import type { Acao, ProgramadaView } from "@mypet/core/retail-programada-manage";
import { clientConfig } from "@/client.config";
import { acaoProgramada, novoCartao } from "./actions";

const { palette: P } = clientConfig;
const data = (iso: string) => iso.split("-").reverse().join("/");
const STATUS: Record<string, string> = { ativa: "Ativa", pausada: "Pausada", cancelada: "Cancelada", aguardando_pagamento: "Aguardando pagamento", expirada: "Não concluída" };
const botao = { padding: "10px 16px", borderRadius: 100, border: `1.5px solid ${P.gray200}`, background: P.white, fontWeight: 800, cursor: "pointer" } as const;

export function Gerenciar({ token, view, intervals }: { token: string; view: ProgramadaView; intervals: number[] }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState("");
  const [confirmarCancelamento, setConfirmarCancelamento] = useState(false);

  const executar = (acao: Acao, ok: string) =>
    start(async () => {
      setMsg("");
      const r = await acaoProgramada(token, acao);
      setMsg(r.ok ? ok : r.error);
    });

  const cartao = () =>
    start(async () => {
      setMsg("");
      const r = await novoCartao(token);
      if (r.ok) window.location.assign(r.paymentUrl);
      else setMsg(r.error);
    });

  const ativa = view.status === "ativa";
  // Antes de o 1º pagamento ser confirmado nada pode mudar (o servidor recusa); a tela também não oferece.
  const confirmando = ativa && view.entregas < 1;
  const podeCartao = (ativa || view.canResume) && !confirmando;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section style={{ background: P.white, border: `1px solid ${P.gray200}`, borderRadius: 16, padding: 20 }}>
        <p><b>Situação:</b> {STATUS[view.status] ?? view.status}</p>
        {(ativa || view.status === "pausada") && <p><b>Frequência:</b> {intervalLabel(view.intervalWeeks)}</p>}
        {ativa && <p><b>Próxima cobrança:</b> {data(view.nextChargeDate)} (avisamos por e-mail 3 dias antes)</p>}
        <p><b>Entregas pagas:</b> {view.entregas}</p>
        {confirmando && <p style={{ fontSize: 13, color: P.gray600 }}>Sua primeira entrega ainda está sendo confirmada. Volte em alguns minutos para fazer mudanças.</p>}
      </section>

      <section style={{ background: P.white, border: `1px solid ${P.gray200}`, borderRadius: 16, padding: 20, display: "grid", gap: 10 }}>
        <h2 style={{ fontSize: 16, fontWeight: 900, color: P.navy }}>Itens</h2>
        {view.items.map((i) => (
          <div key={i.productId} style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ flex: 1 }}>{i.name}</span>
            {view.canChangeQty ? (
              <select
                aria-label={`Quantidade de ${i.name}`}
                value={String(i.qty)}
                disabled={pending}
                onChange={(e) => executar({ tipo: "quantidade", productId: i.productId, qty: Number(e.target.value) }, "Quantidade atualizada.")}
              >
                {view.items.length > 1 && <option value="0">Remover</option>}
                {Array.from({ length: Math.max(10, i.qty) }, (_, k) => k + 1).map((n) => (
                  <option key={n} value={String(n)}>{n}</option>
                ))}
              </select>
            ) : (
              <b>{i.qty}x</b>
            )}
          </div>
        ))}
        {view.canChange && !view.canChangeQty && (
          <p style={{ fontSize: 12, color: P.gray600 }}>A quantidade não pode mudar agora (a próxima entrega já foi fechada ou há uma troca de cartão em andamento).</p>
        )}
      </section>

      {view.canChange && (
        <section style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button type="button" style={botao} disabled={pending} onClick={() => executar({ tipo: "pular" }, "Próxima entrega pulada.")}>Pular a próxima</button>
          <button type="button" style={botao} disabled={pending} onClick={() => executar({ tipo: "adiar", semanas: 1 }, "Entrega adiada 1 semana.")}>Adiar 1 semana</button>
          <button type="button" style={botao} disabled={pending} onClick={() => executar({ tipo: "adiar", semanas: 2 }, "Entrega adiada 2 semanas.")}>Adiar 2 semanas</button>
          <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
            Frequência
            <select aria-label="Frequência" value={String(view.intervalWeeks)} disabled={pending} onChange={(e) => executar({ tipo: "intervalo", weeks: Number(e.target.value) }, "Frequência atualizada. Vale a partir da próxima entrega.")}>
              {intervals.map((w) => <option key={w} value={String(w)}>{intervalLabel(w)}</option>)}
            </select>
          </label>
        </section>
      )}

      {podeCartao && (
        <button type="button" style={botao} disabled={pending} onClick={cartao}>
          {view.canResume ? "Retomar com um cartão novo" : "Trocar o cartão"}
        </button>
      )}
      {podeCartao && (
        <p style={{ fontSize: 12, color: P.gray600 }}>Ao informar um cartão novo, a próxima entrega é cobrada na hora e enviada.</p>
      )}

      {(ativa || view.status === "pausada") &&
        (confirmarCancelamento ? (
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span>Cancelar a compra programada?</span>
            <button type="button" style={{ ...botao, borderColor: P.pinkDark, color: P.pinkDark }} disabled={pending} onClick={() => executar({ tipo: "cancelar" }, "Sua compra programada foi cancelada. Nenhuma nova entrega será cobrada.")}>Sim, cancelar</button>
            <button type="button" style={botao} onClick={() => setConfirmarCancelamento(false)}>Voltar</button>
          </div>
        ) : (
          <button type="button" style={{ ...botao, color: P.pinkDark }} onClick={() => setConfirmarCancelamento(true)}>Cancelar compra programada</button>
        ))}

      {msg && <p role="status" style={{ fontWeight: 700, color: P.navy }}>{msg}</p>}
    </div>
  );
}
