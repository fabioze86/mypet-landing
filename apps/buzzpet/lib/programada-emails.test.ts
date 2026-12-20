// apps/azpetshop/lib/programada-emails.test.ts
import { describe, expect, it, vi } from "vitest";
import {
  emailAvisoCobranca,
  emailCobrancaRecusada,
  emailCobrancaSemEntrega,
  emailEntregaAdiada,
  emailLinks,
  emailProgramadaCancelada,
  emailProgramadaConfirmada,
  enviarProgramada,
  type ProgramadaParaEmail,
} from "./programada-emails";

const p: ProgramadaParaEmail = {
  customerName: "Maria",
  customerEmail: "m@x.com",
  intervalWeeks: 4,
  nextChargeDate: "2027-01-09",
  gerenciarUrl: "https://www.azpetshop.com.br/programada/tok",
};

describe("e-mails da compra programada", () => {
  it("confirmação leva intervalo, próxima data e link", () => {
    const m = emailProgramadaConfirmada(p);
    expect(m.text).toContain("a cada 4 semanas");
    expect(m.text).toContain("09/01/2027");
    expect(m.text).toContain(p.gerenciarUrl);
  });
  it("aviso mostra valor, desconto e itens que saíram", () => {
    const d = { lines: [{ id: "a", name: "Areia", qty: 2, unitPrice: 50, programada: true }], subtotal: 100, discount: 5, shipping: 20, total: 115 };
    const m = emailAvisoCobranca(p, d, ["Tapete"]);
    expect(m.subject).toContain("09/01/2027");
    expect(m.text).toMatch(/115,00/);
    expect(m.text).toContain("Tapete");
    expect(m.text).toContain(p.gerenciarUrl);
  });
  it("adiada, recusada, pausada, cancelada e links", () => {
    expect(emailEntregaAdiada(p, ["Areia"]).text).toContain("Areia");
    expect(emailCobrancaRecusada(p, false).text).toContain("trocar o cartão");
    expect(emailCobrancaRecusada(p, true).subject).toContain("pausada");
    expect(emailProgramadaCancelada(p).text).toContain("cancelada");
    expect(emailLinks("Maria", [{ url: p.gerenciarUrl, nextChargeDate: "2027-01-09" }]).text).toContain(p.gerenciarUrl);
  });
  it("enviarProgramada não lança quando o SMTP falha e não loga o e-mail", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    await enviarProgramada(async () => { throw new Error("smtp"); }, "m@x.com", { subject: "s", text: "t" }, "aviso");
    expect(spy.mock.calls.flat().join(" ")).not.toContain("m@x.com");
    spy.mockRestore();
  });
  it("I7: falha do SMTP loga só o rótulo e o id da assinatura, nunca a mensagem do erro", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    await enviarProgramada(async () => { throw new Error("550 mailbox m@x.com unavailable"); }, "m@x.com", { subject: "s", text: "t" }, "aviso", "sub-1");
    const log = spy.mock.calls.flat().join(" ");
    expect(log).toContain("aviso");
    expect(log).toContain("sub-1");
    expect(log).not.toContain("m@x.com");
    expect(log).not.toContain("550");
    spy.mockRestore();
  });
  it("aviso interno de pagamento sem assinatura leva só os ids", () => {
    const m = emailCobrancaSemEntrega("sub-1", "pay_1", "sem_assinatura");
    expect(m.subject).toContain("sem assinatura");
    expect(m.text).toContain("sub-1");
    expect(m.text).toContain("pay_1");
  });
  it("aviso interno de cobrança sem entrega leva só os ids", () => {
    const m = emailCobrancaSemEntrega("sub-1", "pay_1");
    expect(m.text).toContain("sub-1");
    expect(m.text).toContain("pay_1");
  });
});
