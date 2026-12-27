import nodemailer from "nodemailer";

export function smtpConfigurado(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS && env.EMAIL_REMETENTE);
}

async function enviar(para: string, assunto: string, texto: string): Promise<void> {
  const porta = Number(process.env.SMTP_PORT || 587);
  const transporte = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: porta,
    secure: porta === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await transporte.sendMail({ from: process.env.EMAIL_REMETENTE, to: para, subject: assunto, text: texto });
}

export function enviarRedefinicao(email: string, url: string): Promise<void> {
  return enviar(
    email,
    "Redefinir sua senha do painel",
    `Para criar uma senha nova, abra o link abaixo. Ele vale por 1 hora.\n\n${url}\n\nSe não foi você que pediu, ignore este e-mail.`,
  );
}

/** Devolve se o convite saiu por e-mail. A falha não perde o convite: o link aparece no painel. */
export async function enviarConvite(email: string, loja: string, url: string): Promise<boolean> {
  if (!smtpConfigurado()) return false;
  try {
    await enviar(
      email,
      `Convite para o painel da loja ${loja}`,
      `Você foi convidado para acessar o painel da loja ${loja}. O link vale por 7 dias:\n\n${url}`,
    );
    return true;
  } catch (erro) {
    console.error("[painel] convite não enviado:", (erro as Error).message);
    return false;
  }
}
