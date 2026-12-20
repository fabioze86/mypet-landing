// apps/azpetshop/app/programada/page.tsx
import { getMenuCategorias } from "@/lib/arvore-server";
import { SiteNav } from "@mypet/core/components/site-nav";
import { BLOG_HREF } from "@/lib/blog-origin";
import { clientConfig } from "@/client.config";
import { ReenviarForm } from "./reenviar-form";

const { palette: P } = clientConfig;

export const metadata = { title: `Acessar minha compra programada — ${clientConfig.name}`, robots: { index: false } };

export default async function ReenviarPage() {
  const categories = await getMenuCategorias();
  return (
    <div style={{ background: P.gray50, minHeight: "100vh", color: P.gray800 }}>
      <SiteNav categories={categories} audienceLabel={null} blogHref={BLOG_HREF} />
      <main style={{ maxWidth: 480, margin: "0 auto", padding: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 900, color: P.navy, marginBottom: 8 }}>Minha compra programada</h1>
        <p style={{ marginBottom: 16 }}>Informe o e-mail da compra e enviaremos o link para gerenciar suas entregas.</p>
        <ReenviarForm />
      </main>
    </div>
  );
}
