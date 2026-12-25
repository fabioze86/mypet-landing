// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { PdpPriceBlock } from "./pdp-price-block";
import { comTema } from "./test-utils";
import { formatBRL } from "../../catalog-utils";

afterEach(cleanup);

// O Intl usa espaço não separável; o getByText normaliza o texto do DOM, então normaliza o esperado também.
const norm = (s: string) => s.replace(/\s+/g, " ");

describe("PdpPriceBlock", () => {
  it("Pix, cartão à vista e unidade do kit", () => {
    render(comTema(<PdpPriceBlock precos={{ cheio: 20.9, pix: 19.86, descontoPix: 0.05, parcelas: null, unidadePix: 1.32 }} unidades={15} />));
    expect(screen.getByText(norm(formatBRL(19.86)))).toBeInTheDocument();
    expect(screen.getByText(norm(`ou ${formatBRL(20.9)} no cartão`))).toBeInTheDocument();
    expect(screen.getByText(norm(`${formatBRL(1.32)} a unidade no Pix · kit com 15`))).toBeInTheDocument();
  });

  it("parcelas quando cabem", () => {
    render(comTema(<PdpPriceBlock precos={{ cheio: 180, pix: 171, descontoPix: 0.05, parcelas: { count: 6, value: 30 }, unidadePix: null }} unidades={null} />));
    expect(screen.getByText(norm(`ou ${formatBRL(180)} em até 6x de ${formatBRL(30)} sem juros no cartão`))).toBeInTheDocument();
  });

  it("sem preço: sob consulta", () => {
    render(comTema(<PdpPriceBlock precos={null} unidades={null} />));
    expect(screen.getByText("Preço sob consulta")).toBeInTheDocument();
  });
});
