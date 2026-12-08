"use server";

import type { Channel } from "@mypet/core/channels";
import { createRetailLead } from "@mypet/core/leads-server";
import { clientConfig } from "@/client.config";

export async function finalizarNoWhatsApp(input: { nome: string; whatsapp: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  const nome = input.nome?.trim();
  const whatsapp = input.whatsapp?.trim();
  if (!nome || !whatsapp) return { ok: false, error: "Informe seu nome e WhatsApp." };
  // Best-effort: histórico de quem mandou pedido pelo WhatsApp. Falha aqui não impede o pedido.
  const lead = await createRetailLead({ channel: clientConfig.catalogChannel as Channel, nome, whatsapp });
  if (!lead.ok) console.error("[distribuidorapetshop] lead não gravado:", lead.error);
  return { ok: true };
}
