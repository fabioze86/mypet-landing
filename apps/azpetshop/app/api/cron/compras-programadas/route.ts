import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { getHubServiceClient } from "@mypet/core/supabase";
import { prepararCobrancas } from "@mypet/core/retail-programada-cron";
import { clientConfig } from "@/client.config";
import { cronEnv } from "@/lib/checkout-env";
import { RETAIL } from "@/lib/empresa";
import { smtpMailer } from "@/lib/pedido-emails";
import { emailAvisoCobranca, emailEntregaAdiada, programadaParaEmail } from "@/lib/programada-emails";

export const maxDuration = 300;

function autorizado(header: string | null, secret: string): boolean {
  const esperado = Buffer.from(`Bearer ${secret}`);
  const recebido = Buffer.from(header ?? "");
  return recebido.length === esperado.length && timingSafeEqual(recebido, esperado);
}

export async function GET(request: Request) {
  // Sempre responde a cada chamada: fora do pré-render do build (que rodava o handler e logava "CRON_SECRET ausente").
  await connection();
  // Autentica antes de montar o restante do ambiente; sem CRON_SECRET falha fechado (500).
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("[programada-cron] configuração inválida: CRON_SECRET ausente");
    return new Response("erro de configuração", { status: 500 });
  }
  if (!autorizado(request.headers.get("authorization"), secret)) return new Response("não autorizado", { status: 401 });
  if (!RETAIL.programada) return Response.json({ avisadas: 0, adiadas: 0, falhas: 0 });

  let env: ReturnType<typeof cronEnv>;
  let mailer: ReturnType<typeof smtpMailer>;
  try {
    env = cronEnv();
    mailer = smtpMailer();
  } catch (err) {
    console.error("[programada-cron] configuração inválida:", (err as Error).message);
    return new Response("erro de configuração", { status: 500 });
  }
  const resumo = await prepararCobrancas({
    supabase: getHubServiceClient(),
    asaas: env.asaas,
    melhorEnvio: env.melhorEnvio,
    channel: clientConfig.catalogChannel,
    programada: RETAIL.programada,
    // Ao contrário de enviarProgramada, aqui a falha de envio sobe: a rotina precisa saber para tentar de novo.
    onNotice: async (n) => {
      const p = programadaParaEmail(n.sub, env.siteUrl);
      const msg = n.kind === "aviso" ? emailAvisoCobranca(p, n.delivery, n.missing) : emailEntregaAdiada(p, n.missing);
      try {
        await mailer({ to: n.sub.customer_email, subject: msg.subject, text: msg.text });
      } catch (err) {
        // Sem a mensagem do erro: o texto do SMTP pode citar o e-mail do cliente (LGPD).
        console.error(`[programada-cron] falha ao enviar (${n.kind}): assinatura ${n.sub.id}`);
        throw err;
      }
    },
  });
  console.log("[programada-cron] resumo:", JSON.stringify(resumo));
  return Response.json(resumo);
}
