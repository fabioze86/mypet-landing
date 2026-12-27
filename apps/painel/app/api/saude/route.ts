import { painelSaudavel } from "@/lib/saude";

export const dynamic = "force-dynamic";

export async function GET() {
  const ok = await painelSaudavel();
  return Response.json({ ok }, { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}
