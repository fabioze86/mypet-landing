import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { ClientConfigProvider } from "@mypet/core/theme";
import { CartProvider } from "@mypet/core/components/cart-provider";
import { CheckoutBar } from "./checkout/checkout-bar";
import { organizationJsonLd, jsonLdScript } from "@mypet/core/seo";
import { clientConfig } from "@/client.config";
import RegisterSW from "./components/register-sw";
import InstallPrompt from "./components/install-prompt";
import { IdentityGateProvider } from "./identity/identity-gate";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(`https://${clientConfig.domain}`),
  title: `${clientConfig.name} — ${clientConfig.tagline}`,
  description:
    "Catálogo de atacado para pet shops e distribuidores. Cadastro gratuito, cotações sob consulta.",
  appleWebApp: {
    capable: true,
    title: clientConfig.name,
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: clientConfig.palette.navy,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdScript(organizationJsonLd(clientConfig)) }}
        />
        <ClientConfigProvider config={clientConfig}>
          <CartProvider>
            <IdentityGateProvider>
              {children}
              {/* usePathname em rota com parâmetro dinâmico exige Suspense com cacheComponents. */}
              <Suspense fallback={null}>
                <CheckoutBar />
                {/* Dentro do CartProvider para subir acima da CartBar. */}
                <InstallPrompt />
              </Suspense>
            </IdentityGateProvider>
          </CartProvider>
          <RegisterSW />
          <Analytics />
        </ClientConfigProvider>
      </body>
    </html>
  );
}
