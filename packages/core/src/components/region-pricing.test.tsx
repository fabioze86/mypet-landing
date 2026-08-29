// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ClientConfigProvider, type ClientConfig } from "../theme";
import { PriceLockSlot } from "./lead-gate";
import { RegionPricingProvider } from "./region-pricing";

const config: ClientConfig = {
  name: "My Pet",
  tagline: "Atacado",
  domain: "mypet.test",
  catalogChannel: "mypetbrasil",
  palette: {
    pink: "#e5197a", pinkDark: "#b71361", pinkLight: "#fce4f0", cyan: "#00a8cc", cyanDark: "#007b99", cyanLight: "#dff7fc",
    navy: "#1a3472", navyDark: "#0f1f45", navyLight: "#e8edf8", orange: "#ff6a00", green: "#17a673", white: "#fff",
    gray50: "#fafafa", gray100: "#f3f4f6", gray200: "#e5e7eb", gray400: "#9ca3af", gray600: "#4b5563", gray800: "#1f2937",
  },
  logo: { emoji: "🐾" },
  features: {},
};

function renderPrice(salePrice: number | null, rules = [] as Parameters<typeof RegionPricingProvider>[0]["rules"]) {
  return render(
    <ClientConfigProvider config={config}>
      <RegionPricingProvider rules={rules}>
        <PriceLockSlot salePrice={salePrice} />
      </RegionPricingProvider>
    </ClientConfigProvider>,
  );
}

afterEach(() => {
  cleanup();
  document.cookie = "mp_region=; Path=/; Max-Age=0";
});

describe("regional price gate", () => {
  it("blocks an existing price without a region and opens the mandatory selector", () => {
    renderPrice(10);

    expect(screen.getByText("🔒 Selecione sua região para ver os preços")).toBeTruthy();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("applies the RJ interior surcharge after a complete selection", () => {
    renderPrice(10, [
      { channel: "mypetbrasil", uf: null, area: null, surchargePct: 0 },
      { channel: "mypetbrasil", uf: "RJ", area: "interior", surchargePct: 8 },
    ]);

    fireEvent.change(screen.getByLabelText("UF"), { target: { value: "RJ" } });
    fireEvent.click(screen.getByRole("button", { name: "Interior" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar região" }));

    expect(screen.getByText((_, element) => element?.textContent === "R$ 10,80")).toBeTruthy();
    expect(document.cookie).toContain("mp_region=RJ:interior");
  });

  it("keeps a missing price under consultation without a region gate", () => {
    renderPrice(null);

    expect(screen.getByText("Preço sob consulta")).toBeTruthy();
    expect(screen.queryByText("🔒 Selecione sua região para ver os preços")).toBeNull();
  });
});
