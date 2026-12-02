import Link from "next/link";
import { serviceJsonLd } from "@/lib/jsonld";
import { PAGES } from "@/lib/pages";
import type { SegmentInfo } from "@/lib/segments";
import { serviceSummary } from "@/lib/services";
import { Breadcrumbs } from "./breadcrumbs";
import { CtaBlock } from "./cta-block";
import { CtaLink } from "./cta-link";
import { FaqList } from "./faq-list";
import { JsonLd } from "./json-ld";
import { MarkedText } from "./marked-text";

const SECTION_TITLE = "text-2xl font-bold text-ink md:text-3xl";
const CARD = "rounded-lg border border-line p-6";

// Modelo das páginas de segmento: mesmo visual das páginas de serviço.
export function SegmentPage({ segment }: { segment: SegmentInfo }) {
  const cta = `segmento_${segment.key.replace(/-/g, "_")}`;
  return (
    <main id="conteudo" className="mx-auto max-w-6xl px-4 pt-10">
      <JsonLd
        data={serviceJsonLd({
          name: segment.title,
          description: segment.description,
          path: segment.path,
          serviceType: segment.nav,
        })}
      />
      <Breadcrumbs items={[{ name: "Início", path: "/" }, { name: segment.nav, path: segment.path }]} />

      <p className="mt-6 text-sm font-semibold uppercase tracking-wide text-accent">Segmentos Zemann</p>
      <h1 className="mt-2 max-w-4xl text-4xl font-extrabold leading-tight text-ink md:text-5xl">{segment.h1}</h1>
      <p className="mt-6 max-w-3xl text-lg leading-relaxed text-ink-soft"><MarkedText text={segment.intro} /></p>
      <CtaLink href={PAGES.contato.path} cta={`${cta}_topo`} className="mt-8">Fale com um especialista</CtaLink>

      {segment.topics.map((topic) => (
        <section key={topic.title} className="mt-16 max-w-3xl">
          <h2 className={SECTION_TITLE}>{topic.title}</h2>
          <p className="mt-4 text-lg leading-relaxed text-ink-soft"><MarkedText text={topic.text} /></p>
          {topic.link ? (
            <Link href={topic.link.href} className="mt-4 inline-block font-semibold text-accent hover:underline">
              {topic.link.label} →
            </Link>
          ) : null}
        </section>
      ))}

      <section className="mt-16">
        <h2 className={SECTION_TITLE}>Serviços que mais usamos com {segment.name.toLowerCase()}</h2>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {segment.services.map((item) => {
            const target = serviceSummary(item.key);
            return (
              <Link key={target.key} href={target.path} className={`${CARD} transition-colors hover:border-accent`}>
                <h3 className="text-lg font-semibold text-ink">{target.name}</h3>
                <p className="mt-2 leading-relaxed text-ink-soft">{item.text}</p>
                <span aria-hidden className="mt-4 inline-block font-semibold text-accent">→</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="mt-16 max-w-4xl">
        <h2 className={SECTION_TITLE}>Perguntas frequentes</h2>
        <FaqList items={segment.faq} headingLevel={3} withJsonLd />
      </section>

      <CtaBlock
        title={segment.cta.title}
        text={segment.cta.text}
        href={PAGES.contato.path}
        cta={`${cta}_final`}
        label="Fale com um especialista"
      />
    </main>
  );
}
