import type { ClientConfig } from "@mypet/core/theme";
import { SITES } from "@mypet/core/features";
import { RETAIL } from "@/lib/empresa";

// Identidade da loja atual (MKX). Paleta do plano (print); o CSS público da MKX é só Bootstrap
// e não expôs as cores da marca. Fonte Hind confirmada no CSS da loja.
// Slots do core: pink* = vermelho-rosado (preço, ação, seleção); navy* = azul da marca;
// cyan* = laranja do selo de desconto. Os mesmos valores estão em app/globals.css (@theme).
export const clientConfig: ClientConfig = {
  name: "Distribuidora Pet Shop",
  tagline: "Produtos para revenda com mais giro para o seu pet shop",
  domain: "www.distribuidorapetshop.com.br",
  catalogChannel: "distribuidora",
  palette: {
    pink: "#cc2b4e",
    pinkDark: "#a8203d",
    pinkLight: "#fce8ec",
    cyan: "#f26b1d",
    cyanDark: "#c9520f",
    cyanLight: "#feeee4",
    navy: "#0a5a9c",
    navyDark: "#07467a",
    navyLight: "#e7f0f8",
    orange: "#f26b1d",
    green: "#1e9f5c",
    white: "#ffffff",
    gray50: "#f4f4f4",
    gray100: "#ececec",
    gray200: "#e3e3e3",
    gray400: "#a3a3a3",
    gray600: "#6b6b6b",
    gray800: "#333333",
  },
  logo: { emoji: "🐾" },
  features: SITES.distribuidoraPetshop.features,
  priceEyebrow: "",
  retail: RETAIL,
};
