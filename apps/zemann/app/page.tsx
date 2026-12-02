import Link from "next/link";
import { listCases, listGuides } from "@/lib/content";
import { HOME_FAQ } from "@/lib/faq";
import { PAGES } from "@/lib/pages";
import { resolveRelated } from "@/lib/related";
import { SEGMENT_LIST } from "@/lib/segments";
import { pageMetadata } from "@/lib/seo";
import { ComparisonTable } from "./_components/comparison-table";
import { FaqList } from "./_components/faq-list";
import { CtaLink } from "./_components/cta-link";
import { CtaTrio } from "./_components/cta-trio";
import { HeroIllustration } from "./_components/hero-illustration";
import { OfferLadder } from "./_components/offer-ladder";
import { ServicesGrid } from "./_components/services-grid";
import { StatsBand } from "./_components/stats-band";

export const metadata = pageMetadata(PAGES.home);

// Bastidor real do fundador (fonte: Fábio). Sem números além dos 17 anos.
const EXPERIENCE: [string, string][] = [
  ["Fábrica", "Indústria própria de acessórios pet: custo de produção, lote mínimo e relação com distribuidor."],
  ["Distribuidora e atacado", "Venda para pet shops com tabela por volume, showroom e reposição de estoque."],
  ["E-commerce B2B", "Loja de atacado com cadastro de CNPJ, pedido pelo WhatsApp e reativação de clientes."],
  ["Amazon Vendor e Seller", "Marca própria na Amazon: pedidos de compra (1P), catálogo, Ads e margem por SKU."],
];

