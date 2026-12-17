import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LOJA } from "@/lib/loja-config";
import { BannerCarrossel, type Slide } from "./banner-carrossel";
import { Conectar } from "./conectar";
import { FaixaPote } from "./faixa-pote";
import { Galeria } from "./galeria";

Element.prototype.scrollIntoView = () => {};
window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;

const foto = (i: number) => ({ src: `/home/${i}.webp`, alt: `Cão ${i}` });

describe("Galeria", () => {
  it("some com menos fotos do que o formato pede", () => {
    const { container } = render(<Galeria fotos={[foto(1), foto(2)]} formato="mosaico" />);
    expect(container).toBeEmptyDOMElement();
  });
  it("com 4 fotos mostra as 4, com texto alternativo", () => {
    render(<Galeria fotos={[1, 2, 3, 4].map(foto)} formato="quatro" />);
    expect(screen.getAllByRole("img")).toHaveLength(4);
    expect(screen.getByAltText("Cão 3")).toBeInTheDocument();
  });
});

describe("FaixaPote", () => {
  it("mostra o texto da config e o botão leva ao href", () => {
    render(<FaixaPote />);
    expect(screen.getByRole("heading", { level: 2, name: LOJA.faixaPote.titulo })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: LOJA.faixaPote.botao })).toHaveAttribute("href", LOJA.faixaPote.href);
  });
});

describe("Conectar", () => {
  it("mostra a hashtag mesmo sem redes cadastradas", () => {
    render(<Conectar />);
    expect(screen.getByText(LOJA.hashtag)).toBeInTheDocument();
  });
});

describe("BannerCarrossel", () => {
  const slides: Slide[] = [
    { chave: "a", titulo: "Laços para fechar cada banho", texto: "t", botao: "Ver laços", href: "/categoria/lacos", fundo: "fita", publico: "pet" },
    { chave: "b", titulo: "A bandana da foto", texto: "t", botao: "Ver bandanas", href: "/categoria/bandanas", fundo: "cobalto", publico: "tutor" },
  ];
  it("títulos dos slides são h2 (o h1 da página é fixo); os pontos mudam de slide", () => {
    render(<BannerCarrossel slides={slides} />);
    expect(screen.getByRole("heading", { level: 2, name: "Laços para fechar cada banho" })).toBeInTheDocument();
    const ponto = screen.getByRole("button", { name: "Destaque 2" });
    fireEvent.click(ponto);
    expect(ponto).toHaveAttribute("aria-current", "true");
  });
  it("slide marcado por público leva a classe que a chave usa", () => {
    render(<BannerCarrossel slides={slides} />);
    expect(screen.getByRole("group", { name: "1 de 2" })).toHaveClass("so-pet");
    expect(screen.getByRole("group", { name: "2 de 2" })).toHaveClass("so-tutor");
  });
});
