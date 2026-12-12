import { AMAZON_CLUSTER, PAGES } from "@/lib/pages";
import { pageMetadata } from "@/lib/seo";
import { serviceJsonLd } from "@/lib/jsonld";
import { Breadcrumbs } from "../_components/breadcrumbs";
import { CtaBlock } from "../_components/cta-block";
import { CtaLink } from "../_components/cta-link";
import { FaqList } from "../_components/faq-list";
import { JsonLd } from "../_components/json-ld";
import { MarkedText } from "../_components/marked-text";
import { RelatedLinks } from "../_components/related-links";

const page = PAGES.vendor;
export const metadata = pageMetadata(page);

const SECTION_TITLE = "text-2xl font-bold text-ink md:text-3xl";
const TEXT = "mt-4 max-w-3xl text-lg leading-relaxed text-ink-soft";

const COMPARISON: [string, string, string][] = [
  ["Quem vende ao consumidor", "A Amazon", "A sua empresa"],
  ["Quem define o preço final", "A Amazon", "Você"],
  ["Como você recebe", "Fatura dos pedidos de compra (POs)", "Repasse das vendas, já descontadas as tarifas"],
  ["Acesso", "Por convite da Amazon", "Cadastro aberto no Seller Central"],
  ["Trabalho do dia a dia", "Confirmar POs, entregar no prazo, negociar condições", "Preço, estoque, Buy Box, Ads e atendimento"],
];

const DAILY: [string, string][] = [
  [
    "Pedidos de compra (POs)",
    "A Amazon manda pedidos com quantidades e prazos. Cada pedido precisa ser confirmado — inteiro ou em parte — e o que foi confirmado precisa chegar no prazo. Confirmar o que não vai conseguir entregar custa mais caro do que recusar.",
  ],
  [
    "Preço",
    "A Amazon define o preço ao consumidor. Você negocia o custo que ela paga. Quando ela baixa o preço de venda, o efeito aparece na pressão por condições comerciais e na comparação que os seus outros clientes fazem.",
  ],
  [
    "Estoque",
    "Os pedidos chegam em ondas. Sem previsão e estoque de segurança, a operação passa a confirmar parcial o tempo todo, e isso pesa nos pedidos seguintes. [PREENCHER: como a My Pet planeja estoque para os POs]",
  ],
  [
    "Margem",
    "A conta não é só custo de venda menos custo do produto: entram acordos comerciais, devoluções e penalidades por falha de entrega. Calculamos a rentabilidade de cada pedido com o custo real antes de confirmar.",
  ],
];

const WHEN_YES = [
  "Produtos de giro alto, que a Amazon quer comprar em volume.",
  "Time enxuto, que prefere vender para um cliente grande a operar varejo.",
  "Marca que aceita não controlar o preço final na Amazon.",
];

const WHEN_NO = [
  "O preço na Amazon precisa ficar alinhado com distribuidores e lojistas.",
  "Catálogo com muitos itens de giro baixo, que a Amazon não vai comprar.",
  "Margem já apertada como Seller: como Vendor, ela costuma ser menor por unidade.",
];

const HOW_WE_HELP: [string, string][] = [
  ["Decisão Vendor, Seller ou híbrido", "Margem por produto nos dois modelos, antes de mudar qualquer coisa."],
  ["Operação de POs", "Pedidos confirmados no prazo e rentabilidade de cada pedido com o seu custo real."],
  ["Catálogo e conteúdo", "Cadastro em escala, títulos, bullets e A+ dentro das regras da categoria."],
  ["Registro de marca e pendências", "Brand Registry, anúncios suprimidos e atributos faltando resolvidos."],
];

const FAQ = [
  {
    q: "Vale a pena sair do Seller e virar Vendor? Em que situação não vale?",
    a: "Vale quando o produto tem giro alto, a marca aceita não controlar o preço final e o time prefere vender em volume para um cliente só. Não vale quando o preço na Amazon precisa ficar alinhado com outros canais, quando boa parte do catálogo tem giro baixo ou quando a margem como Seller já está apertada. Muitas marcas acabam no modelo híbrido. [PREENCHER: como foi a decisão da My Pet de operar como Vendor]",
  },
  {
    q: "O que a Amazon não te conta sobre aceitar ou recusar pedidos (POs) como Vendor?",
    a: "O que dá para dizer de antemão: confirmar o que você não vai conseguir entregar sai mais caro do que recusar, porque a falha de entrega vira penalidade e piora o seu histórico como fornecedor. [PREENCHER: bastidor do Fabio sobre aceitar, recusar e confirmar parcial — e o que acontece com os pedidos seguintes]",
  },
  {
    q: "Dá para ser Vendor e Seller ao mesmo tempo sem brigar consigo mesmo no preço?",
    a: "Dá, desde que cada produto tenha um dono. O conflito aparece quando o mesmo item é vendido pelos dois lados: a Amazon baixa o preço e a sua oferta como Seller perde a Buy Box ou é obrigada a acompanhar. A divisão que costuma funcionar: linha de giro no Vendor; lançamentos, kits e itens de preço sensível no Seller.",
  },
  {
    q: "O que fazer quando a Amazon para de mandar pedido?",
    a: "Primeiro, olhar o que mudou do seu lado: produto com pendência no catálogo, custo acima do que a Amazon consegue revender com margem, histórico de entrega. Depois, o lado dela: sazonalidade e estoque que ela ainda tem parado. [PREENCHER: o que o Fabio já fez quando os pedidos pararam]",
  },
];