export default function HomePage() {
  const cases = listCases();
  const guides = listGuides().slice(0, 6);
  // Guia de e-commerce B2B entra como terceiro segmento quando estiver publicado.
  const segments = [
    ...SEGMENT_LIST.map((segment) => ({ path: segment.path, title: segment.nav, description: segment.hint })),
    ...resolveRelated(["/guias/ecommerce-b2b"]).map((link) => ({ ...link, title: "E-commerce B2B" })),
  ];
  return (
    <main id="conteudo">
      {/* Hero no estilo Cloudflare: título grande à esquerda, ilustração à direita. */}
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 pt-16 pb-12 md:pt-24 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-accent">Amazon é o nosso carro-chefe</p>
          <h1 className="mt-4 text-4xl font-extrabold leading-[1.05] tracking-tight text-ink md:text-6xl">
            Agência de e-commerce para marcas, indústrias e lojas virtuais
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft">
            A Zemann é uma agência de e-commerce criada por quem tem 17 anos de empresa própria no mercado pet: fábrica,
            distribuidora, e-commerce B2B, showroom de atacado e marca própria na Amazon. Cuidamos dos canais que fazem
            uma marca vender online — Amazon, SEO, tráfego pago, conversão e e-mail — com decisões guiadas por margem.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <CtaLink href={PAGES.contato.path} cta="hero_contato">Fale com um especialista</CtaLink>
            <CtaLink href="#servicos" cta="hero_servicos" variant="secondary">Ver serviços</CtaLink>
          </div>
        </div>
        <div className="hidden lg:block">
          <HeroIllustration />
        </div>
      </section>

      <section id="servicos" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-12">
        <h2 className="text-2xl font-bold text-ink md:text-3xl">Serviços</h2>
        <p className="mt-2 max-w-3xl text-ink-soft">Comece por um canal ou combine vários. A Amazon é o nosso carro-chefe.</p>
        <div className="mt-6">
          <ServicesGrid />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12">
        <h2 className="text-2xl font-bold text-ink md:text-3xl">Consultoria de e-commerce feita por quem opera</h2>
        <p className="mt-2 max-w-3xl text-ink-soft">
          A experiência vem do dia a dia de uma operação própria, não de curso. É ela que define o que priorizamos em cada
          cliente.
        </p>
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {EXPERIENCE.map(([title, text]) => (
            <div key={title} className="rounded-lg border border-line p-6">
              <h3 className="text-lg font-semibold text-ink">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12">
        <h2 className="text-2xl font-bold text-ink md:text-3xl">Segmentos que conhecemos por dentro</h2>
        <p className="mt-2 max-w-3xl text-ink-soft">Onde temos operação própria, e não só clientes.</p>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {segments.map((segment) => (
            <Link key={segment.path} href={segment.path} data-cta="home_segmento" className="rounded-lg border border-line p-6 transition-colors hover:border-accent">
              <h3 className="text-lg font-semibold text-ink">{segment.title}</h3>
              <p className="mt-2 text-sm text-ink-soft">{segment.description}</p>
              <span aria-hidden className="mt-4 inline-block font-semibold text-accent">→</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Faixa Amazon: números, comparativo e etapas da oferta do módulo carro-chefe. */}
      <section className="mx-auto max-w-6xl px-4 pt-12 pb-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-accent">Carro-chefe</p>
        <h2 className="mt-2 text-2xl font-bold text-ink md:text-3xl">Amazon com quem opera uma marca lá todos os dias</h2>
        <p className="mt-4 max-w-3xl leading-relaxed text-ink-soft">
          Estruturamos o catálogo, corrigimos os anúncios e organizamos os números da sua operação na Amazon, com
          tecnologia própria conectada à API oficial da Amazon e testada na nossa própria marca.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <CtaLink href={PAGES.diagnostico.path} cta="amazon_diagnostico">Agendar diagnóstico da conta</CtaLink>
          <CtaLink href={PAGES.marcas.path} cta="amazon_marcas" variant="secondary">Para marcas</CtaLink>
          <CtaLink href={PAGES.sellers.path} cta="amazon_sellers" variant="secondary">Para sellers</CtaLink>
        </div>
      </section>

      <StatsBand />

      <section className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="text-2xl font-bold text-ink md:text-3xl">Na Amazon: Zemann, outras agências ou curso?</h2>
        <p className="mt-2 max-w-3xl text-ink-soft">A diferença está em quem executa e em que números você passa a enxergar.</p>
        <div className="mt-6">
          <ComparisonTable />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="text-2xl font-bold text-ink md:text-3xl">Como trabalhamos na Amazon</h2>
        <p className="mt-2 max-w-3xl text-ink-soft">Três etapas. Você pode começar pelo diagnóstico e decidir o resto depois.</p>
        <div className="mt-6">
          <OfferLadder />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="text-2xl font-bold text-ink md:text-3xl">Consultoria de marketing digital ou execução?</h2>
        <p className="mt-4 max-w-3xl leading-relaxed text-ink-soft">
          Se a sua empresa já tem time executando, a{" "}
          <Link href="/assessoria-de-marketing-digital" className="font-medium text-accent underline underline-offset-2">
            assessoria de marketing digital
          </Link>{" "}
          entrega plano, prioridades e acompanhamento. Se não tem, o nosso time executa os canais escolhidos. Dá para
          começar de um jeito e mudar depois.
        </p>
      </section>

      {guides.length > 0 ? (
        <section className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-2xl font-bold text-ink md:text-3xl">Guias</h2>
          <p className="mt-2 max-w-3xl text-ink-soft">O que aprendemos operando, escrito para quem decide.</p>
          <ul className="mt-6 grid gap-6 md:grid-cols-2">
            {guides.map((guide) => (
              <li key={guide.slug}>
                <Link href={`/guias/${guide.slug}`} data-cta="home_guia" className="block h-full rounded-lg border border-line p-6 transition-colors hover:border-accent">
                  <h3 className="text-lg font-semibold text-ink">{guide.title}</h3>
                  <p className="mt-2 text-sm text-ink-soft">{guide.description}</p>
                </Link>
              </li>
            ))}
          </ul>
          <CtaLink href={PAGES.guias.path} cta="home_guias" variant="secondary" className="mt-6">Ver todos os guias</CtaLink>
        </section>
      ) : null}

      {cases.length > 0 ? (
        <section className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-2xl font-bold text-ink md:text-3xl">Cases</h2>
          <p className="mt-2 max-w-3xl text-ink-soft">Problema, solução e impacto, com o que foi construído e por quê.</p>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {cases.map((item) => (
              <Link key={item.slug} href={`/cases/${item.slug}`} data-cta="home_case" className="rounded-lg border border-line p-6 transition-colors hover:border-accent">
                <p className="text-sm font-semibold text-accent">{item.client}</p>
                <h3 className="mt-2 text-xl font-semibold text-ink">{item.title}</h3>
                <p className="mt-2 text-ink-soft">{item.description}</p>
              </Link>
            ))}
          </div>
          <CtaLink href={PAGES.cases.path} cta="home_cases" variant="secondary" className="mt-6">Ver todos os cases</CtaLink>
        </section>
      ) : null}

      <section className="mx-auto max-w-4xl px-4 py-12">
        <h2 className="text-2xl font-bold text-ink md:text-3xl">Perguntas frequentes</h2>
        <FaqList items={HOME_FAQ} headingLevel={3} withJsonLd />
      </section>

      <CtaTrio />
    </main>
  );
}
