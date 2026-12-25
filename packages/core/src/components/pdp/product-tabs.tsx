"use client";

import { useState } from "react";
import { useClientConfig } from "../../theme";

type Painel = { id: string; titulo: string; conteudo: React.ReactNode };

/** Abas no desktop; no celular cada painel vira sanfona com o mesmo conteúdo (sem duplicar no DOM). */
export function ProductTabs({ description, specs }: { description: string | null; specs: { label: string; value: string }[] }) {
  const { palette } = useClientConfig();
  const paineis: Painel[] = [];
  if (description?.trim()) {
    paineis.push({ id: "descricao", titulo: "Descrição", conteudo: <div style={{ whiteSpace: "pre-line", lineHeight: 1.65 }}>{description.trim()}</div> });
  }
  if (specs.length > 0) {
    paineis.push({
      id: "especificacoes",
      titulo: "Especificações",
      conteudo: (
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <tbody>
            {specs.map((s) => (
              <tr key={s.label}>
                <th scope="row" style={{ textAlign: "left", fontWeight: 600, color: palette.gray600, padding: "10px 0", borderBottom: `1px solid ${palette.gray100}`, width: "40%" }}>{s.label}</th>
                <td style={{ padding: "10px 0", borderBottom: `1px solid ${palette.gray100}` }}>{s.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ),
    });
  }
  const [ativa, setAtiva] = useState(0);
  // Só a sanfona (celular) recolhe; no desktop a aba ativa continua sempre visível.
  const [fechada, setFechada] = useState(false);
  if (paineis.length === 0) return null;

  return (
    <section className="pdp-tabs" style={{ marginTop: 48 }}>
      <style>{`
        .pdp-tabs-toggle { display: none; }
        @media (max-width: 768px) {
          .pdp-tabs-list { display: none !important; }
          .pdp-tabs-toggle { display: flex; width: 100%; min-height: 48px; align-items: center; justify-content: space-between;
            background: none; border: none; border-bottom: 1px solid ${palette.gray200}; font-size: 17px; font-weight: 700; cursor: pointer; padding: 0; color: inherit; }
          .pdp-tabs-fechado { display: none; }
        }
      `}</style>
      <div className="pdp-tabs-list" role="tablist" style={{ display: "flex", gap: 24, borderBottom: `1px solid ${palette.gray200}` }}>
        {paineis.map((p, i) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            id={`aba-${p.id}`}
            aria-selected={i === ativa}
            aria-controls={`painel-${p.id}`}
            onClick={() => {
              setAtiva(i);
              setFechada(false);
            }}
            style={{ minHeight: 48, background: "none", border: "none", cursor: "pointer", fontSize: 17, fontWeight: 700,
              fontFamily: "var(--pdp-font-titulo, inherit)", color: i === ativa ? palette.navy : palette.gray600,
              borderBottom: `3px solid ${i === ativa ? palette.pink : "transparent"}`, padding: "0 2px" }}
          >
            {p.titulo}
          </button>
        ))}
      </div>
      {paineis.map((p, i) => {
        const aberta = i === ativa && !fechada;
        return (
          <div key={p.id}>
            <button
              type="button"
              className="pdp-tabs-toggle"
              aria-expanded={aberta}
              aria-controls={`painel-${p.id}`}
              onClick={() => {
                setAtiva(i);
                setFechada(aberta);
              }}
            >
              {p.titulo}
              <span aria-hidden="true">{aberta ? "−" : "+"}</span>
            </button>
            <div id={`painel-${p.id}`} role="tabpanel" aria-labelledby={`aba-${p.id}`} hidden={i !== ativa}
              className={i === ativa && fechada ? "pdp-tabs-fechado" : undefined} style={{ padding: "20px 0", fontSize: 15 }}>
              {p.conteudo}
            </div>
          </div>
        );
      })}
    </section>
  );
}
