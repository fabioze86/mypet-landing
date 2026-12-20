import type { ClientConfig } from "@mypet/core/theme";
import { SITES } from "@mypet/core/features";
import { RETAIL } from "@/lib/empresa";

// Identidade BuzzPet (2026-12-20): preto carvão, creme, terracota e verde sálvia.
// Os nomes das chaves são do tipo Palette do core e ficam; só os valores mudam.
// `pink` (botão principal dos componentes do core) é a terracota escura, que passa
// no contraste com texto branco; a terracota da marca (#C8694F) fica para fundos.
export const clientConfig: ClientConfig = {
  name: "Buzzpet",
  tagline: "Moda pet exclusiva",
  domain: "www.buzzpet.com.br",
  // Canal do catálogo ainda é o da AZ Pet (o enum channel_kind não tem "buzzpet").
  catalogChannel: "azpetshop",
  palette: {
    pink: "#A9523A",
    pinkDark: "#1F1E1C",
    pinkLight: "#EFE8DC",
    cyan: "#A9523A",
    cyanDark: "#1F1E1C",
    cyanLight: "#EFE8DC",
    navy: "#1F1E1C",
    navyDark: "#141311",
    navyLight: "#EFE8DC",
    orange: "#6E8A7A",
    green: "#4C6656",
    white: "#FFFFFF",
    gray50: "#F7F4EE",
    gray100: "#EFE8DC",
    gray200: "#E4DDD1",
    gray400: "#A39C90",
    gray600: "#5E5A54",
    gray800: "#1F1E1C",
  },
  logo: { emoji: "🐾" },
  features: SITES.buzzpet.features,
  retail: RETAIL,
};
