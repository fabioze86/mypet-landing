import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { formatCnpj, formatWhatsapp } from "@mypet/core/br-validation";
import { EMPRESA } from "@/lib/empresa";
import { POLITICAS } from "@/lib/politicas";
import { checkoutOptions } from "@mypet/core/features";
import { clientConfig } from "@/client.config";
import { SiteFooter } from "./site-footer";

describe("SiteFooter", () => {
  it("mostra razão social, CNPJ formatado, e-mail e endereço", () => {
    render(<SiteFooter />);
    expect(screen.getByText(new RegExp(EMPRESA.razaoSocial))).toBeInTheDocument();
    expect(screen.getByText(new RegExp(formatCnpj(EMPRESA.cnpj).replace(/[./-]/g, "\\$&")))).toBeInTheDocument();
    expect(screen.getByRole("link", { name: EMPRESA.email })).toHaveAttribute("href", `mailto:${EMPRESA.email}`);
    expect(screen.getByText(new RegExp(EMPRESA.endereco.cidade))).toBeInTheDocument();
  });

  it("o WhatsApp é um link para wa.me", () => {
    render(<SiteFooter />);
    const link = screen.getByRole("link", { name: `WhatsApp ${formatWhatsapp(EMPRESA.whatsapp)}` });
    expect(link).toHaveAttribute("href", `https://wa.me/${EMPRESA.whatsapp}`);
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("linka as 4 políticas", () => {
    render(<SiteFooter />);
    for (const p of POLITICAS) {
      expect(screen.getByRole("link", { name: p.titulo })).toHaveAttribute("href", `/politicas/${p.slug}`);
    }
  });

  // Pix e cartão só aparecem com o checkout online ligado (o Merchant Center confere a promessa).
  it("mostra as formas de pagamento conforme o checkout do site", () => {
    render(<SiteFooter />);
    if (checkoutOptions(clientConfig.features).online) {
      expect(screen.getByText(/Pix e cartão de crédito/)).toBeInTheDocument();
    } else {
      expect(screen.queryByText(/Pix/)).not.toBeInTheDocument();
      expect(screen.getByText(/combinadas pelo WhatsApp/)).toBeInTheDocument();
    }
  });

  it("não tem link de blog (o blog é da AZ Pet)", () => {
    render(<SiteFooter />);
    expect(screen.queryByRole("link", { name: /Blog/ })).toBeNull();
  });

  it("tem as colunas Comprar e Atalhos com links para as categorias", () => {
    render(<SiteFooter />);
    expect(screen.getByRole("heading", { name: "Comprar" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Laços" })).toHaveAttribute("href", "/categoria/lacos");
    expect(screen.getByRole("link", { name: "Tapete higiênico" })).toHaveAttribute("href", "/categoria/tapete-higienico");
    expect(screen.getByRole("heading", { name: "Atalhos" })).toBeInTheDocument();
  });

  it("traz o pedido pelo WhatsApp de quem não achou o produto", () => {
    render(<SiteFooter />);
    expect(screen.getByText(/Não achou o produto/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Chamar no WhatsApp" })).toHaveAttribute("href", "/cotacao");
  });
});
