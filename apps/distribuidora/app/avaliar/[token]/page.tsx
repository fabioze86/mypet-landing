import { Suspense } from "react";
import { getHubClient } from "@mypet/core/supabase";
import { getReviewInviteToken, getOrderItemsForReview } from "@mypet/core/reviews-server";
import { getCategories } from "@mypet/core/catalog";
import { LeadGateProvider } from "@mypet/core/components/lead-gate";
import { SiteNav } from "@mypet/core/components/site-nav";
import { ReviewForm } from "@mypet/core/components/review-form";
import { clientConfig } from "@/client.config";
import { submitReview } from "./actions";

const { palette: PALETTE } = clientConfig;

async function ReviewInviteContent({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = getHubClient();
  const invite = await getReviewInviteToken(supabase, token);

  if (!invite) {
    return (
      <main style={{ maxWidth: 520, margin: "0 auto", padding: "60px 24px", textAlign: "center" }}>
        <h1 style={{ fontSize: 22, fontWeight: 900, color: PALETTE.navy, marginBottom: 12 }}>
          Link inválido ou expirado
        </h1>
        <p style={{ fontSize: 14, color: PALETTE.gray600 }}>
          Este link de avaliação não é mais válido. Se você recebeu um convite recente por e-mail, tente
          abrir o link diretamente dele.
        </p>
      </main>
    );
  }

  const items = await getOrderItemsForReview(supabase, invite.orderId);

  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: "40px 24px 80px" }}>
      <h1 style={{ fontSize: 26, fontWeight: 900, color: PALETTE.navy, marginBottom: 8 }}>
        Avalie sua compra
      </h1>
      <p style={{ fontSize: 14, color: PALETTE.gray600, marginBottom: 24 }}>
        Sua opinião ajuda outros lojistas a escolher os melhores produtos.
      </p>
      <ReviewForm items={items} submitReview={(input) => submitReview(token, input)} />
    </main>
  );
}

export default async function AvaliarPage({ params }: { params: Promise<{ token: string }> }) {
  const categories = await getCategories();

  return (
    <div style={{ fontFamily: "'Nunito', 'Nunito Sans', sans-serif", background: PALETTE.gray50, minHeight: "100vh", color: PALETTE.gray800 }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&family=Nunito+Sans:wght@400;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
      `}</style>

      <LeadGateProvider>
        <SiteNav categories={categories} />
        <Suspense fallback={null}>
          <ReviewInviteContent params={params} />
        </Suspense>
      </LeadGateProvider>
    </div>
  );
}
