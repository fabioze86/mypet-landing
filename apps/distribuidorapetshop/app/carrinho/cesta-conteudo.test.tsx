import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CartProvider } from "@mypet/core/components/cart-provider";

vi.mock("./actions", () => ({ finalizarNoWhatsApp: vi.fn(async () => ({ ok: true })) }));
import { CestaConteudo } from "./cesta-conteudo";

const ID = "11111111-1111-4111-8111-111111111111";
const guardar = (qty: number) =>
  localStorage.setItem("teste_cesta_pg", JSON.stringify({ items: [{ id: ID, name: "Coleira Nylon", sku: "", brand: "DG", img: "/c.jpg", qty, unitPrice: 50, listPrice: 60 }] }));
const renderizar = (checkout: { online: boolean; whatsapp: boolean }) =>
  render(<CartProvider storageKey="teste_cesta_pg"><CestaConteudo checkout={checkout} /></CartProvider>);

beforeEach(() => localStorage.clear());

describe("CestaConteudo", () => {
  it("cesta vazia mostra chamada para a loja", () => {
    renderizar({ online: true, whatsapp: false });
    expect(screen.getByText("Sua cesta está vazia")).toBeInTheDocument();
  });

  it("lista itens com subtotal e leva ao checkout quando o pagamento online está ligado", () => {
    guardar(3);
    renderizar({ online: true, whatsapp: false });
    expect(screen.getByText("Coleira Nylon")).toBeInTheDocument();
    expect(screen.getAllByText(/R\$\s150,00/).length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "Fechar compra" })).toHaveAttribute("href", "/checkout");
    expect(screen.queryByRole("button", { name: /WhatsApp/ })).toBeNull();
  });

  it("muda quantidade e remove", () => {
    guardar(1);
    renderizar({ online: true, whatsapp: false });
    fireEvent.click(screen.getByRole("button", { name: "Aumentar quantidade de Coleira Nylon" }));
    expect(screen.getAllByText(/R\$\s100,00/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Remover Coleira Nylon" }));
    expect(screen.getByText("Sua cesta está vazia")).toBeInTheDocument();
  });

  it("com WhatsApp, mostra o formulário de envio do pedido", () => {
    guardar(1);
    renderizar({ online: false, whatsapp: true });
    expect(screen.queryByRole("link", { name: "Fechar compra" })).toBeNull();
    expect(screen.getByRole("button", { name: "Enviar pedido pelo WhatsApp" })).toBeInTheDocument();
  });

  describe("envio pelo WhatsApp", () => {
    const preencher = () => {
      fireEvent.change(screen.getByLabelText("Seu nome ou nome da loja"), { target: { value: "Pet Bom" } });
      fireEvent.change(screen.getByLabelText("WhatsApp com DDD"), { target: { value: "11999998888" } });
      fireEvent.click(screen.getByRole("button", { name: "Enviar pedido pelo WhatsApp" }));
    };
    afterEach(() => vi.restoreAllMocks());

    it("janela abriu: chama window.open com wa.me, limpa a cesta e confirma o envio", async () => {
      const abrir = vi.spyOn(window, "open").mockReturnValue({} as Window);
      guardar(1);
      renderizar({ online: false, whatsapp: true });
      preencher();
      await waitFor(() => expect(screen.getByText("Pedido enviado!")).toBeInTheDocument());
      expect(abrir).toHaveBeenCalledTimes(1);
      expect(String(abrir.mock.calls[0][0])).toContain("wa.me");
      expect(screen.getByRole("link", { name: "Abrir o WhatsApp" })).toBeInTheDocument();
      expect(JSON.parse(localStorage.getItem("teste_cesta_pg") ?? '{"items":[]}').items).toHaveLength(0);
    });

    it("janela bloqueada: não limpa a cesta até clicar no link", async () => {
      vi.spyOn(window, "open").mockReturnValue(null);
      guardar(1);
      renderizar({ online: false, whatsapp: true });
      preencher();
      const link = await screen.findByRole("link", { name: "Abrir o WhatsApp" });
      expect(screen.queryByText("Pedido enviado!")).toBeNull();
      expect(JSON.parse(localStorage.getItem("teste_cesta_pg") ?? "{}").items).toHaveLength(1);
      fireEvent.click(link);
      await waitFor(() => expect(screen.getByText("Pedido enviado!")).toBeInTheDocument());
      expect(JSON.parse(localStorage.getItem("teste_cesta_pg") ?? '{"items":[]}').items).toHaveLength(0);
    });

    it("validação: sem WhatsApp válido não abre nada", () => {
      const abrir = vi.spyOn(window, "open").mockReturnValue({} as Window);
      guardar(1);
      renderizar({ online: false, whatsapp: true });
      fireEvent.change(screen.getByLabelText("Seu nome ou nome da loja"), { target: { value: "Pet Bom" } });
      fireEvent.change(screen.getByLabelText("WhatsApp com DDD"), { target: { value: "123" } });
      fireEvent.click(screen.getByRole("button", { name: "Enviar pedido pelo WhatsApp" }));
      expect(screen.getByRole("alert")).toBeInTheDocument();
      expect(abrir).not.toHaveBeenCalled();
    });
  });
});
