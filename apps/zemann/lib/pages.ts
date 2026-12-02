import { SEGMENT_LIST } from "./segments";
import { SERVICES } from "./services";

export type PageKey =
  | "home"
  | "marcas"
  | "sellers"
  | "diagnostico"
  | "vendor"
  | "cases"
  | "guias"
  | "faq"
  | "sobre"
  | "contato";

export type PageInfo = {
  path: string;
  title: string;
  description: string;
  // H1 quando difere do title (o title carrega palavras que não cabem no H1).
  h1?: string;
  nav?: string;
};

// Páginas do grupo Amazon que se ligam entre si e ao diagnóstico.
// Guias em rascunho são ignorados por lib/related.ts até serem publicados.
export const AMAZON_CLUSTER: string[] = [
  "/amazon-vendor-central",
  "/guias/brand-registry-amazon",
  "/guias/margem-real-amazon",
  "/guias/vender-na-amazon-cpf-cnpj-mei",
  "/consultoria-amazon-para-marcas",
  "/consultoria-amazon-para-sellers",
  "/diagnostico-conta-amazon",
];

// Fonte única de título/descrição das páginas fixas: usada no metadata,
// na navegação, no sitemap e no llms.txt.
export const PAGES: Record<PageKey, PageInfo> = {
  home: {
    path: "/",
    // Título absoluto (a home não recebe o sufixo do layout).
    title: "Agência de e-commerce: Amazon, SEO e tráfego | Zemann",
    description:
      "Agência de e-commerce com 17 anos de empresa própria no mercado pet: Amazon Vendor e Seller, SEO, tráfego pago, CRO e e-mail para marcas e indústrias.",
  },
  marcas: {
    path: "/consultoria-amazon-para-marcas",
    title: "Consultoria de Amazon para marcas e indústrias",
    description:
      "Para marcas e indústrias que querem entrar ou crescer na Amazon: vendor ou seller, catálogo em escala, conteúdo e operação com margem.",
    nav: "Para marcas",
  },
  sellers: {
    path: "/consultoria-amazon-para-sellers",
    title: "Consultoria de Amazon para sellers",
    description:
      "Para sellers que pararam de crescer na Amazon: Buy Box, anúncios com pendência, Amazon Ads e margem real por SKU, com execução junto ao seu time.",
    nav: "Para sellers",
  },
  diagnostico: {
    path: "/diagnostico-conta-amazon",
    title: "Diagnóstico de conta Amazon (Seller e Vendor)",
    h1: "Diagnóstico de conta Amazon",
    description:
      "Diagnóstico de conta Amazon para Seller e Vendor: anúncios, pendências, Buy Box, Amazon Ads e margem real por SKU, com plano de ação priorizado.",
    nav: "Diagnóstico",
  },
  vendor: {
    path: "/amazon-vendor-central",
    title: "Amazon Vendor Central no Brasil: como funciona",
    h1: "Amazon Vendor Central no Brasil: o que muda na prática",
    description:
      "Amazon Vendor Central no Brasil na prática: o que muda entre Vendor (1P) e Seller (3P), quando cada um compensa e o que a operação de POs exige.",
    nav: "Vendor Central",
  },
  cases: {
    path: "/cases",
    title: "Cases de Amazon, dados e IA",
    description:
      "Estudos de caso da Zemann: problema, solução e impacto em operações de Amazon, catálogo, dados comerciais e agentes de IA.",
    nav: "Cases",
  },
  guias: {
    path: "/guias",
    title: "Guias de Amazon e e-commerce",
    description:
      "Guias práticos de Amazon e e-commerce escritos por quem opera: Vendor Central, Brand Registry, margem real, carrinho abandonado e venda no atacado.",
    nav: "Guias",
  },
  faq: {
    path: "/perguntas-frequentes",
    title: "Perguntas frequentes",
    description:
      "Como a Zemann trabalha, serviços, prazos, acesso às contas e o que esperar do módulo Amazon: as dúvidas mais comuns antes de começar.",
  },
  sobre: {
    path: "/sobre",
    title: "Sobre a Zemann e Fábio Zemann",
    description:
      "A Zemann é uma agência de e-commerce fundada por Fábio Zemann, com 17 anos de empresa própria no mercado pet e marca própria na Amazon.",
    nav: "Sobre",
  },
  contato: {
    path: "/contato",
    title: "Contato",
    description:
      "Fale com o time da Zemann sobre Amazon, SEO, tráfego pago, CRO, e-mail, UX, social media ou assessoria. Resposta em até 1 dia útil.",
  },
};

export type MenuGroup = { label: string; items: { page: PageInfo; hint: string }[] };

export const MENU_GROUPS: MenuGroup[] = [
  {
    label: "Amazon",
    items: [
      { page: PAGES.vendor, hint: "Ser fornecedor da Amazon (1P) na prática" },
      { page: PAGES.marcas, hint: "Entrar e crescer na Amazon como vendor ou seller" },
      { page: PAGES.sellers, hint: "Buy Box, pendências, Ads e margem por SKU" },
      { page: PAGES.diagnostico, hint: "Auditoria da conta com plano de ação" },
    ],
  },
  {
    label: "Serviços",
    items: Object.values(SERVICES).map((service) => ({ page: service, hint: service.summary })),
  },
  {
    label: "Segmentos",
    items: SEGMENT_LIST.map((segment) => ({ page: segment, hint: segment.hint })),
  },
  {
    label: "Recursos",
    items: [
      { page: PAGES.guias, hint: "Amazon, conversão e atacado na prática" },
      { page: PAGES.cases, hint: "Problema, solução e impacto" },
      { page: PAGES.faq, hint: "Dúvidas antes de começar" },
      { page: PAGES.sobre, hint: "A agência e o nosso time" },
      { page: PAGES.contato, hint: "Fale com um especialista" },
    ],
  },
];
