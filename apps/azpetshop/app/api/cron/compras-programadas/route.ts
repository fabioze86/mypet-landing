import { timingSafeEqual } from "node:crypto";
import { getHubServiceClient } from "@mypet/core/supabase";
import { prepararCobrancas } from "@mypet/core/retail-programada-cron";
import { clientConfig } from "@/client.config";
import { cronEnv } from "@/lib/checkout-env";
import { RETAIL } from "@/lib/empresa";
import { smtpMailer } from "@/lib/pedido-emails";
import { emailAvisoCobranca, emailEntregaAdiada, enviarProgramada, programadaParaEmail } from "@/lib/programada-emails";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function autorizado(header: string | null, secret: string): boolean {
  const esperado = Buffer.from(`Bearer ${secret}`);
  const recebido = Buffer.from(header ?? "");
  return recebido.length === esperado.length && timingSafeEqual(recebido, esperado);
}

export async function GET(request: Request) {
  let env: ReturnType<typeof cronEnv>;
  try {
    env = cronEnv();
  } catch (err) {
    console.error("[programada-cron] configuração inválida:", (err as Error).message);
    return new Response("erro de configuração", { status: 500 });
  }
  if (!autorizado(request.headers.get("authorization"), env.cronSecret)) return new Response("não autorizado", { status: 401 });
  if (!RETAIL.programada) return Response.json({ avisadas: 0, adiadas: 0, falhas: 0 });

  const mailer = smtpMailer();
  const resumo = await prepararCobrancas({
    supabase: getHubServiceClient(),
    asaas: env.asaas,
    melhorEnvio: env.melhorEnvio,
    channel: clientConfig.catalogChannel,
    programada: RETAIL.programada,
    onNotice: async (n) => {
      const p = programadaParaEmail(n.sub, env.siteUrl);
      const msg = n.kind === "aviso" ? emailAvisoCobranca(p, n.delivery, n.missing) : emailEntregaAdiada(p, n.missing);
      await enviarProgramada(mailer, n.sub.customer_email, msg, n.kind);
    },
  });
  console.log("[programada-cron] resumo:", JSON.stringify(resumo));
  return Response.json(resumo);
}
