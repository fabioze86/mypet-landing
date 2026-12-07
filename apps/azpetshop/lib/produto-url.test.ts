import { describe, it, expect, vi } from "vitest";
import { ehUuid, uuidDoCaminhoDeProduto, buscarSlugDoProduto } from "./produto-url";

const ID = "30bc5dc3-c75c-4957-b7a1-8ed9c9c5e73a";

describe("uuidDoCaminhoDeProduto", () => {
  it("reconhece /produtos/<uuid>", () => {
    expect(uuidDoCaminhoDeProduto(`/produtos/${ID}`)).toBe(ID);
    expect(uuidDoCaminhoDeProduto(`/produtos/${ID.toUpperCase()}`)).toBe(ID);
  });
  it("ignora slug, outras rotas e subcaminhos", () => {
    expect(uuidDoCaminhoDeProduto("/produtos/areia-wisecat-fina-2kg")).toBeNull();
    expect(uuidDoCaminhoDeProduto(`/categoria/${ID}`)).toBeNull();
    expect(uuidDoCaminhoDeProduto(`/produtos/${ID}/x`)).toBeNull();
  });
  it("ehUuid", () => {
    expect(ehUuid(ID)).toBe(true);
    expect(ehUuid("areia-2kg")).toBe(false);
  });
});

describe("buscarSlugDoProduto", () => {
  const env = { url: "https://x.supabase.co", anonKey: "anon" };

  it("consulta o vínculo do canal e devolve o slug", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify([{ slug: "areia-2kg" }])));
    expect(await buscarSlugDoProduto(ID, "azpetshop", env, fetcher)).toBe("areia-2kg");
    const url = String(fetcher.mock.calls[0][0]);
    expect(url).toContain("channel=eq.azpetshop");
    expect(url).toContain(`product_id=eq.${ID}`);
  });
  it("null sem vínculo, com erro HTTP, com exceção ou sem ambiente", async () => {
    expect(await buscarSlugDoProduto(ID, "azpetshop", env, vi.fn().mockResolvedValue(new Response("[]")))).toBeNull();
    expect(await buscarSlugDoProduto(ID, "azpetshop", env, vi.fn().mockResolvedValue(new Response("x", { status: 500 })))).toBeNull();
    expect(await buscarSlugDoProduto(ID, "azpetshop", env, vi.fn().mockRejectedValue(new Error("rede")))).toBeNull();
    expect(await buscarSlugDoProduto(ID, "azpetshop", {}, vi.fn())).toBeNull();
  });
});