export default function VendorCentralPage() {
  return (
    <main id="conteudo" className="mx-auto max-w-6xl px-4 pt-10">
      <JsonLd
        data={serviceJsonLd({
          name: page.title,
          description: page.description,
          path: page.path,
          serviceType: "Consultoria de Amazon Vendor Central",
        })}
      />
      <Breadcrumbs items={[{ name: "Início", path: "/" }, { name: "Amazon Vendor Central", path: page.path }]} />

      <p className="mt-6 text-sm font-semibold uppercase tracking-wide text-accent">Amazon · Vendor (1P)</p>
      <h1 className="mt-2 max-w-4xl text-4xl font-extrabold leading-tight text-ink md:text-5xl">{page.h1}</h1>
      <p className="mt-6 max-w-3xl text-lg leading-relaxed text-ink-soft">
        Pouca gente no Brasil sabe, mas a Amazon, diferentemente do Mercado Livre, tem um programa de fornecedores
        para compra direta de mercadorias. Funciona como com qualquer fornecedor tradicional: pedido de compra,
        faturamento, agendamento de entrega e pagamento faturado. Geralmente com prazos extensos, como todo grande
        varejista costuma negociar.
      </p>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed text-ink-soft">
        Nós operamos uma marca própria como
        Vendor e ajudamos indústrias e marcas a decidir se esse modelo compensa — e a tocar o dia a dia dele sem perder
        margem.
      </p>
      <CtaLink href={PAGES.diagnostico.path} cta="vendor_topo_diagnostico" className="mt-8">Agendar diagnóstico</CtaLink>

      <section className="mt-16">
        <h2 className={SECTION_TITLE}>Vendor Central ou Seller Central: a diferença que importa</h2>
        <p className={TEXT}>
          Esse programa é o Vendor Central, e a grande diferença para o modelo que a maioria conhece, o Seller, está em
          quem define o preço. Como Seller, a empresa cria o anúncio, define e monitora seus preços e é responsável pela
          escolha da modalidade de entrega e até pelo acompanhamento do pedido. Como Vendor, o fornecedor fatura para a
          Amazon, que vai definir o preço pelo qual o produto será vendido ao consumidor final na plataforma.
        </p>
        <p className={TEXT}>
          Embora o fornecedor não tenha tanto controle sobre o preço que a Amazon vai oferecer ao consumidor final, e as
          negociações e os descontos possam ser agressivos para atender à política da Amazon, ele pode ganhar em volume e
          em uma relação comercial mais simples: atende um ou poucos pedidos maiores, em vez de dezenas ou até milhares
          de pedidos individuais, como acontece no Seller.
        </p>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr>
                <th scope="col" className="border-b-2 border-line bg-surface px-3 py-2 font-semibold">Critério</th>
                <th scope="col" className="border-b-2 border-line bg-surface px-3 py-2 font-semibold">Vendor (1P)</th>
                <th scope="col" className="border-b-2 border-line bg-surface px-3 py-2 font-semibold">Seller (3P)</th>
              </tr>
            </thead>
            <tbody>
              {COMPARISON.map(([label, vendor, seller]) => (
                <tr key={label}>
                  <th scope="row" className="border-b border-line px-3 py-2 font-medium text-ink">{label}</th>
                  <td className="border-b border-line px-3 py-2 text-ink-soft">{vendor}</td>
                  <td className="border-b border-line px-3 py-2 text-ink-soft">{seller}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-16">
        <h2 className={SECTION_TITLE}>Como ser fornecedor da Amazon</h2>
        <p className={TEXT}>
          Para ter acesso ao Vendor Central, não existe um formulário aberto ao público. É preciso ser convidado pela
          equipe de compras da Amazon.
        </p>
        <p className={TEXT}>
          <MarkedText text="Na prática, o que pesa para o convite é ter marca, catálogo organizado e produto com demanda comprovada — muitas vezes construída antes como Seller. [PREENCHER: como a My Pet chegou ao Vendor]" />
        </p>
      </section>

      <section className="mt-16">
        <h2 className={SECTION_TITLE}>O dia a dia de quem é Vendor: POs, preço, estoque e margem</h2>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {DAILY.map(([title, text]) => (
            <div key={title} className="rounded-lg border border-line p-6">
              <h3 className="text-lg font-semibold text-ink">{title}</h3>
              <p className="mt-2 leading-relaxed text-ink-soft"><MarkedText text={text} /></p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-16">
        <h2 className={SECTION_TITLE}>Quando ser Vendor compensa (e quando não)</h2>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div className="rounded-lg border border-line p-6">
            <h3 className="text-lg font-semibold text-ink">Compensa quando</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-ink-soft">
              {WHEN_YES.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
          <div className="rounded-lg border border-line p-6">
            <h3 className="text-lg font-semibold text-ink">Não compensa quando</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-ink-soft">
              {WHEN_NO.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
        </div>
      </section>

      <section className="mt-16">
        <h2 className={SECTION_TITLE}>Como a Zemann ajuda fornecedores da Amazon</h2>
        <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {HOW_WE_HELP.map(([title, text]) => (
            <div key={title} className="rounded-lg border border-line p-6">
              <h3 className="text-lg font-semibold text-ink">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-16 max-w-4xl">
        <h2 className={SECTION_TITLE}>Perguntas frequentes</h2>
        <FaqList items={FAQ} headingLevel={3} withJsonLd />
      </section>

      <RelatedLinks
        title="Conteúdos sobre Amazon"
        paths={AMAZON_CLUSTER.filter((path) => path !== page.path)}
        cta="vendor_relacionado"
      />

      <CtaBlock
        title="Vendor, Seller ou os dois?"
        text="O diagnóstico mostra a margem por produto nos dois modelos e o que corrigir primeiro."
        href={PAGES.diagnostico.path}
        cta="vendor_final_diagnostico"
        label="Agendar diagnóstico"
      />
    </main>
  );
}
