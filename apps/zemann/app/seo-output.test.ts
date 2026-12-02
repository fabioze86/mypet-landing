import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sitemap from "./sitemap";
import { GET } from "./llms.txt/route";
import { GUIDES_DIR, listGuides, readRawContent } from "@/lib/content";

const PUBLISHED_CASES = ["my-pet-na-amazon", "catalogo-hub", "hub-comercial", "agente-my-pet"];
const HIDDEN = [
  "/cases/feiticos",
  "vendor-ou-seller-na-amazon",
  "buy-box-na-amazon",
  // Rascunhos até o Fábio preencher valores e case (combinado em 2026-12-02).
  "margem-real-amazon",
  "ecommerce-b2b",
];
const NEW_PATHS = [
  "/amazon-vendor-central",
  "/guias/mensagem-carrinho-abandonado",
  "/guias/brand-registry-amazon",
  "/guias/vender-na-amazon-cpf-cnpj-mei",
  "/marketing-para-industria",
  "/marketing-para-pet-shop",
];
const SERVICE_PATHS = [
  "/seo-para-ecommerce",
  "/trafego-pago-para-ecommerce",
  "/cro-otimizacao-de-conversao",
  "/email-marketing-para-ecommerce",
  "/ux-para-ecommerce",
  "/social-media-para-marcas",
  "/assessoria-de-marketing-digital",
];

describe("sitemap e llms.txt com o conteúdo real", () => {
  beforeEach(() => {
    vi.stubEnv("ZEMANN_SHOW_DRAFTS", "");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("sitemap não expõe rascunhos nem case não autorizado e lista os 4 cases", () => {
    const urls = sitemap().map((e) => e.url);
    for (const hidden of HIDDEN) expect(urls.some((u) => u.includes(hidden)), hidden).toBe(false);
    for (const slug of PUBLISHED_CASES) expect(urls.some((u) => u.endsWith(`/cases/${slug}`)), slug).toBe(true);
  });

  it("llms.txt segue a mesma regra", async () => {
    const body = await GET().text();
    for (const hidden of HIDDEN) expect(body, hidden).not.toContain(hidden);
    for (const slug of PUBLISHED_CASES) expect(body, slug).toContain(`/cases/${slug}`);
  });

  it("sitemap lista as 7 páginas de serviço", () => {
    const urls = sitemap().map((e) => e.url);
    for (const path of SERVICE_PATHS) expect(urls, path).toContain(`https://www.zemann.com.br${path}`);
  });

  it("llms.txt lista as 7 páginas de serviço", async () => {
    const body = await GET().text();
    for (const path of SERVICE_PATHS) expect(body, path).toContain(`https://www.zemann.com.br${path})`);
  });

  it("guia publicado não tem link no texto para guia em rascunho (seria 404)", () => {
    const published = new Set(listGuides().map((guide) => guide.slug));
    for (const file of readRawContent(GUIDES_DIR)) {
      if (!published.has(file.slug)) continue;
      for (const [, slug] of file.body.matchAll(/\]\(\/guias\/([a-z0-9-]+)\)/g)) {
        expect(published.has(slug), `${file.slug} → /guias/${slug}`).toBe(true);
      }
    }
  });

  it("sitemap e llms.txt incluem as páginas novas publicadas", async () => {
    const urls = sitemap().map((e) => e.url);
    const body = await GET().text();
    for (const path of NEW_PATHS) {
      expect(urls, path).toContain(`https://www.zemann.com.br${path}`);
      expect(body, path).toContain(`https://www.zemann.com.br${path})`);
    }
  });
});
