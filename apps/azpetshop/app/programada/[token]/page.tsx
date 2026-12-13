// apps/azpetshop/app/programada/[token]/page.tsx
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getHubServiceClient } from "@mypet/core/supabase";
import { getProgramadaView } from "@mypet/core/retail-programada-manage";
import { getMenuCategorias } from "@/lib/arvore-server";
import { SiteNav } from "@mypet/core/components/site-nav";
import { BLOG_HREF } from "@/lib/blog-origin";
import { clientConfig } from "@/client.config";
import { RETAIL } from "@/lib/empresa";
import { Gerenciar } from "./gerenciar";

const { palette: P } = clientConfig;

export const metadata = { title: `Minha compra programada — ${clientConfig.name}`, robots: { index: false, follow: false }, referrer: "no-referrer" as const };

type Props = {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ novo?: string; cartao?: string }>;
};

// Com cacheComponents o acesso a params/searchParams e ao banco fica dentro de Suspense (dinâmico, nunca em cache).
export default function ProgramadaPage(props: Props) {
  return (
    <Suspense fallback={<p style={{ padding: 24, color: P.gray600 }}>Carregando…</p>}>
      <ProgramadaConteudo {...props} />
    </Suspense>
  );
}

async function ProgramadaConteudo({ params, searchParams }: Props) {
  const [{ token }, sp] = await Promise.all([params, searchParams]);
  if (!RETAIL.programada) notFound();
  const r = await getProgramadaView(getHubServiceClient(), token);
  if (!r) notFound();
  const categories = await getMenuCategorias();
  return (
    <div style={{ background: P.gray50, minHeight: "100vh", color: P.gray800 }}>
      <SiteNav categories={categories} audienceLabel={null} blogHref={BLOG_HREF} />
      <main style={{ maxWidth: 640, margin: "0 auto", padding: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 900, color: P.navy, marginBottom: 8 }}>Minha compra programada</h1>
        {sp.novo && (
          <p role="status" style={{ background: P.pinkLight, padding: 12, borderRadius: 12, marginBottom: 16 }}>
            Pagamento recebido! Você vai receber a confirmação por e-mail, com este mesmo link.
          </p>
        )}
        {sp.cartao && (
          <p role="status" style={{ background: P.pinkLight, padding: 12, borderRadius: 12, marginBottom: 16 }}>
            Cartão atualizado. Esta entrega foi cobrada e já está sendo preparada.
          </p>
        )}
        <Gerenciar token={token} view={r.view} intervals={RETAIL.programada.intervalsWeeks} />
        <p style={{ marginTop: 24, fontSize: 13 }}>
          <Link href="/politicas/compra-programada" style={{ color: P.gray600 }}>Regras da compra programada</Link>
        </p>
      </main>
    </div>
  );
}
