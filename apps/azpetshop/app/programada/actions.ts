"use server";

import { after } from "next/server";
import { getHubServiceClient } from "@mypet/core/supabase";
import { linksPorEmail, marcarLinkEnviado } from "@mypet/core/retail-programada-manage";
import { clientConfig } from "@/client.config";
import { smtpMailer } from "@/lib/pedido-emails";
import { emailLinks, enviarProgramada } from "@/lib/programada-emails";

const MENSAGEM_REENVIO = "Se houver uma compra programada neste e-mail, enviamos o link de acesso agora.";

export async function reenviarLink(email: string): Promise<{ message: string }> {
  try {
    const subs = typeof email === "string" ? await linksPorEmail(getHubServiceClient(), email) : [];
    if (subs.length > 0) {
      await marcarLinkEnviado(getHubServiceClient(), subs.map((s) => s.id));
      const siteUrl = process.env.SITE_URL ?? `https://${clientConfig.domain}`;
      const to = subs[0].customer_email;
      const msg = emailLinks(subs[0].customer_name, subs.map((s) => ({ url: `${siteUrl}/programada/${s.access_token}`, nextChargeDate: s.next_charge_date })));
      // O envio roda depois da resposta: o tempo de resposta não revela se o e-mail tem compra programada.
      after(async () => {
        try {
          await enviarProgramada(smtpMailer(), to, msg, "reenvio");
        } catch {
          // Sem a mensagem do erro: o texto do SMTP pode citar o e-mail do cliente (LGPD).
          console.error("[programada] reenvio do link falhou");
        }
      });
    }
  } catch {
    console.error("[programada] reenvio do link falhou na consulta");
  }
  // Mesma resposta sempre: não revela se o e-mail tem compra programada.
  return { message: MENSAGEM_REENVIO };
}
