import type { Metadata, Viewport } from "next";
import { Hind } from "next/font/google";
import { ClientConfigProvider } from "@mypet/core/theme";
import { CartProvider } from "@mypet/core/components/cart-provider";
import { organizationJsonLd, jsonLdScript } from "@mypet/core/seo";
import { clientConfig } from "@/client.config";
import { EMPRESA, cepFormatado, ruaEmLinha } from "@/lib/empresa";
import { Cabecalho } from "./_componentes/cabecalho";
import { Rodape } from "./_componentes/rodape";
import "./globals.css";

const fonte = Hind({ variable: "--font-principal", subsets: ["latin"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  metadataBase: new URL(`https://${clientConfig.domain}`),
  title: {
    default: `${clientConfig.name} — produtos para revenda em pet shops`,
    template: `%s | ${clientConfig.name}`,
  },
  description:
    "Coleiras, peitorais, roupas, camas e acessórios para revenda. Abasteça seu pet shop com entrega para todo o Brasil e até 3x sem juros.",
};

export const viewport: Viewport = { themeColor: clientConfig.palette.navy };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={fonte.variable}>
      <body className="min-h-screen bg-fundo font-sans text-texto antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLdScript(
              organizationJsonLd(clientConfig, {
                legalName: EMPRESA.razaoSocial,
                taxID: EMPRESA.cnpj,
                email: EMPRESA.email,
                telephone: `+${EMPRESA.whatsapp}`,
                address: {
                  streetAddress: ruaEmLinha(EMPRESA.endereco),
                  addressLocality: EMPRESA.endereco.cidade,
                  addressRegion: EMPRESA.endereco.uf,
                  postalCode: cepFormatado(EMPRESA.endereco.cep),
                },
              }),
            ),
          }}
        />
        <ClientConfigProvider config={clientConfig}>
          <CartProvider storageKey="distribuidorapetshop_cart">
            <Cabecalho />
            {children}
            <Rodape />
          </CartProvider>
        </ClientConfigProvider>
      </body>
    </html>
  );
}
