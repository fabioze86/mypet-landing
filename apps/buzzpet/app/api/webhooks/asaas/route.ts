import { after } from "next/server";
import { getHubServiceClient } from "@mypet/core/supabase";
import { handleAsaasWebhook } from "@mypet/core/retail-webhook-server";
import { handleProgramadaWebhook } from "@mypet/core/retail-programada-webhook";
import { getRetailOrderById } from "@mypet/core/retail-orders-server";
import { clientConfig } from "@/client.config";
import { webhookEnv } from "@/lib/checkout-env";
import { RETAIL } from "@/lib/empresa";
import { emailCobrancaRecusada, emailCobrancaSemEntrega, emailProgramadaConfirmada, enviarProgramada, programadaParaEmail } from "@/lib/programada-emails";
import { avisarPedidoPago, pedidoParaEmail, smtpMailer } from "@/lib/pedido-emails";

export async function POST(request: Request) {
  let env: ReturnType<typeof webhookEnv>;
  try {
    env = webhookEnv();
  } catch (err) {
    console.error("[asaas-webhook] configuração inválida:", (err as Error).message);
    return new Response("erro de configuração", { status: 500 });
  }
  const supabase = getHubServiceClient();
  const body = await request.json().catch(() => null);

  if (RETAIL.programada) {
    const prog = await handleProgramadaWebhook(
      {
        supabase,
        asaas: env.asaas,
        channel: clientConfig.catalogChannel,
        programada: RETAIL.programada,
        onDeliveryPaid: async ({ orderId, sub, cycle }) => {
          after(async () => {
            try {
              const order = await getRetailOrderById(supabase, orderId);
              const mailer = smtpMailer();
              if (order?.accessToken) {
                await avisarPedidoPago(
                  { ...pedidoParaEmail(order, env.siteUrl, order.accessToken), gerenciarUrl: `${env.siteUrl}/programada/${sub.access_token}` },
                  mailer,
                  env.equipeEmail,
                );
              }
              if (cycle === 1) await enviarProgramada(mailer, sub.customer_email, emailProgramadaConfirmada(programadaParaEmail(sub, env.siteUrl)), "confirmacao", sub.id);
            } catch {
              // Sem a mensagem do erro: o texto do SMTP pode citar o e-mail do cliente (LGPD).
              console.error(`[asaas-webhook] avisos da compra programada falharam: assinatura ${sub.id}`);
            }
          });
        },
        onUnfulfilledCharge: async ({ subscriptionId, paymentId, motivo }) => {
          const m = emailCobrancaSemEntrega(subscriptionId, paymentId, motivo);
          await enviarProgramada(smtpMailer(), env.equipeEmail, m, "sem-entrega");
        },
        onPaymentFailed: async ({ sub, paused }) => {
          after(async () => {
            try {
              await enviarProgramada(smtpMailer(), sub.customer_email, emailCobrancaRecusada(programadaParaEmail(sub, env.siteUrl), paused), "falha", sub.id);
            } catch {
              console.error(`[asaas-webhook] aviso de falha da compra programada: assinatura ${sub.id}`);
            }
          });
        },
      },
      { token: request.headers.get("asaas-access-token"), body },
    );
    if (prog) return new Response(prog.body, { status: prog.status });
  }

  const result = await handleAsaasWebhook(
    {
      supabase,
      asaas: env.asaas,
      channel: clientConfig.catalogChannel,
      // Os e-mails saem depois da resposta, para o Asaas não esperar o SMTP.
      onPaid: async (orderId) => {
        after(async () => {
          try {
            const order = await getRetailOrderById(supabase, orderId);
            if (!order?.accessToken) return;
            await avisarPedidoPago(pedidoParaEmail(order, env.siteUrl, order.accessToken), smtpMailer(), env.equipeEmail);
          } catch (err) {
            console.error("[asaas-webhook] aviso de pedido pago falhou:", (err as Error).message);
          }
        });
      },
    },
    { token: request.headers.get("asaas-access-token"), body },
  );
  return new Response(result.body, { status: result.status });
}
