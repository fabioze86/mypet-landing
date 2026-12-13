import { formatBRL } from "@mypet/core/catalog-utils";
import { formatWhatsapp } from "@mypet/core/br-validation";
import { intervalLabel, type Delivery } from "@mypet/core/retail-programada";
import type { SubRow } from "@mypet/core/retail-programada-db";
import { EMPRESA } from "@/lib/empresa";
import type { Mailer } from "@/lib/pedido-emails";

export type ProgramadaParaEmail = { customerName: string; customerEmail: string; intervalWeeks: number; nextChargeDate: string; gerenciarUrl: string };
type Msg = { subject: string; text: string };

const data = (iso: string) => iso.split("-").reverse().join("/");
const rodape = `Dúvidas? Responda este e-mail ou fale pelo WhatsApp ${formatWhatsapp(EMPRESA.whatsapp)}.`;

export function programadaParaEmail(sub: SubRow, siteUrl: string): ProgramadaParaEmail {
  return {
    customerName: sub.customer_name,
    customerEmail: sub.customer_email,
    intervalWeeks: sub.interval_weeks,
    nextChargeDate: sub.next_charge_date,
    gerenciarUrl: `${siteUrl}/programada/${sub.access_token}`,
  };
}

export function emailProgramadaConfirmada(p: ProgramadaParaEmail): Msg {
  return {
    subject: `Sua compra programada está ativa — ${EMPRESA.nomeFantasia}`,
    text: [
      `Olá, ${p.customerName}!`,
      "",
      `Sua compra programada ${intervalLabel(p.intervalWeeks)} está ativa. A próxima entrega será cobrada em ${data(p.nextChargeDate)}, com 5% de desconto, no mesmo cartão.`,
      "Avisamos por e-mail 3 dias antes de cada cobrança, com o valor.",
      "",
      `Pule, adie, mude itens ou cancele quando quiser: ${p.gerenciarUrl}`,
      "Guarde este e-mail: o link acima é o acesso à sua compra programada.",
      "",
      rodape,
    ].join("\n"),
  };
}

export function emailAvisoCobranca(p: ProgramadaParaEmail, d: Delivery, missing: string[]): Msg {
  return {
    subject: `Sua próxima entrega será cobrada em ${data(p.nextChargeDate)}`,
    text: [
      `Olá, ${p.customerName}!`,
      "",
      `Em ${data(p.nextChargeDate)} cobraremos sua compra programada no cartão:`,
      "",
      ...d.lines.map((l) => `- ${l.qty}x ${l.name} — ${formatBRL(l.unitPrice * l.qty)}`),
      `Desconto compra programada: − ${formatBRL(d.discount)}`,
      `Frete: ${formatBRL(d.shipping)}`,
      `Total: ${formatBRL(d.total)}`,
      ...(missing.length > 0 ? ["", `Fora desta entrega por falta de estoque: ${missing.join(", ")}.`] : []),
      "",
      `Quer pular, adiar ou mudar algo? ${p.gerenciarUrl}`,
      "",
      rodape,
    ].join("\n"),
  };
}

export function emailEntregaAdiada(p: ProgramadaParaEmail, missing: string[]): Msg {
  return {
    subject: "Sua entrega programada foi adiada",
    text: [
      `Olá, ${p.customerName}!`,
      "",
      `Os itens da sua compra programada estão sem estoque agora (${missing.join(", ")}), então adiamos a entrega para ${data(p.nextChargeDate)}. Nada foi cobrado.`,
      "",
      `Gerencie sua compra programada: ${p.gerenciarUrl}`,
      "",
      rodape,
    ].join("\n"),
  };
}

export function emailCobrancaRecusada(p: ProgramadaParaEmail, paused: boolean): Msg {
  return {
    subject: paused ? "Sua compra programada foi pausada" : "Não conseguimos cobrar sua compra programada",
    text: [
      `Olá, ${p.customerName}!`,
      "",
      paused
        ? "O cartão recusou a cobrança mais de uma vez, então pausamos sua compra programada. Nada mais será cobrado até você retomar."
        : "O cartão recusou a cobrança da sua compra programada. Vamos tentar de novo nos próximos dias.",
      `Para trocar o cartão${paused ? " e retomar" : ""}, acesse: ${p.gerenciarUrl}`,
      "",
      rodape,
    ].join("\n"),
  };
}

export function emailProgramadaCancelada(p: ProgramadaParaEmail): Msg {
  return {
    subject: "Sua compra programada foi cancelada",
    text: [
      `Olá, ${p.customerName}!`,
      "",
      "Sua compra programada foi cancelada e nada mais será cobrado. Pedidos já pagos continuam a caminho.",
      "",
      rodape,
    ].join("\n"),
  };
}

export function emailLinks(nome: string, links: { url: string; nextChargeDate: string }[]): Msg {
  return {
    subject: `Acesso à sua compra programada — ${EMPRESA.nomeFantasia}`,
    text: [
      `Olá, ${nome}!`,
      "",
      "Aqui está o acesso à sua compra programada:",
      ...links.map((l) => `- Próxima entrega em ${data(l.nextChargeDate)}: ${l.url}`),
      "",
      "Se você não pediu este e-mail, pode ignorá-lo.",
      "",
      rodape,
    ].join("\n"),
  };
}

/**
 * Falha de envio é registrada e nunca derruba quem chamou. LGPD: o log leva só o rótulo e o id da assinatura,
 * nunca a mensagem do SMTP (que pode citar o e-mail do cliente).
 */
export async function enviarProgramada(mailer: Mailer, to: string, msg: Msg, rotulo: string, subscriptionId?: string): Promise<void> {
  try {
    await mailer({ to, subject: msg.subject, text: msg.text });
  } catch {
    console.error(`[programada-emails] falha ao enviar (${rotulo})${subscriptionId ? `: assinatura ${subscriptionId}` : ""}`);
  }
}

/** Aviso interno: cobrança paga sem pedido (nenhum item disponível, ou sem assinatura achada). Só ids, nunca dados pessoais. */
export function emailCobrancaSemEntrega(subscriptionId: string, paymentId: string, motivo?: "sem_assinatura"): Msg {
  if (motivo === "sem_assinatura") {
    return {
      subject: "Compra programada: pagamento sem assinatura encontrada",
      text: `Chegou um pagamento da compra programada que não casou com nenhuma assinatura da loja. O webhook respondeu erro para o Asaas reenviar; se este aviso se repetir, conferir no painel do Asaas.\n\nReferência: ${subscriptionId}\nPagamento Asaas: ${paymentId}\n\nTratar manualmente (vincular, entregar ou estornar).`,
    };
  }
  return {
    subject: "Compra programada: cobrança paga sem entrega a criar",
    text: `Uma cobrança da compra programada foi paga, mas nenhum item da assinatura está disponível, então nenhum pedido foi criado.\n\nAssinatura: ${subscriptionId}\nPagamento Asaas: ${paymentId}\n\nTratar manualmente (entregar, trocar itens ou estornar).`,
  };
}
