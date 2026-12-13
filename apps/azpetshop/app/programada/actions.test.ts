import { beforeEach, describe, expect, it, vi } from "vitest";

const sends: unknown[] = [];
let subs: { id: string; customer_email: string; customer_name: string; access_token: string; next_charge_date: string }[] = [];
let boom = false;
const marcados: string[][] = [];

vi.mock("next/server", () => ({ after: (fn: () => Promise<void>) => void fn() }));
vi.mock("@mypet/core/supabase", () => ({ getHubServiceClient: () => ({}) }));
vi.mock("@mypet/core/retail-programada-manage", () => ({
  marcarLinkEnviado: async (_c: unknown, ids: string[]) => void marcados.push(ids),
  linksPorEmail: async () => {
    if (boom) throw new Error("db caiu para m@x.com");
    return subs;
  },
}));
vi.mock("@/lib/pedido-emails", () => ({ smtpMailer: () => async (m: unknown) => void sends.push(m) }));
vi.mock("@/lib/programada-emails", () => ({
  emailLinks: (nome: string, links: unknown[]) => ({ subject: "s", text: `${nome} ${JSON.stringify(links)}` }),
  enviarProgramada: async (mailer: (m: unknown) => Promise<void>, to: string, msg: object) => mailer({ to, ...msg }),
}));

import { reenviarLink } from "./actions";

beforeEach(() => {
  sends.length = 0;
  marcados.length = 0;
  subs = [];
  boom = false;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("reenviarLink", () => {
  it("devolve a mesma mensagem com e sem compra programada", async () => {
    const sem = await reenviarLink("a@x.com");
    subs = [{ id: "sub-1", customer_email: "m@x.com", customer_name: "Maria", access_token: "tok", next_charge_date: "2026-12-20" }];
    const com = await reenviarLink("m@x.com");
    expect(com).toEqual(sem);
    expect(sends).toHaveLength(1);
    expect(marcados).toEqual([["sub-1"]]);
  });

  it("falha na consulta devolve a mesma mensagem e não loga o e-mail", async () => {
    const ok = await reenviarLink("a@x.com");
    boom = true;
    expect(await reenviarLink("m@x.com")).toEqual(ok);
    expect(console.error).toHaveBeenCalled();
    expect((console.error as unknown as { mock: { calls: unknown[][] } }).mock.calls.flat().join(" ")).not.toContain("m@x.com");
  });

  it("entrada que não é texto não quebra", async () => {
    expect((await reenviarLink(undefined as unknown as string)).message).toContain("Se houver");
  });
});
