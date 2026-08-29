"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useClientConfig } from "../theme";
import { submitLead } from "../leads";
import { applySurcharge } from "../pricing-shared";
import { useOptionalRegionPricing } from "./region-pricing";

type LeadGateValue = { openModal: () => void };
const LeadGateContext = createContext<LeadGateValue | null>(null);

export function useLeadGate(): LeadGateValue {
  const ctx = useContext(LeadGateContext);
  if (!ctx) throw new Error("useLeadGate deve ser usado dentro de LeadGateProvider");
  return ctx;
}

export function LeadGateProvider({ children }: { children: React.ReactNode }) {
  const { name, palette } = useClientConfig();
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ nome: "", empresa: "", whatsapp: "", cnpj: "" });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const openModal = () => setShowModal(true);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError("");
    const error = await submitLead(form);
    if (error) {
      setSubmitError(error);
    } else {
      setShowModal(false);
    }
    setSubmitting(false);
  };

  return (
    <LeadGateContext.Provider value={{ openModal }}>
      {children}
      {showModal && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}>
          <div className="modal">
            <div style={{ textAlign: "center", marginBottom: 28 }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>🔓</div>
              <h2 style={{ fontSize: 22, fontWeight: 900, color: palette.navy, marginBottom: 8 }}>
                Fale com a {name}
              </h2>
              <p style={{ fontSize: 14, color: palette.gray600, lineHeight: 1.5 }}>
                Cadastro gratuito e instantâneo. Só para pet shops e distribuidores.
              </p>
            </div>
            <form onSubmit={handleSubmit}>
              <input className="form-input" placeholder="Seu nome" required value={form.nome} onChange={(e) => setForm((prev) => ({ ...prev, nome: e.target.value }))} />
              <input className="form-input" placeholder="Nome do pet shop / empresa" required value={form.empresa} onChange={(e) => setForm((prev) => ({ ...prev, empresa: e.target.value }))} />
              <input className="form-input" placeholder="WhatsApp com DDD" required value={form.whatsapp} onChange={(e) => setForm((prev) => ({ ...prev, whatsapp: e.target.value }))} />
              <input className="form-input" placeholder="CNPJ (opcional)" value={form.cnpj} onChange={(e) => setForm((prev) => ({ ...prev, cnpj: e.target.value }))} />
              {submitError && (
                <p style={{ color: palette.orange, fontSize: 13, marginBottom: 8, textAlign: "center" }}>{submitError}</p>
              )}
              <button type="submit" className="form-submit" disabled={submitting}>
                {submitting ? "Salvando..." : "Enviar cadastro →"}
              </button>
            </form>
            <button onClick={() => setShowModal(false)} style={{ display: "block", margin: "16px auto 0", background: "none", border: "none", color: palette.gray400, fontSize: 13, cursor: "pointer", fontFamily: "Nunito, sans-serif" }}>
              Fechar
            </button>
          </div>
        </div>
      )}
    </LeadGateContext.Provider>
  );
}

export function UnlockButton({
  className,
  style,
  children,
}: {
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const { openModal } = useLeadGate();
  return (
    <button className={className} style={style} onClick={openModal}>
      {children}
    </button>
  );
}

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function PriceLockSlot({ salePrice }: { salePrice: number | null }) {
  const { palette } = useClientConfig();
  const pricing = useOptionalRegionPricing();
  const region = pricing?.region ?? null;
  const surchargePct = pricing?.surchargePct ?? 0;
  const registerPriceGate = pricing?.registerPriceGate;
  const detail = salePrice === null
    ? "Solicite sua cotação"
    : pricing
      ? "Preço para sua região"
      : "Preço do canal distribuidora";
  const value = salePrice === null
    ? "Preço sob consulta"
    : region
      ? brl.format(applySurcharge(salePrice, surchargePct))
      : pricing
        ? null
        : brl.format(salePrice);

  useEffect(() => {
    if (salePrice === null || !registerPriceGate) return;
    return registerPriceGate();
  }, [registerPriceGate, salePrice]);

  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 10, color: palette.gray400, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em" }}>Atacado B2B</div>
      {value ? (
        <div style={{ fontSize: 18, fontWeight: 900, color: palette.pink }}>{value}</div>
      ) : (
        <button type="button" onClick={pricing?.openSelector} style={{ background: "none", border: 0, color: palette.pink, cursor: "pointer", fontSize: 18, fontWeight: 900, padding: 0 }}>
          🔒 Selecione sua região para ver os preços
        </button>
      )}
      <div style={{ fontSize: 11, color: palette.gray400 }}>{detail}</div>
    </div>
  );
}
