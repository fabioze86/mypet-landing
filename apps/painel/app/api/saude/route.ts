import { bancoResponde } from "@mypet/plataforma/conexao";

export const dynamic = "force-dynamic";

export async function GET() {
  const ok = await bancoResponde();
  return Response.json({ ok }, { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}
