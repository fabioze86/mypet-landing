import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BannerCarrossel } from "./banner-carrossel";
import { slidesFixos } from "./banner";

describe("banner", () => {
  it("sem prateleira de data, não há slide da data", () => {
    expect(slidesFixos(null).some((s) => s.chave === "pet-data")).toBe(false);
  });
  it("com prateleira, o slide aponta para o nó dela", () => {
    expect(slidesFixos({ no: "dia-das-maes" }).find((s) => s.chave === "pet-data")?.href).toBe("/categoria/dia-das-maes");
  });
  it("pontos têm 44 px e borda escura sobre amarelo", () => {
    render(<BannerCarrossel slides={slidesFixos(null)} />);
    const pontos = screen.getAllByRole("button", { name: /Destaque/ });
    expect(pontos[0].className).toContain("h-11");
    expect(pontos[0].className).toContain("before:border-carvao");
  });
});
