import { connection } from "next/server";
import { getFeedGoogleXml } from "@/lib/feed-google-server";

// Feed do Google Merchant Center: https://www.distribuidorapetshop.com.br/feeds/google.xml
// (cadastrar no Merchant Center como "busca programada", uma vez por dia).
export async function GET() {
  // Responde a cada pedido (sem pré-render no build): um erro do banco durante o
  // build não pode virar um 503 fixo. Os dados ficam em cache em getFeedGoogleXml.
  await connection();
  try {
    const xml = await getFeedGoogleXml();
    return new Response(xml, {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=0, s-maxage=3600",
      },
    });
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    return new Response("Feed indisponível", { status: 503, headers: { "Retry-After": "3600" } });
  }
}
