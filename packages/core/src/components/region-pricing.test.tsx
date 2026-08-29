// @vitest-environment jsdom

import { act } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ClientConfigProvider, type ClientConfig } from "../theme";
import { CartProvider } from "./cart-provider";
import { PriceLockSlot } from "./lead-gate";
import { ProductCardVariantCart, type ProductCardVariantCartProduct } from "./product-card-variant-cart";
import { ProductVariantPanel, type PdpProduct } from "./product-variant-panel";
import { RegionPricingProvider } from "./region-pricing";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("next/image", () => ({ default: ({ alt }: { alt: string }) => <span aria-label={alt} /> }));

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

function renderRegional(
  children: React.ReactNode,
  rules = [] as Parameters<typeof RegionPricingProvider>[0]["rules"],
) {
  return render(
    <ClientConfigProvider config={config}>
      <RegionPricingProvider rules={rules}>
        <CartProvider>{children}</CartProvider>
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
    const cookieSetter = vi.spyOn(document, "cookie", "set");
    renderPrice(10, [
      { channel: "mypetbrasil", uf: null, area: null, surchargePct: 0 },
      { channel: "mypetbrasil", uf: "RJ", area: "interior", surchargePct: 8 },
    ]);

    fireEvent.change(screen.getByLabelText("UF"), { target: { value: "RJ" } });
    fireEvent.click(screen.getByRole("button", { name: "Interior" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar região" }));

    expect(screen.getByText((_, element) => element?.textContent === "R$ 10,80")).toBeTruthy();
    expect(document.cookie).toContain("mp_region=RJ:interior");
    expect(cookieSetter).toHaveBeenCalledWith("mp_region=RJ:interior; Path=/; Max-Age=15552000; SameSite=Lax");
    cookieSetter.mockRestore();
  });

  it("keeps a missing price under consultation without a region gate", () => {
    renderPrice(null);

    expect(screen.getByText("Preço sob consulta")).toBeTruthy();
    expect(screen.queryByText("🔒 Selecione sua região para ver os preços")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("hydrates with a valid region cookie without a mismatched blocking overlay", async () => {
    document.cookie = "mp_region=RJ:interior; Path=/";
    const tree = (
      <ClientConfigProvider config={config}>
        <RegionPricingProvider rules={[{ channel: "mypetbrasil", uf: "RJ", area: "interior", surchargePct: 8 }]}>
          <PriceLockSlot salePrice={10} />
        </RegionPricingProvider>
      </ClientConfigProvider>
    );

    vi.stubGlobal("document", undefined);
    const html = renderToString(tree);
    vi.unstubAllGlobals();

    expect(html).not.toContain('role="dialog"');

    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.appendChild(container);
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    let root: ReturnType<typeof hydrateRoot> | undefined;

    await act(async () => {
      root = hydrateRoot(container, tree);
    });

    const hydrationErrors = consoleError.mock.calls
      .flat()
      .map(String)
      .filter((message) => /hydration|did not match|hydrated tree/i.test(message));
    expect(hydrationErrors).toEqual([]);
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(container.textContent).toContain("R$ 10,80");

    await act(async () => root?.unmount());
    container.remove();
    consoleError.mockRestore();
  });

  it("opens the selector when the region cookie is invalid", () => {
    document.cookie = "mp_region=XX:capital; Path=/";

    renderPrice(10);

    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("keeps an explicitly unavailable selected PDP variant under consultation", () => {
    const product: PdpProduct = {
      id: "product-1",
      name: "Produto",
      brand: null,
      sku: "P1",
      barcode: null,
      img: "/product.jpg",
      badge: null,
      salePrice: 10,
      variants: [{
        id: "variant-unavailable",
        name: "Produto P",
        sku: "P1-P",
        barcode: null,
        img: "/product-p.jpg",
        axis: [{ eixo: "Tamanho", valor: "P" }],
        salePrice: null,
        priceLabel: null,
      }],
    };

    renderRegional(<ProductVariantPanel product={product} />);

    expect(screen.getByText("Preço sob consulta")).toBeTruthy();
    expect(screen.queryByText("🔒 Selecione sua região para ver os preços")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("does not expose demo or variant labels in the card with an unavailable variant", () => {
    const product: ProductCardVariantCartProduct = {
      id: "product-1",
      name: "Produto",
      sku: "P1",
      brand: null,
      img: "/product.jpg",
      badge: null,
      category: null,
      salePrice: 10,
      priceLabel: "R$ 10,00",
      demoPriceLabel: "R$ 999,99",
      variants: [{
        id: "variant-unavailable",
        name: "Produto P",
        sku: "P1-P",
        barcode: null,
        img: "/product-p.jpg",
        axis: [],
        salePrice: null,
        priceLabel: "R$ 888,88",
      }],
    };

    renderRegional(<ProductCardVariantCart product={product} />);

    expect(screen.getByText("Preço sob consulta")).toBeTruthy();
    expect(screen.queryByText("R$ 999,99")).toBeNull();
    expect(screen.queryByText("R$ 888,88")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("gates and regionally adjusts a card's selected numeric price", () => {
    const product: ProductCardVariantCartProduct = {
      id: "product-1",
      name: "Produto",
      sku: "P1",
      brand: null,
      img: "/product.jpg",
      badge: null,
      category: null,
      salePrice: 10,
      priceLabel: "R$ 999,99",
      demoPriceLabel: "R$ 888,88",
      variants: [{
        id: "variant-available",
        name: "Produto P",
        sku: "P1-P",
        barcode: null,
        img: "/product-p.jpg",
        axis: [],
        salePrice: 10,
        priceLabel: "R$ 777,77",
      }],
    };

    renderRegional(
      <ProductCardVariantCart product={product} />,
      [{ channel: "mypetbrasil", uf: "RJ", area: "interior", surchargePct: 8 }],
    );

    expect(screen.getByText("🔒 Selecione sua região para ver os preços")).toBeTruthy();
    expect(screen.queryByText("R$ 999,99")).toBeNull();
    expect(screen.queryByText("R$ 888,88")).toBeNull();
    expect(screen.queryByText("R$ 777,77")).toBeNull();

    fireEvent.change(screen.getByLabelText("UF"), { target: { value: "RJ" } });
    fireEvent.click(screen.getByRole("button", { name: "Interior" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar região" }));

    expect(screen.getByText((_, element) => element?.textContent === "R$ 10,80")).toBeTruthy();
  });

  it("keeps the base-price detail outside regional pricing", () => {
    render(
      <ClientConfigProvider config={config}>
        <PriceLockSlot salePrice={10} />
      </ClientConfigProvider>,
    );

    expect(screen.getByText("Preço do canal distribuidora")).toBeTruthy();
    expect(screen.queryByText("Preço para sua região")).toBeNull();
  });
});
