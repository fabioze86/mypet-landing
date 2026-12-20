import type { Metadata, Viewport } from "next";
import { Cinzel, Cormorant_Garamond, Montserrat } from "next/font/google";
import { ClientConfigProvider } from "@mypet/core/theme";
import { CartProvider } from "@mypet/core/components/cart-provider";
import { organizationJsonLd, jsonLdScript } from "@mypet/core/seo";
import { clientConfig } from "@/client.config";
import { EMPRESA, cepFormatado, ruaEmLinha } from "@/lib/empresa";
import { SCRIPT_PUBLICO } from "@/lib/publico";
import { GoogleAnalytics } from "./google-analytics";
import { SiteFooter } from "./site-footer";
import "./globals.css";

// Identidade BuzzPet: Cinzel no logo (B grande e versaletes), Cormorant Garamond nos
// títulos e Montserrat no texto (a mesma família do "MODA PET EXCLUSIVA").
const logo = Cinzel({ variable: "--font-logo-marca", subsets: ["latin"], weight: ["500", "600"] });
const titulo = Cormorant_Garamond({ variable: "--font-titulo", subsets: ["latin", "latin-ext"], weight: ["500", "600", "700"], style: ["normal", "italic"] });
const texto = Montserrat({ variable: "--font-texto", subsets: ["latin", "latin-ext"], style: ["normal", "italic"] });

export const metadata: Metadata = {
  metadataBase: new URL(`https://${clientConfig.domain}`),
  title: `${clientConfig.name} — ${clientConfig.tagline}`,
  description:
    "Laços e bandanas para banho e tosa e para o seu pet, direto da fábrica. Também tapete higiênico, areia e camas, com entrega para todo o Brasil.",
};

export const viewport: Viewport = {
  themeColor: clientConfig.palette.navy,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${logo.variable} ${titulo.variable} ${texto.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_PUBLICO }} />
      </head>
      <body className="min-h-full flex flex-col">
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
          <CartProvider>
            {children}
            <SiteFooter />
          </CartProvider>
        </ClientConfigProvider>
        <GoogleAnalytics />
      </body>
    </html>
  );
}
