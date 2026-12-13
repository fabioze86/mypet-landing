// apps/azpetshop/app/programada/[token]/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { getHubServiceClient } from "@mypet/core/supabase";
import { aplicarAcao, trocarCartao, type Acao, type ManageDeps } from "@mypet/core/retail-programada-manage";
import { clientConfig } from "@/client.config";
import { checkoutEnv } from "@/lib/checkout-env";
import { RETAIL } from "@/lib/empresa";
import { smtpMailer } from "@/lib/pedido-emails";
import { emailProgramadaCancelada, enviarProgramada, programadaParaEmail } from "@/lib/programada-emails";

const INDISPONIVEL = "Indisponível no momento. Tente novamente mais tarde.";

function deps(): ManageDeps | null {
  if (!RETAIL.programada) return null;
  try {
    const env = checkoutEnv();
    return { supabase: getHubServiceClient(), asaas: env.asaas, melhorEnvio: env.melhorEnvio, channel: clientConfig.catalogChannel, programada: RETAIL.programada, siteUrl: env.siteUrl };
  } catch (e) {
    console.error("[programada] configuração ausente:", e instanceof Error ? e.message : e);
    return null;
  }
}

export async function acaoProgramada(token: string, acao: Acao): Promise<{ ok: true } | { ok: false; error: string }> {
  // Argumentos de server action vêm do navegador: confere o formato antes de qualquer consulta.
  if (typeof token !== "string" || !acao || typeof acao !== "object") return { ok: false, error: INDISPONIVEL };
  const d = deps();
  if (!d) return { ok: false, error: INDISPONIVEL };
  const r = await aplicarAcao(d, token, acao);
  if (!r.ok) return r;
  if (acao.tipo === "cancelar") {
    try {
      await enviarProgramada(smtpMailer(), r.sub.customer_email, emailProgramadaCancelada(programadaParaEmail(r.sub, d.siteUrl)), "cancelamento");
    } catch (err) {
      console.error("[programada] aviso de cancelamento:", r.sub.id, (err as Error).message);
    }
  }
  revalidatePath(`/programada/${token}`);
  return { ok: true };
}

export async function novoCartao(token: string): Promise<{ ok: true; paymentUrl: string } | { ok: false; error: string }> {
  if (typeof token !== "string") return { ok: false, error: INDISPONIVEL };
  const d = deps();
  if (!d) return { ok: false, error: INDISPONIVEL };
  return trocarCartao(d, token);
}
