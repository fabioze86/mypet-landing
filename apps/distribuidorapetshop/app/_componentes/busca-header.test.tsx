import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { BuscaHeader } from "./busca-header";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

afterEach(() => {
  vi.restoreAllMocks();
  router.push.mockClear();
});

describe("BuscaHeader", () => {
  it("é um formulário GET para /busca com o campo q", () => {
    render(<BuscaHeader />);
    const campo = screen.getByRole("combobox", { name: "Buscar produtos" });
    expect(campo).toHaveAttribute("name", "q");
    expect(campo.closest("form")).toHaveAttribute("action", "/busca");
  });

  it("mostra sugestões a partir de 2 letras", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ itens: [{ nome: "Peitoral Seda", href: "/peitoral-seda/p", img: "/p.jpg", preco: 29.9 }] })),
    );
    render(<BuscaHeader />);
    fireEvent.change(screen.getByRole("combobox", { name: "Buscar produtos" }), { target: { value: "pe" } });
    vi.advanceTimersByTime(300);
    expect(await screen.findByRole("link", { name: /Peitoral Seda/ })).toHaveAttribute("href", "/peitoral-seda/p");
    expect(globalThis.fetch).toHaveBeenCalledWith("/api/sugestoes?q=pe", expect.anything());
    vi.useRealTimers();
  });
});

describe("BuscaHeader teclado", () => {
  const ITENS = [
    { nome: "Peitoral Seda", href: "/peitoral-seda/p", img: "/p.jpg", preco: 29.9 },
    { nome: "Peitoral Couro", href: "/peitoral-couro/p", img: "/q.jpg", preco: 39.9 },
  ];

  async function abrirLista() {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ itens: ITENS })));
    render(<BuscaHeader />);
    const campo = screen.getByRole("combobox", { name: "Buscar produtos" });
    fireEvent.change(campo, { target: { value: "pe" } });
    await screen.findByRole("listbox", {}, { timeout: 2000 });
    return campo;
  }

  it("setas movem a opção ativa com aria-activedescendant e aria-selected", async () => {
    const campo = await abrirLista();
    const opcoes = screen.getAllByRole("option");
    fireEvent.keyDown(campo, { key: "ArrowDown" });
    expect(campo).toHaveAttribute("aria-activedescendant", opcoes[0].id);
    expect(opcoes[0]).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(campo, { key: "ArrowDown" });
    expect(campo).toHaveAttribute("aria-activedescendant", opcoes[1].id);
    expect(opcoes[0]).toHaveAttribute("aria-selected", "false");
    fireEvent.keyDown(campo, { key: "ArrowUp" });
    expect(campo).toHaveAttribute("aria-activedescendant", opcoes[0].id);
  });

  it("Enter com opção ativa navega para o href dela", async () => {
    const campo = await abrirLista();
    fireEvent.keyDown(campo, { key: "ArrowDown" });
    fireEvent.keyDown(campo, { key: "ArrowDown" });
    fireEvent.keyDown(campo, { key: "Enter" });
    expect(router.push).toHaveBeenCalledWith("/peitoral-couro/p");
  });

  it("depois de digitar, Enter não navega para a sugestão antiga", async () => {
    const campo = await abrirLista();
    fireEvent.keyDown(campo, { key: "ArrowDown" });
    fireEvent.change(campo, { target: { value: "pei" } });
    fireEvent.keyDown(campo, { key: "Enter" });
    expect(router.push).not.toHaveBeenCalled();
  });

  it("Esc fecha a lista", async () => {
    const campo = await abrirLista();
    fireEvent.keyDown(campo, { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(campo).toHaveAttribute("aria-expanded", "false");
  });

  it("resposta não-ok vira lista vazia", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("erro", { status: 500 }));
    render(<BuscaHeader />);
    fireEvent.change(screen.getByRole("combobox", { name: "Buscar produtos" }), { target: { value: "pe" } });
    await new Promise((r) => setTimeout(r, 400));
    expect(screen.queryByRole("listbox")).toBeNull();
  });
});
