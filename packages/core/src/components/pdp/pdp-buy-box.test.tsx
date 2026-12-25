// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(""),
  usePathname: () => "/produtos/kit",
}));
vi.stubGlobal("IntersectionObserver", vi.fn(function () { return { observe: vi.fn(), disconnect: vi.fn() }; }));

import { PdpBuyBox } from "./pdp-buy-box";
import { comTema, RETAIL_TESTE } from "./test-utils";
import { formatBRL } from "../../catalog-utils";
import type { PdpData } from "./types";
import { CartProvider } from "../cart-provider";

const produto: PdpData = {
  id: "p", name: "Gravata 28", sku: "", brand: null, barcode: null, img: "m.jpg", images: ["m.jpg", "g.jpg"],
  salePrice: null, unidadesPorKit: null, bullets: ["Macia"], attributes: [],
  variants: [
    { id: "vp", name: "P", sku: "22303", barcode: null, img: "m.jpg", images: ["m.jpg"], unidadesPorKit: 15, axis: [{ eixo: "Tamanho", valor: "P" }], salePrice: 19.9, priceLabel: null, stockQty: 4 },
    { id: "vg", name: "G", sku: "22837", barcode: null, img: "m.jpg", images: ["m.jpg"], unidadesPorKit: 15, axis: [{ eixo: "Tamanho", valor: "G" }], salePrice: 21.9, priceLabel: null, stockQty: 0 },
  ],
};

// O Intl usa espaço não separável; o getByText normaliza o texto do DOM, então normaliza o esperado também.
const norm = (s: string) => s.replace(/\s+/g, " ");
const renderizar = (p: PdpData, titulo = p.name) =>
  render(comTema(<CartProvider><PdpBuyBox product={p} retail={RETAIL_TESTE} header={<h1>{titulo}</h1>} /></CartProvider>));
const carrinho = () => JSON.parse(localStorage.getItem("mypet_cart") ?? "{}").items;

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("PdpBuyBox", () => {
  it("mostra cabeçalho, preço da variação escolhida, unidade do kit, tamanhos, destaques e compra", () => {
    renderizar(produto);
    expect(screen.getByRole("heading", { name: "Gravata 28" })).toBeInTheDocument();
    expect(screen.getAllByText(norm(formatBRL(18.91))).length).toBeGreaterThan(0);
    expect(screen.getByText(norm(`${formatBRL(1.26)} a unidade no Pix · kit com 15`))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /G.*esgotado/i })).toBeDisabled();
    expect(screen.getByText("Macia")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Adicionar ao carrinho/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Pedir pelo WhatsApp/ })).toBeInTheDocument();
  });

  it("mostra o conteúdo de afterPrice logo abaixo do preço, mesmo ao trocar de tamanho", () => {
    render(comTema(<CartProvider><PdpBuyBox product={doisDisponiveis} retail={RETAIL_TESTE} header={<h1>X</h1>} afterPrice={<p>extra do preço</p>} /></CartProvider>));
    expect(screen.getByText("extra do preço").previousElementSibling).toHaveTextContent("no cartão");
    fireEvent.click(screen.getByRole("button", { name: /^G,/ }));
    expect(screen.getByText("extra do preço")).toBeInTheDocument();
  });

  it("sem preço: só WhatsApp como ação principal", () => {
    const semPreco = { ...produto, variants: [], salePrice: null };
    renderizar(semPreco, "X");
    expect(screen.queryByRole("button", { name: /Adicionar ao carrinho/ })).toBeNull();
    expect(screen.getByRole("link", { name: /Consultar no WhatsApp/ })).toBeInTheDocument();
  });

  it("adicionar põe no carrinho a variação escolhida, na quantidade do seletor, e volta para 1", () => {
    renderizar(produto);
    const diminuir = screen.getByRole("button", { name: "Diminuir quantidade" });
    fireEvent.click(diminuir); // mínimo é 1
    fireEvent.click(screen.getByRole("button", { name: "Aumentar quantidade" }));
    fireEvent.click(screen.getByRole("button", { name: /Adicionar ao carrinho/ }));
    expect(carrinho()).toHaveLength(1);
    expect(carrinho()[0]).toMatchObject({ id: "vp", sku: "22303", unitPrice: 19.9, qty: 2 });
    expect(screen.getByText("Adicionado ✓")).toHaveAttribute("aria-live", "polite");
    expect(screen.getByLabelText("Quantidade")).toHaveTextContent("1");
  });

  const doisDisponiveis: PdpData = { ...produto, variants: [produto.variants[0], { ...produto.variants[1], stockQty: 3 }] };
  const noCartao = (v: number) => screen.queryByText(norm(`ou ${formatBRL(v)} no cartão`));

  it("sem ?variante=, abre no primeiro tamanho disponível e mantém a ordem dos botões", () => {
    const [p, g] = produto.variants;
    renderizar({ ...produto, variants: [{ ...p, stockQty: 0 }, { ...g, stockQty: 3 }] });
    expect(noCartao(21.9)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Adicionar ao carrinho/ })).toBeInTheDocument();
    const tamanhos = screen.getByRole("group", { name: "Tamanho" }).querySelectorAll("button");
    expect([...tamanhos].map((b) => b.getAttribute("aria-label")?.split(",")[0])).toEqual(["P", "G"]);
    expect(tamanhos[1]).toHaveAttribute("aria-pressed", "true");
  });

  it("escolher outro tamanho troca preço, código e o item que vai ao carrinho", () => {
    renderizar(doisDisponiveis);
    expect(noCartao(19.9)).toBeInTheDocument();
    expect(screen.getByText("Código: 22303")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^G,/ }));
    expect(noCartao(19.9)).toBeNull();
    expect(noCartao(21.9)).toBeInTheDocument();
    expect(screen.getByText(norm(`${formatBRL(1.39)} a unidade no Pix · kit com 15`))).toBeInTheDocument();
    expect(screen.getByText("Código: 22837")).toBeInTheDocument();
    expect(screen.queryByText("Código: 22303")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Adicionar ao carrinho/ }));
    expect(carrinho()).toHaveLength(1);
    expect(carrinho()[0]).toMatchObject({ id: "vg", sku: "22837", unitPrice: 21.9, qty: 1 });
  });

  it("produto esgotado: avisa e oferece só o WhatsApp", () => {
    renderizar({ ...produto, variants: [], salePrice: 19.9, stockQty: 0 });
    expect(screen.getByText("Esgotado")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Avisar no WhatsApp/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Adicionar ao carrinho/ })).toBeNull();
    expect(screen.queryByText(/Código:/)).toBeNull();
  });

  it("barra fixa: Adicionar põe 1 unidade no carrinho", () => {
    let callback: (entries: { isIntersecting: boolean; boundingClientRect: { top: number } }[]) => void = () => {};
    vi.stubGlobal("IntersectionObserver", vi.fn(function (cb: typeof callback) {
      callback = cb;
      return { observe: vi.fn(), disconnect: vi.fn() };
    }));
    renderizar(produto);
    act(() => callback([{ isIntersecting: false, boundingClientRect: { top: -80 } }]));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar" }));
    expect(carrinho()[0]).toMatchObject({ id: "vp", unitPrice: 19.9, qty: 1 });
  });
});
