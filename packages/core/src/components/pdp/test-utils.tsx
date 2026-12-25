import type { ReactNode } from "react";
import { ClientConfigProvider, type ClientConfig } from "../../theme";
import type { RetailConfig } from "../../retail";

export const RETAIL_TESTE: RetailConfig = {
  installments: { max: 6, minInstallment: 30 },
  consultWhatsApp: "5511999999999",
  pixDiscount: 0.05,
};

const config: ClientConfig = {
  name: "Teste", tagline: "t", domain: "t.com", catalogChannel: "azpetshop", logo: { emoji: "🐾" },
  features: { commerce: "cart" },
  retail: RETAIL_TESTE,
  palette: {
    pink: "#0a5", pinkDark: "#084", pinkLight: "#efe", cyan: "#0cc", cyanDark: "#099", cyanLight: "#eff",
    navy: "#123", navyDark: "#012", navyLight: "#def", orange: "#f80", green: "#090", white: "#fff",
    gray50: "#fafafa", gray100: "#eee", gray200: "#ddd", gray400: "#999", gray600: "#666", gray800: "#333",
  },
};

/** Envolve o componente no tema de teste. */
export function comTema(ui: ReactNode) {
  return <ClientConfigProvider config={config}>{ui}</ClientConfigProvider>;
}
