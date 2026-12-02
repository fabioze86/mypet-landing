import { siteConfig } from "@/site.config";
import type { CaseMeta, GuideMeta } from "./content";
import { PAGES } from "./pages";
import { SEGMENT_LIST } from "./segments";
import { SERVICES } from "./services";

export type IndexEntry = {
  path: string;
  title: string;
  description: string;
  lastModified?: string;
  section: "Páginas" | "Serviços" | "Segmentos" | "Guias" | "Cases";
};

export function buildSiteIndex(guides: GuideMeta[], cases: CaseMeta[]): IndexEntry[] {
  return [
    ...Object.values(PAGES).map((page) => ({
      path: page.path,
      title: page.title,
      description: page.description,
      section: "Páginas" as const,
    })),
    ...Object.values(SERVICES).map((service) => ({
      path: service.path,
      title: service.title,
      description: service.description,
      section: "Serviços" as const,
    })),
    ...SEGMENT_LIST.map((segment) => ({
      path: segment.path,
      title: segment.title,
      description: segment.description,
      section: "Segmentos" as const,
    })),
    ...guides.map((guide) => ({
      path: `/guias/${guide.slug}`,
      title: guide.title,
      description: guide.description,
      lastModified: guide.updatedAt,
      section: "Guias" as const,
    })),
    ...cases.map((item) => ({
      path: `/cases/${item.slug}`,
      title: item.title,
      description: item.description,
      lastModified: item.updatedAt,
      section: "Cases" as const,
    })),
  ];
}

export function renderLlmsTxt(entries: IndexEntry[]): string {
  const sections: IndexEntry["section"][] = ["Páginas", "Serviços", "Segmentos", "Guias", "Cases"];
  const lines = [
    `# ${siteConfig.name}`,
    "",
    `> ${siteConfig.tagline}. Agência independente, sem vínculo com a Amazon, o Google ou a Meta, com um time que executa junto com o cliente.`,
    "",
    "A Amazon é o carro-chefe: atende marcas e indústrias (vendor e seller) e sellers estabelecidos no Brasil, com tecnologia conectada à API oficial da Amazon (SP-API) e oferta em três etapas: diagnóstico da conta, implantação (30 a 90 dias) e gestão contínua.",
    "",
    "Outros serviços, em ordem de prioridade: SEO para e-commerce, tráfego pago para e-commerce (Google Shopping, Google Ads e Amazon Ads), CRO, e-mail marketing e CRM, assessoria de marketing digital, UX e social media.",
    "",
    "Segmentos com vivência própria: mercado pet (17 anos de empresa própria: fábrica, distribuidora, e-commerce B2B e showroom de atacado), indústria e e-commerce B2B.",
  ];
  for (const section of sections) {
    const items = entries.filter((entry) => entry.section === section);
    if (items.length === 0) continue;
    lines.push("", `## ${section}`, "");
    for (const item of items) {
      lines.push(`- [${item.title}](${siteConfig.url}${item.path}): ${item.description}`);
    }
  }
  return `${lines.join("\n")}\n`;
}
