import type { FaqItem } from "./content";
import type { ServiceKey, ServiceTopic } from "./services";

export type SegmentKey = "industria" | "pet-shop";

export type SegmentInfo = {
  key: SegmentKey;
  name: string;
  path: string;
  title: string;
  description: string;
  h1: string;
  nav: string;
  hint: string;
  intro: string;
  topics: ServiceTopic[];
  services: { key: ServiceKey; text: string }[];
  faq: FaqItem[];
  cta: { title: string; text: string };
};

// Páginas de segmento: nichos em que a Zemann tem vivência própria.
// Regras de copy: experiência real do Fábio, sem números inventados;
// onde faltar exemplo, marcador [PREENCHER: ...].
export const SEGMENTS: Record<SegmentKey, SegmentInfo> = {
  industria: {
    key: "industria",
    name: "Indústria",
    path: "/marketing-para-industria",
    title: "Marketing para indústria: SEO, B2B e Google Ads",
    description:
      "Marketing digital para indústria feito por quem tem fábrica: SEO B2B, Google Ads, Amazon e e-commerce para o fabricante vender mais.",
    h1: "Marketing para indústria, de quem também tem fábrica",
    nav: "Marketing para indústria",
    hint: "SEO B2B, Google Ads e canal direto para fabricantes",
    intro:
      "Marketing para indústria não é marketing de varejo com outro logotipo. O fabricante vende para distribuidor, para lojista e, cada vez mais, direto ao consumidor — e cada um procura de um jeito. A Zemann nasceu de uma operação com indústria própria de acessórios pet, distribuidora e e-commerce: falamos a língua de custo de produção, lote mínimo e política comercial. [PREENCHER: detalhes da fábrica de acessórios pet — desde quando, o que produz]",
    topics: [
      {
        title: "Marketing digital para indústria: o que muda do varejo",
        text: "O ciclo de venda é mais longo, quem decide nem sempre é quem usa e o pedido é maior. Isso muda o que medir: um contato qualificado de um distribuidor vale mais do que muitas visitas. E muda o conteúdo: catálogo técnico, ficha de produto, condições comerciais e prova de capacidade de entrega.",
      },
      {
        title: "SEO para indústria e SEO B2B",
        text: "Quem procura fornecedor pesquisa termos específicos: o nome técnico do produto, \"fabricante de\", \"fornecedor de\" com a região. São poucas buscas, mas de gente pronta para comprar em volume. SEO B2B é ter uma página para cada linha de produto e cada aplicação, com o que o comprador precisa para pedir orçamento.",
        link: { href: "/seo-para-ecommerce", label: "SEO para e-commerce e B2B" },
      },
      {
        title: "Tráfego pago B2B e Google Ads para indústria",
        text: "Google Ads para indústria funciona melhor em termos de alta intenção e com negativação pesada: quem busca \"barato\", \"varejo\" ou \"usado\" raramente é cliente do fabricante. A meta da campanha é o contato qualificado, acompanhado até virar pedido, e não o clique.",
        link: { href: "/trafego-pago-para-ecommerce", label: "Tráfego pago guiado por margem" },
      },
      {
        title: "Do distribuidor ao canal direto: Amazon e e-commerce",
        text: "Vender direto ao consumidor, pela Amazon ou por loja própria, dá margem e dados, mas mexe com a relação com distribuidores e lojistas. O caminho que defendemos: política de preço clara antes de abrir o canal, e canal direto para linhas e lançamentos que não competem de frente com os parceiros.",
        link: { href: "/amazon-vendor-central", label: "Amazon Vendor Central para fabricantes" },
      },
    ],
    services: [
      { key: "seo", text: "Uma página para cada linha e aplicação, encontrada por quem compra em volume." },
      { key: "trafego-pago", text: "Google Ads em termos de alta intenção, medido até o pedido." },
      { key: "amazon", text: "Vendor, Seller ou híbrido, sem atropelar a política comercial." },
    ],
    faq: [
      {
        q: "A indústria deve vender direto ao consumidor ou isso briga com o distribuidor?",
        a: "Briga se o preço direto for menor do que o lojista consegue praticar. Não briga quando existe política comercial clara: preço sugerido respeitado no canal próprio, linhas exclusivas para cada canal e o canal direto usado para lançamentos e para entender o consumidor. [PREENCHER: como a fábrica do Fabio equilibrou venda direta e distribuidores]",
      },
      {
        q: "Google Ads funciona com ciclo de venda longo?",
        a: "Funciona, desde que a meta não seja a venda no mesmo dia. Medimos o contato qualificado e acompanhamos até virar pedido, mesmo que leve semanas. Sem essa ligação entre o anúncio e o pedido no comercial, a campanha aprende a trazer contatos que nunca compram.",
      },
      {
        q: "SEO B2B vale a pena com poucas buscas por mês?",
        a: "Vale, porque cada busca é de alguém com intenção de compra em volume. Poucas pesquisas de compradores valem mais do que muitas buscas de curiosos. O que importa é a página certa aparecer para o termo técnico certo.",
      },
      {
        q: "Por onde começa uma indústria sem marketing estruturado?",
        a: "Pelo básico que o comprador procura: catálogo atualizado e fácil de achar, uma página por linha de produto e contato que responde rápido. Depois, Google Ads nos termos de maior intenção, para medir a demanda. O canal direto ao consumidor vem por último, com a política comercial definida.",
      },
    ],
    cta: {
      title: "Vamos conversar sobre a sua indústria?",
      text: "Conte como a sua fábrica vende hoje e o nosso time responde em até 1 dia útil.",
    },
  },
  "pet-shop": {
    key: "pet-shop",
    name: "Pet shop",
    path: "/marketing-para-pet-shop",
    title: "Marketing para pet shop e e-commerce pet",
    description: "Marketing para pet shop de quem está há 17 anos no mercado pet: estratégia de vendas, banho e tosa, e-commerce pet e marketing digital que traz cliente.",
    h1: "Marketing para pet shop, de quem está no mercado pet há 17 anos",
    nav: "Marketing para pet shop",
    hint: "Vendas, banho e tosa e e-commerce pet",
    intro: "Marketing para pet shop funciona quando entende como o tutor compra: ração por recorrência, acessório por impulso, banho e tosa por confiança. São 17 anos de empresa própria no mercado pet — fábrica, distribuidora que atende pet shops, e-commerce e showroom de atacado. Conhecemos o pet shop pelo lado do fornecedor, e é desse balcão que vêm as nossas ideias. [PREENCHER: experiência/exemplo do Fabio com pet shops atendidos pela distribuidora]",
    topics: [
      {
        title: "Marketing digital para pet shop: o que traz cliente",
        text: "Para o pet shop de bairro, o primeiro canal é o perfil no Google: horário certo, fotos reais, avaliações respondidas e o WhatsApp à mão. Depois vêm o Instagram com a rotina da loja e o WhatsApp com a lista de clientes. Anúncio pago entra para o raio de entrega, não para a cidade inteira.",
      },
      {
        title: "Marketing para banho e tosa: agenda cheia e recorrência",
        text: "Banho e tosa é serviço de recorrência: o objetivo é o cliente voltar no intervalo certo, não só o primeiro agendamento. Lembrete pelo WhatsApp na data do próximo banho, pacote mensal e foto do pet depois do serviço fazem mais pela agenda do que promoção.",
      },
      {
        title: "E-commerce pet shop: quando vale ter loja online",
        text: "Loja online própria vale quando o pet shop tem entrega organizada, um mix que o cliente recompra e alguém para cuidar do catálogo. Antes disso, um catálogo no WhatsApp e a entrega no bairro atendem a maior parte da demanda sem o custo de uma plataforma.",
        link: { href: "/seo-para-ecommerce", label: "SEO para e-commerce" },
      },
      {
        title: "Ideias de marketing para pet shop que cabem no orçamento",
        text: "Aniversário do pet com um mimo na loja, lembrete de reposição da ração pela data da última compra, parceria com o veterinário do bairro, vitrine de lançamentos no balcão e no Instagram na mesma semana. Nenhuma exige verba grande; todas exigem constância.",
      },
      {
        title: "Estratégia de vendas para pet shop: recompra e ticket",
        text: "A ração traz o cliente; o acessório, o petisco e o serviço fazem o ticket. Saber quando cada cliente vai precisar de ração de novo e o que ele costuma levar junto é a base da estratégia de vendas — e cabe numa planilha antes de virar sistema.",
        link: { href: "/trafego-pago-para-ecommerce", label: "Tráfego pago para e-commerce" },
      },
    ],
    services: [
      { key: "trafego-pago", text: "Anúncio no raio de entrega e Google para quem procura pet shop perto." },
      { key: "email-marketing", text: "Lembrete de reposição e régua por WhatsApp e e-mail para o cliente voltar." },
      { key: "seo", text: "Perfil no Google e site encontrados por quem procura no bairro." },
    ],
    faq: [
      {
        q: "Pet shop de bairro precisa de loja virtual ou o WhatsApp resolve?",
        a: "Para a maioria, o WhatsApp com catálogo e entrega no bairro resolve, com custo muito menor. Loja virtual faz sentido quando o pet shop quer vender fora do raio de entrega ou já tem mais pedidos do que o WhatsApp comporta.",
      },
      {
        q: "Como competir com marketplace e grandes redes no preço da ração?",
        a: "No preço, raramente dá. O pet shop compete no que a grande rede não faz: entrega rápida no bairro, atendimento que lembra o nome do pet, ração reservada para o cliente fiel e o serviço junto. A ração pode até ter margem baixa, desde que traga o cliente para o resto. [PREENCHER: o que o Fabio vê nos pet shops que compram da distribuidora]",
      },
      {
        q: "Banho e tosa: como encher a agenda nos dias fracos?",
        a: "Com preço ou benefício só para os dias fracos, oferecido primeiro a quem já é cliente, pelo WhatsApp. O pacote mensal também ajuda, porque espalha os horários pelo mês em vez de concentrar tudo no fim de semana.",
      },
      {
        q: "Que produto puxa a recompra no pet shop?",
        a: "A ração, quase sempre, porque acaba numa data previsível; petisco e areia vêm em seguida. O pet shop que sabe quando a ração de cada cliente vai acabar consegue lembrar antes que ele compre em outro lugar. [PREENCHER: dado ou exemplo do Fabio sobre recompra no varejo pet]",
      },
    ],
    cta: {
      title: "Vamos conversar sobre o seu pet shop?",
      text: "Conte como a sua loja vende hoje e o nosso time responde em até 1 dia útil.",
    },
  },
};

export const SEGMENT_LIST: SegmentInfo[] = Object.values(SEGMENTS);
