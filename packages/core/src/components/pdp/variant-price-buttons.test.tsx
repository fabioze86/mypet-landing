// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { VariantPriceButtons } from "./variant-price-buttons";
import { comTema, RETAIL_TESTE } from "./test-utils";
import { formatBRL, type ProductVariant } from "../../catalog-utils";

const v = (id: string, valor: string, salePrice: number, stockQty: number): ProductVariant => ({
  id, name: valor, sku: `REF-${id}`, barcode: null, img: "", axis: [{ eixo: "Tamanho", valor }], salePrice, priceLabel: null, stockQty,
});

afterEach(cleanup);

describe("VariantPriceButtons", () => {
  it("mostra tamanho e preço no Pix; esgotado desabilitado", () => {
    const onSelect = vi.fn();
    render(comTema(
      <VariantPriceButtons variants={[v("p", "P", 19.9, 5), v("g", "G", 21.9, 0)]} selectedId="p" onSelect={onSelect} retail={RETAIL_TESTE} />,
    ));
    const p = screen.getByRole("button", { name: new RegExp(`P.*${formatBRL(18.91).replace("$", "\\$").replace(/\s/g, "\\s")}`) });
    expect(p).toHaveAttribute("aria-pressed", "true");
    const g = screen.getByRole("button", { name: /G.*esgotado/i });
    expect(g).toBeDisabled();
    fireEvent.click(g);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
