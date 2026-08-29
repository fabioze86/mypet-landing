"use client";

import { createContext, useContext, useState } from "react";
import {
  formatRegion,
  parseRegion,
  resolveSurcharge,
  UFS,
  type Region,
  type RegionalArea,
  type RegionalPriceRule,
  type Uf,
} from "../pricing-shared";

type RegionPricingValue = {
  region: Region | null;
  surchargePct: number;
  setRegion: (region: Region) => void;
  openSelector: () => void;
};

const RegionPricingContext = createContext<RegionPricingValue | null>(null);

function getCookieRegion(): Region | null {
  if (typeof document === "undefined") return null;
  const value = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith("mp_region="))
    ?.slice("mp_region=".length);
  return parseRegion(value);
}

export function useRegionPricing(): RegionPricingValue {
  const value = useOptionalRegionPricing();
  if (!value) throw new Error("useRegionPricing deve ser usado dentro de RegionPricingProvider");
  return value;
}

export function useOptionalRegionPricing(): RegionPricingValue | null {
  return useContext(RegionPricingContext);
}

export function RegionPricingProvider({
  rules,
  children,
}: {
  rules: RegionalPriceRule[];
  children: React.ReactNode;
}) {
  const [region, setCurrentRegion] = useState<Region | null>(getCookieRegion);
  const [selectorOpen, setSelectorOpen] = useState(() => getCookieRegion() === null);
  const surchargePct = region ? resolveSurcharge(rules, region.uf, region.area) : 0;

  const setRegion = (nextRegion: Region) => {
    document.cookie = `mp_region=${nextRegion.uf}:${nextRegion.area}; Path=/; Max-Age=${60 * 60 * 24 * 180}; SameSite=Lax`;
    setCurrentRegion(nextRegion);
    setSelectorOpen(false);
  };

  const openSelector = () => setSelectorOpen(true);

  return (
    <RegionPricingContext.Provider value={{ region, surchargePct, setRegion, openSelector }}>
      {children}
      {selectorOpen && <RegionSelectorModal />}
    </RegionPricingContext.Provider>
  );
}

export function RegionSelectorModal() {
  const { setRegion } = useRegionPricing();
  const [uf, setUf] = useState<Uf | "">("");
  const [area, setArea] = useState<RegionalArea | null>(null);
  const canConfirm = uf !== "" && area !== null;

  return (
    <div
      className="modal-overlay"
      style={{ position: "fixed", inset: 0, background: "rgba(15,31,69,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 999, padding: 16 }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="region-selector-title" style={{ background: "white", borderRadius: 20, padding: "32px 28px", width: "100%", maxWidth: 440 }}>
        <h2 id="region-selector-title" style={{ fontSize: 22, fontWeight: 900, marginBottom: 8 }}>Escolha sua região</h2>
        <p style={{ fontSize: 14, lineHeight: 1.5, marginBottom: 20 }}>Usamos sua região para mostrar os preços de atacado.</p>
        <label htmlFor="region-uf" style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>UF</label>
        <select id="region-uf" value={uf} onChange={(event) => setUf(event.target.value as Uf | "")} style={{ width: "100%", padding: "10px 12px", marginBottom: 16 }}>
          <option value="">Selecione seu estado</option>
          {UFS.map((state) => <option key={state} value={state}>{state}</option>)}
        </select>
        <fieldset style={{ border: 0, padding: 0, margin: "0 0 20px" }}>
          <legend style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>Localidade</legend>
          <div style={{ display: "flex", gap: 8 }}>
            {(["capital", "interior"] as const).map((option) => {
              const label = option === "capital" ? "Capital" : "Interior";
              return <button key={option} type="button" aria-pressed={area === option} onClick={() => setArea(option)} style={{ flex: 1, padding: "10px 12px" }}>{label}</button>;
            })}
          </div>
        </fieldset>
        <button type="button" disabled={!canConfirm} onClick={() => { if (uf && area) setRegion({ uf, area }); }} style={{ width: "100%", padding: "12px 16px", fontWeight: 800 }}>
          Confirmar região
        </button>
      </div>
    </div>
  );
}

export function RegionPricingIndicator() {
  const { region, openSelector } = useRegionPricing();
  if (!region) return null;
  return <button type="button" onClick={openSelector} style={{ background: "none", border: 0, cursor: "pointer", padding: 0 }}>Preços para {formatRegion(region)} · alterar</button>;
}
