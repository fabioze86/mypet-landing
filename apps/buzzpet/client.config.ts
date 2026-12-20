import type { ClientConfig } from "@mypet/core/theme";
import { SITES } from "@mypet/core/features";
import { RETAIL } from "@/lib/empresa";

// Identidade BuzzPet (herdada da proposta AZ Pet de 2026-12-15): cobalto, amarelo fita métrica e branco (proposta de 2026-12-15).
// Os nomes das chaves são do tipo Palette do core e ficam; só os valores mudam.
// `pink` vira cobalto porque os componentes do core usam `pink` no botão principal.
// `orange` vira o amarelo fita métrica: nunca põe texto branco sobre ele.
export const clientConfig: ClientConfig = {
  name: "BuzzPet",
  tagline: "Laços e bandanas",
  domain: "www.buzzpet.com.br",
  // Canal do catálogo ainda é o da AZ Pet (o enum channel_kind não tem "buzzpet").
  catalogChannel: "azpetshop",
  palette: {
    pink: "#2243D6",
    pinkDark: "#142C9E",
    pinkLight: "#EEF1FF",
    cyan: "#2243D6",
    cyanDark: "#142C9E",
    cyanLight: "#EEF1FF",
    navy: "#10131C",
    navyDark: "#0A0D14",
    navyLight: "#EEF1FF",
    orange: "#FFD23F",
    green: "#1E9F5C",
    white: "#FFFFFF",
    gray50: "#FFFFFF",
    gray100: "#F3F4F8",
    gray200: "#E1E4EF",
    gray400: "#9AA0B4",
    gray600: "#555C70",
    gray800: "#10131C",
  },
  logo: { emoji: "🐾" },
  features: SITES.buzzpet.features,
  retail: RETAIL,
};
