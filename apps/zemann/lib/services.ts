import type { FaqItem } from "./content";

export type ServiceKey =
  | "amazon"
  | "seo"
  | "trafego-pago"
  | "cro"
  | "email-marketing"
  | "ux"
  | "social-media"
  | "assessoria";

export type AgencyServiceKey = Exclude<ServiceKey, "amazon">;

export type ServiceCard = { title: string; text: string };

// Bloco de texto com H2 próprio: é onde entram as palavras-chave secundárias da página.
export type ServiceTopic = { title: string; text: string; link?: { href: string; label: string } };

export type ServiceInfo = {
  key: AgencyServiceKey;
  name: string;
  path: string;
  title: string;
  description: string;
  h1: string;
  nav: string;
  summary: string;
  intro: string;
  audiences: ServiceCard[];
  includes: ServiceCard[];
  steps: ServiceCard[];
  topics?: ServiceTopic[];
  connections: { key: ServiceKey; text: string }[];
  faq: FaqItem[];
};

export type ServiceSummary = { key: ServiceKey; name: string; path: string; summary: string };

// Catálogo dos serviços da agência (exceto Amazon, que tem páginas próprias).
// Regras de copy: sem números, clientes ou resultados inventados e sem selos
// que a Zemann não tem (ver spec 2026-10-25, seção 9).
export const SERVICES: Record<AgencyServiceKey, ServiceInfo> = {
  seo: {
    key: "seo",
    name: "SEO",
    path: "/seo-para-ecommerce",
    title: "SEO para e-commerce: consultoria e auditoria",
    description:
      "SEO para e-commerce feito por quem opera loja: auditoria técnica, categorias, produtos e conteúdo para a sua loja virtual aparecer no Google e vender.",
    h1: "SEO para e-commerce: tráfego orgânico que vende",
    nav: "SEO para e-commerce",
    summary: "Mais visitas orgânicas nas páginas que vendem",
    intro:
      "SEO para e-commerce é fazer as páginas que vendem — categoria e produto — aparecerem no Google para quem já está procurando o que você vende. Nosso time cuida da parte técnica da loja, das páginas de categoria e de produto e do conteúdo que responde às dúvidas de quem está perto de comprar, com o olhar de quem também opera loja própria.",
    audiences: [
      { title: "Lojas que dependem de mídia paga", text: "Quando quase toda venda vem de anúncio, cada pausa na verba derruba o faturamento. O orgânico reduz essa dependência." },
      { title: "Marcas com catálogo grande", text: "Milhares de páginas de produto e categoria pedem regras claras de título, descrição, filtros e indexação." },
      { title: "Lojas que vão migrar de plataforma", text: "Uma migração sem plano de redirecionamento perde posições que levaram anos para conquistar." },
    ],
    includes: [
      { title: "Auditoria técnica", text: "Rastreamento, indexação, velocidade, dados estruturados, páginas duplicadas e erros que impedem o Google de ler a loja." },
      { title: "Categorias e produtos", text: "Títulos, descrições e textos de categoria escritos para a busca real do cliente, sem repetir a ficha do fabricante." },
      { title: "Pesquisa de palavras-chave", text: "Mapa de termos por intenção de compra, ligado às páginas que devem ranquear para cada um." },
      { title: "Conteúdo que apoia a venda", text: "Guias e comparativos que respondem às dúvidas antes da compra e levam o leitor para o produto." },
      { title: "Links internos e arquitetura", text: "Menu, filtros e links entre páginas organizados para distribuir autoridade e facilitar a navegação." },
    ],
    steps: [
      { title: "Diagnóstico", text: "Levantamos a situação técnica, as páginas que já trazem visitas e as oportunidades de busca do seu nicho." },
      { title: "Plano priorizado", text: "Ordenamos as correções e os conteúdos por impacto esperado e esforço, para começar pelo que destrava mais." },
      { title: "Execução", text: "Nosso time implementa junto com quem cuida da loja, com cada alteração registrada." },
      { title: "Acompanhamento", text: "Relatórios de posições, cliques e receita orgânica, com ajustes no plano conforme os dados." },
    ],
    topics: [
      { title: "Auditoria SEO: por onde começamos", text: "Antes de escrever qualquer texto, conferimos se o Google consegue ler a loja: páginas indexadas que não deveriam estar, filtros que geram milhares de endereços repetidos, produtos fora de linha que viraram erro e redirecionamentos perdidos numa troca de plataforma. Em loja virtual, é aqui que o orgânico mais trava, e quase nada disso aparece no painel da plataforma." },
      { title: "SEO para loja virtual: categorias e produtos antes do blog", text: "Quem compra pesquisa o nome do produto ou da categoria, não um artigo. Por isso começamos pelas páginas que já têm intenção de compra: título, texto de categoria, ficha de produto e links entre elas. O conteúdo de blog entra depois, para responder às dúvidas que aparecem antes da compra e levar o leitor ao produto." },
      { title: "Consultoria SEO para e-commerce ou execução completa", text: "Se a sua loja já tem quem escreva e quem mexa na plataforma, a consultoria entrega o plano, revisa o que foi feito e acompanha os números. Se não tem, o nosso time executa. Nos dois formatos, cada mudança é pensada para a página vender, não só para subir de posição." },
    ],
    connections: [
      { key: "cro", text: "Visita orgânica só vira venda se a página converte. CRO e SEO trabalham nas mesmas páginas." },
      { key: "ux", text: "Arquitetura e navegação claras ajudam o Google e o cliente ao mesmo tempo." },
      { key: "amazon", text: "Na Amazon, título, atributos e conteúdo do anúncio também decidem quem aparece na busca." },
    ],
    faq: [
      { q: "Vale investir em SEO se quase toda a venda vem de anúncio hoje?", a: "Vale, justamente por isso. Quando a venda depende só de mídia, cada aumento no custo do clique vai direto para a margem, e o orgânico é o canal que continua trazendo visita quando a verba precisa cair. Não é para trocar a mídia de uma vez, e sim para reduzir a dependência dela. [PREENCHER: experiência do Fabio com orgânico x mídia na própria operação]" },
      { q: "Texto de categoria ainda ajuda ou virou enfeite?", a: "Ajuda quando responde o que o cliente precisa para escolher: a diferença entre os tipos de produto, para quem serve cada um, como acertar o tamanho. Texto genérico no rodapé repetindo a palavra-chave é o que virou enfeite. O critério que usamos: se o texto não ajudaria um vendedor a atender no balcão, ele não entra." },
      { q: "Catálogo grande: indexar todas as páginas ou só parte?", a: "Só o que alguém procura e a loja consegue entregar. Combinações de filtro, páginas de busca interna e produtos sem estoque há muito tempo diluem a força da loja. Decidimos por tipo de página — categoria, filtro, produto — o que merece estar no Google, em vez de deixar a plataforma decidir sozinha." },
      { q: "O que mais derruba o orgânico numa troca de plataforma?", a: "Endereços que mudam sem redirecionamento de um para um. A plataforma nova costuma gerar outro padrão de URL e, se ninguém mapear as páginas antigas que traziam visita, essas posições somem. Também é comum perder textos de categoria e ver os títulos voltarem ao padrão da plataforma. Fazemos o mapa de redirecionamento antes da virada, não depois." },
      { q: "Em quanto tempo dá para saber se o SEO está funcionando?", a: "Correções técnicas aparecem antes, nas páginas indexadas e nas impressões do Search Console. Posição e venda vêm depois, num prazo que depende da concorrência do nicho. Por isso acompanhamos esses sinais intermediários desde o começo, para não passar meses sem saber se o trabalho está andando." },
    ],
  },
  "trafego-pago": {
    key: "trafego-pago",
    name: "Tráfego pago",
    path: "/trafego-pago-para-ecommerce",
    title: "Tráfego pago para e-commerce: Google Shopping e Ads",
    description:
      "Gestão de tráfego pago para e-commerce guiada por margem: Google Shopping, Google Ads e Amazon Ads, com feed organizado e mensuração conferida.",
    h1: "Tráfego pago para e-commerce, guiado por margem",
    nav: "Tráfego pago",
    summary: "Google Ads e Meta Ads guiados por margem",
    intro:
      "Tráfego pago para e-commerce só funciona quando o anúncio vende com lucro, e não só com faturamento. Nosso foco é onde a intenção de compra é maior: Google Shopping, Google Ads e, para quem vende na Amazon, Amazon Ads. Montamos e operamos as campanhas olhando a margem de cada produto, com a mensuração conferida antes de qualquer decisão de verba.",
    audiences: [
      { title: "Lojas que já investem em mídia", text: "Quando o custo por venda sobe e ninguém sabe dizer por quê, a estrutura e a mensuração das campanhas são o primeiro lugar a olhar." },
      { title: "Marcas que vão começar a anunciar", text: "Começar com conversões medidas do jeito certo evita meses de otimização em cima de dados errados." },
      { title: "Operações com muitos produtos", text: "Catálogos grandes pedem campanhas de shopping e de catálogo bem segmentadas, e não um conjunto único para tudo." },
    ],
    includes: [
      { title: "Mensuração", text: "Conferência das conversões, da integração com a loja e da atribuição antes de mexer em campanhas." },
      { title: "Google Shopping e feed", text: "No Shopping, o feed é o anúncio: títulos, categorias, atributos e produtos fora de linha organizados antes de subir verba." },
      { title: "Google Ads", text: "Pesquisa e Performance Max com produtos separados por margem e termos negativos revisados." },
      { title: "Amazon Ads", text: "Campanhas de produto e de marca na Amazon dentro da mesma conta de margem da loja virtual." },
      { title: "Meta Ads", text: "Catálogo e remarketing no Facebook e no Instagram, quando o produto pede descoberta e não só busca." },
      { title: "Verba por margem", text: "Distribuição do investimento pelos produtos e campanhas que deixam lucro, não só faturamento." },
    ],
    steps: [
      { title: "Auditoria das contas", text: "Revisamos estrutura, mensuração, feed e histórico de resultados das contas atuais." },
      { title: "Plano de mídia", text: "Definimos objetivos, divisão de verba e prioridades de teste com o seu time." },
      { title: "Operação", text: "Ajustes contínuos de lances, públicos, termos e criativos." },
      { title: "Relatório", text: "Leitura de custo, receita e margem por campanha, com as próximas decisões propostas." },
    ],
    topics: [
      { title: "Google Ads para e-commerce: Shopping, Pesquisa e Performance Max", text: "No e-commerce, o Shopping costuma ser a campanha que mais vende, porque mostra produto, preço e loja antes do clique. A rede de Pesquisa entra para termos de marca e de alta intenção. Performance Max ajuda a escalar, mas mistura tudo num lugar só; por isso separamos antes os produtos que precisam de controle próprio." },
      { title: "Tráfego pago para loja virtual e Amazon Ads no mesmo plano", text: "Muita marca vende o mesmo produto na loja virtual e na Amazon, com campanhas cuidadas por pessoas diferentes que disputam o mesmo cliente. Olhamos os dois canais juntos: onde cada produto tem mais margem, qual canal recebe a verba de cada linha e como evitar pagar duas vezes pela mesma venda.", link: { href: "/diagnostico-conta-amazon", label: "Diagnóstico de conta Amazon" } },
      { title: "Gestor de tráfego para e-commerce: o que o painel não mostra", text: "O painel de anúncios mostra ROAS. Não mostra frete subsidiado, devolução, cupom nem o custo do produto. Um gestor de tráfego para e-commerce precisa trabalhar com a margem de contribuição de cada produto; senão a campanha parece ótima e a operação perde dinheiro." },
    ],
    connections: [
      { key: "cro", text: "Melhorar a conversão da loja baixa o custo de cada venda que vem do anúncio." },
      { key: "email-marketing", text: "Quem chegou pelo anúncio e não comprou pode voltar por e-mail, sem pagar de novo pelo clique." },
      { key: "amazon", text: "Para quem vende na Amazon, o Amazon Ads entra no mesmo plano de verba e margem." },
    ],
    faq: [
      { q: "Qual ROAS mínimo o meu produto precisa para não perder dinheiro?", a: "É uma conta, não um número de mercado. Calcule a margem de contribuição do produto — preço menos custo, imposto, frete, taxa de pagamento e comissões — em porcentagem do preço. O ROAS de equilíbrio é um dividido por essa margem; abaixo dele, cada venda que vem do anúncio dá prejuízo. Fazemos essa conta por produto antes de definir meta de campanha." },
      { q: "Shopping ou Performance Max: quando separar?", a: "Quando um grupo de produtos tem margem, preço ou objetivo muito diferente do resto. Numa campanha única, o algoritmo coloca a verba onde é mais fácil vender, que nem sempre é onde sobra mais dinheiro. Produtos campeões, lançamentos e itens de margem baixa costumam ganhar campanha própria." },
      { q: "Vale anunciar produto de ticket baixo?", a: "Sozinho, raramente: o clique custa parecido para um produto barato e para um caro. Funciona quando o produto puxa um carrinho maior, tem recompra ou entra num kit. Antes de cortar, olhamos o pedido inteiro que ele gera, e não só a venda daquele item." },
      { q: "Quando o problema é a loja e não a campanha?", a: "Quando o anúncio traz clique a um custo razoável e a página não converte: frete caro que só aparece no checkout, produto sem estoque, página lenta no celular. Nesses casos, mexer em lance não resolve, e a conversa vai para otimização de conversão." },
      { q: "As contas de anúncio ficam com quem?", a: "Com a sua empresa. Trabalhamos com acesso concedido por você, que pode ser revogado a qualquer momento." },
    ],
  },
  cro: {
    key: "cro",
    name: "CRO",
    path: "/cro-otimizacao-de-conversao",
    title: "Otimização de conversão para e-commerce (CRO)",
    description:
      "Otimização de conversão para e-commerce: descubra onde a loja perde venda — produto, frete, carrinho abandonado ou checkout — e teste o que corrigir.",
    h1: "Otimização de conversão para e-commerce",
    nav: "CRO",
    summary: "Mais vendas com o tráfego que você já tem",
    intro:
      "Otimização de conversão para e-commerce é descobrir por que as visitas que a loja já tem não compram, antes de pagar por mais visitas. Nosso time analisa o funil, cruza os dados com o que os clientes dizem e testa mudanças onde a perda é maior: página de produto, frete, carrinho ou checkout.",
    audiences: [
      { title: "Lojas com tráfego e poucas vendas", text: "Muita gente entra, pouca gente compra. O problema costuma estar em pontos específicos do funil." },
      { title: "Operações com mídia cara", text: "Cada ganho de conversão reduz o custo de todas as campanhas ao mesmo tempo." },
      { title: "Marcas que lançaram loja nova", text: "Uma loja recém-lançada ainda não foi validada com comprador de verdade." },
    ],
    includes: [
      { title: "Análise de funil", text: "Onde os visitantes abandonam: listagem, produto, carrinho, frete ou pagamento." },
      { title: "Pesquisa com clientes", text: "Gravações de sessão, mapas de calor e perguntas curtas para entender o que trava a compra." },
      { title: "Hipóteses priorizadas", text: "Lista de mudanças ordenada por impacto esperado, confiança e esforço." },
      { title: "Testes", text: "Testes A/B quando o volume permite; quando não permite, mudanças acompanhadas com antes e depois." },
      { title: "Página de produto e checkout", text: "Informação de frete, prazo, troca e pagamento no lugar certo, sem distração no caminho da compra." },
    ],
    steps: [
      { title: "Medição", text: "Conferimos se os eventos do funil estão medidos corretamente." },
      { title: "Diagnóstico", text: "Cruzamos dados quantitativos e pesquisa para achar onde a loja perde mais vendas." },
      { title: "Testes", text: "Implementamos e acompanhamos as mudanças em ciclos." },
      { title: "Aprendizado", text: "Cada resultado vira regra para as próximas páginas e campanhas." },
    ],
    topics: [
      { title: "Taxa de conversão do e-commerce: com o que comparar", text: "Média de mercado ajuda pouco: a taxa muda com ticket, nicho, origem do tráfego e aparelho. A comparação útil é a da loja com ela mesma, separada por canal e por celular e computador. Taxa baixa só no tráfego de anúncio aponta para a campanha; baixa em todos os canais aponta para a loja." },
      { title: "Carrinho abandonado: mensagem, preço ou frete?", text: "Recuperar carrinho por e-mail e WhatsApp traz venda de volta, mas não corrige a causa. Se o abandono acontece logo depois do cálculo do frete, o problema é frete; se acontece na escolha do pagamento, é checkout. Primeiro achamos onde a pessoa desiste, depois decidimos o que mudar.", link: { href: "/guias/mensagem-carrinho-abandonado", label: "Modelos de mensagem de carrinho abandonado" } },
      { title: "UX do e-commerce no celular", text: "Quando a maior parte das visitas vem do celular e a maior parte das vendas vem do computador, a experiência móvel é o gargalo: botão de compra escondido, filtro difícil, formulário longo. Esse trabalho anda junto com UX para e-commerce.", link: { href: "/ux-para-ecommerce", label: "UX para e-commerce" } },
    ],
    connections: [
      { key: "ux", text: "UX resolve problemas estruturais de navegação; CRO mede e testa o efeito nas vendas." },
      { key: "trafego-pago", text: "Com a loja convertendo melhor, cada real investido em anúncio rende mais." },
      { key: "seo", text: "As páginas que recebem visitas orgânicas são as primeiras candidatas a teste." },
    ],
    faq: [
      { q: "Minha taxa de conversão está baixa ou é normal para o meu nicho?", a: "Antes de comparar com número de mercado, compare a loja com ela mesma: por canal, por aparelho e por categoria. É comum a média geral esconder uma categoria ou um canal muito abaixo do resto, e é ali que está o ganho. [PREENCHER: exemplo do Fabio de uma diferença assim na própria operação]" },
      { q: "Quando o carrinho abandonado é problema de preço ou frete, e não de mensagem?", a: "Quando o abandono se concentra num ponto do checkout: logo depois do cálculo do frete ou na tela de pagamento. Outro sinal: a mensagem de recuperação é aberta e clicada, o cliente volta ao carrinho e desiste de novo no mesmo lugar. Aí não adianta reescrever o e-mail; o problema é frete, prazo, preço final ou forma de pagamento." },
      { q: "Vale fazer teste A/B com pouco tráfego?", a: "Com pouco tráfego, o teste demora demais para dar uma resposta confiável. Nesses casos corrigimos o que é atrito claro — frete escondido, formulário longo — e acompanhamos o antes e depois, deixando o teste A/B para dúvidas de verdade em páginas com volume." },
      { q: "O que mexer primeiro: página de produto ou checkout?", a: "Onde a perda é maior em número de pessoas. Se muita gente vê o produto e pouca coloca no carrinho, começa pela página de produto. Se muita gente coloca no carrinho e pouca paga, começa pelo checkout. Quem decide é o funil medido, não a opinião de quem desenhou a loja." },
    ],
  },
  "email-marketing": {
    key: "email-marketing",
    name: "E-mail marketing",
    path: "/email-marketing-para-ecommerce",
    title: "E-mail marketing para e-commerce e CRM",
    description:
      "E-mail marketing e CRM para e-commerce: automações de carrinho, boas-vindas e recompra e uma régua de relacionamento que chega à caixa de entrada.",
    h1: "E-mail marketing para e-commerce",
    nav: "E-mail marketing",
    summary: "Fluxos automáticos e campanhas que trazem o cliente de volta",
    intro:
      "E-mail marketing para e-commerce é o canal que fala com quem a loja já conquistou, sem pagar de novo pelo clique. É um serviço que complementa os outros canais: montamos as automações, a régua de relacionamento e as campanhas, e cuidamos da reputação de envio para que os e-mails cheguem e sejam abertos.",
    audiences: [
      { title: "Lojas que só mandam promoção", text: "Disparo igual para todo mundo cansa a base e piora a entrega. Segmentação e fluxos mudam isso." },
      { title: "Marcas com recompra natural", text: "Produtos de consumo recorrente pedem lembretes no momento certo." },
      { title: "Operações sem automação", text: "Carrinho abandonado e boas-vindas são fluxos básicos que muitas lojas ainda não têm." },
    ],
    includes: [
      { title: "Fluxos automáticos", text: "Boas-vindas, carrinho e navegação abandonados, pós-compra, recompra e reativação." },
      { title: "Campanhas", text: "Calendário de envios com segmentos por comportamento de compra." },
      { title: "Entregabilidade", text: "Configuração de domínio, limpeza de base e acompanhamento de reputação." },
      { title: "Textos e layout", text: "E-mails escritos para a sua marca, legíveis no celular." },
      { title: "Captação", text: "Formulários e ofertas de cadastro que aumentam a base sem atrair só caçador de cupom." },
    ],
    steps: [
      { title: "Diagnóstico da base", text: "Olhamos a ferramenta, os fluxos existentes, a reputação de envio e a segmentação." },
      { title: "Fluxos essenciais", text: "Colocamos no ar primeiro os fluxos que recuperam venda perdida." },
      { title: "Calendário", text: "Planejamos as campanhas do mês com o seu time." },
      { title: "Otimização", text: "Testes de assunto, conteúdo e horário, com leitura da receita por e-mail." },
    ],
    topics: [
      { title: "Automação de e-mail marketing: os fluxos que vêm primeiro", text: "A ordem que seguimos: carrinho abandonado, boas-vindas, pós-compra e recompra, e só depois reativação. Os primeiros recuperam venda que já estava quase feita; campanhas para a base inteira vêm depois que essas automações estão no ar.", link: { href: "/guias/mensagem-carrinho-abandonado", label: "Modelos de mensagem de carrinho abandonado" } },
      { title: "Régua de relacionamento por estágio do cliente", text: "Quem acabou de se cadastrar, quem comprou uma vez, quem compra sempre e quem parou de comprar precisam de mensagens diferentes. A régua define o que cada grupo recebe e quando, para o cliente não receber a mesma promoção em todo estágio." },
      { title: "CRM para e-commerce: e-mail, WhatsApp e base de clientes", text: "A base de clientes é o ativo; e-mail e WhatsApp são canais para falar com ela. Organizamos os dados de compra para que cada mensagem saia a partir do que o cliente comprou e de quando comprou, respeitando o consentimento de cada canal." },
    ],
    connections: [
      { key: "trafego-pago", text: "E-mail traz de volta o visitante que veio do anúncio sem pagar outro clique." },
      { key: "cro", text: "A página de destino do e-mail também precisa converter." },
    ],
    faq: [
      { q: "Por qual automação começar se a loja não tem nenhuma?", a: "Carrinho abandonado. É a que fala com quem estava a um passo de comprar e costuma ser a mais simples de colocar no ar na maioria das plataformas. Depois vêm boas-vindas e pós-compra." },
      { q: "O WhatsApp substitui o e-mail na régua?", a: "Não substitui, divide o trabalho. WhatsApp é bom para o lembrete curto e para o cliente que já conversa com a loja; usado para tudo, vira incômodo e a loja é bloqueada. E-mail carrega melhor conteúdo, vitrine de produtos e uma frequência maior. [PREENCHER: como o Fabio divide WhatsApp e e-mail na própria operação]" },
      { q: "Com que frequência dá para mandar e-mail sem queimar a base?", a: "Depende menos da frequência e mais de para quem vai. Quem abre e clica aguenta mais envios; quem não abre há meses deve receber menos ou sair da lista. Mandar tudo para todos é o que derruba a entrega para a base inteira." },
      { q: "Como saber quanto da receita é mesmo do e-mail?", a: "Desconfie do número da ferramenta de e-mail: ela costuma atribuir a si qualquer compra feita dias depois de uma abertura. Para medir de verdade, comparamos um grupo que recebe a mensagem com um grupo que não recebe e olhamos a diferença de compra entre os dois." },
      { q: "No atacado, o e-mail funciona igual?", a: "A lógica é a mesma; o conteúdo muda. Cliente de atacado quer saber de reposição, tabela de preço, lançamentos e condições, e muitas vezes prefere receber pelo WhatsApp do vendedor. [PREENCHER: experiência do Fabio com comunicação no atacado pet]" },
    ],
  },
  assessoria: {
    key: "assessoria",
    name: "Assessoria",
    path: "/assessoria-de-marketing-digital",
    title: "Assessoria de marketing digital para e-commerce",
    description:
      "Assessoria e consultoria de marketing digital para e-commerce: plano de canais, prioridades e indicadores, com acompanhamento do seu time interno.",
    h1: "Assessoria de marketing digital para e-commerce",
    nav: "Assessoria de marketing",
    summary: "Plano, prioridades e acompanhamento do seu time",
    intro:
      "Na assessoria de marketing digital, o seu time executa e o nosso orienta: ajudamos a decidir em que canais investir, montamos o plano e acompanhamos o time interno até os resultados aparecerem. Serve para empresas que já têm gente executando e precisam de direção, prioridade e cobrança de indicadores.",
    audiences: [
      { title: "Empresas com time interno", text: "Quem já tem pessoas executando e precisa de direção, prioridade e cobrança de indicadores." },
      { title: "Marcas que vão estruturar o digital", text: "Antes de contratar ferramentas e fornecedores, vale ter um plano." },
      { title: "Gestores que querem um olhar externo", text: "Uma segunda opinião sobre canais, verbas e fornecedores atuais." },
    ],
    includes: [
      { title: "Diagnóstico de canais", text: "Situação de loja, mídia, SEO, e-mail, redes e marketplaces." },
      { title: "Plano de marketing", text: "Objetivos, canais, verba e cronograma priorizados por impacto." },
      { title: "Indicadores", text: "Painel com os números que importam para a diretoria e para o time." },
      { title: "Reuniões de acompanhamento", text: "Encontros periódicos para revisar resultados e decidir os próximos passos." },
      { title: "Apoio na contratação", text: "Ajuda para escolher ferramentas, fornecedores e perfis para o time." },
    ],
    steps: [
      { title: "Diagnóstico", text: "Entendemos o negócio, os números e os canais atuais." },
      { title: "Plano", text: "Apresentamos o plano priorizado e combinamos responsáveis." },
      { title: "Acompanhamento", text: "Reuniões periódicas, revisão de indicadores e correção de rota." },
    ],
    topics: [
      { title: "Consultoria de marketing digital: o plano antes da execução", text: "Muita empresa contrata ferramenta, agência e freelancer antes de decidir do que precisa. A consultoria de marketing digital começa pelo contrário: números do negócio, canais atuais, margem por canal e o que o time consegue tocar. O plano sai daí, com responsável e prazo para cada frente." },
    ],
    connections: [
      { key: "amazon", text: "Quando a Amazon entra no plano, o módulo Amazon executa a operação." },
      { key: "trafego-pago", text: "Se o time interno não der conta da mídia, a operação pode passar para o nosso time." },
      { key: "seo", text: "O plano define se o orgânico é prioridade e em que páginas começar." },
    ],
    faq: [
      { q: "Assessoria ou contratar um gestor interno?", a: "Os dois resolvem problemas diferentes. O gestor interno executa e conhece o dia a dia; a assessoria traz critério de decisão e comparação com outras operações. Para quem ainda não sabe que perfil contratar, a assessoria costuma vir antes e ajudar a definir a vaga." },
      { q: "Com verba curta, qual canal priorizar?", a: "O que está mais perto da venda. Em e-commerce, isso costuma ser corrigir a conversão da loja, ligar as automações básicas de e-mail e anunciar os produtos com mais margem, antes de investir em canais de descoberta. O plano mostra a ordem para o seu caso." },
      { q: "Quando a assessoria não é a melhor opção?", a: "Quando não existe ninguém para executar. Plano sem execução vira documento na gaveta. Nesses casos, recomendamos começar com a gestão de um canal pelo nosso time e montar a equipe aos poucos." },
      { q: "Qual a diferença entre assessoria e gestão completa?", a: "Na assessoria, o seu time executa e nós orientamos e acompanhamos. Na gestão, o nosso time executa os canais contratados." },
    ],
  },
  ux: {
    key: "ux",
    name: "UX",
    path: "/ux-para-ecommerce",
    title: "UX para e-commerce: loja fácil de comprar",
    description:
      "UX para lojas virtuais: navegação, busca, filtros, página de produto e checkout pensados para quem compra pelo celular, com pesquisa e protótipos.",
    h1: "UX para e-commerce: loja fácil de comprar",
    nav: "UX para e-commerce",
    summary: "Navegação, busca e checkout sem atrito",
    intro:
      "Quem não encontra o produto não compra. Nosso time redesenha a navegação, a busca e o caminho até o pagamento a partir de pesquisa com clientes, com prioridade para o celular.",
    audiences: [
      { title: "Lojas com catálogo difícil de navegar", text: "Menus longos, filtros confusos e busca que não acha nada afastam o cliente." },
      { title: "Marcas que vão redesenhar a loja", text: "Um redesenho guiado por pesquisa evita trocar um problema por outro." },
      { title: "Lojas com venda fraca no celular", text: "Quando o celular traz a maior parte das visitas e a menor parte das vendas, a experiência móvel é o gargalo." },
    ],
    includes: [
      { title: "Pesquisa com usuários", text: "Testes de usabilidade e entrevistas curtas com clientes reais." },
      { title: "Arquitetura de informação", text: "Organização de categorias, menu e filtros a partir de como o cliente procura." },
      { title: "Busca interna", text: "Sinônimos, correção de termos e resultados relevantes." },
      { title: "Protótipos", text: "Telas de produto, carrinho e checkout prototipadas e validadas antes de desenvolver." },
      { title: "Acessibilidade", text: "Contraste, tamanho de toque e navegação por teclado para atender todos os clientes." },
    ],
    steps: [
      { title: "Pesquisa", text: "Entendemos como o seu cliente procura e decide." },
      { title: "Mapa de problemas", text: "Listamos os atritos encontrados, do mais grave ao mais leve." },
      { title: "Protótipos", text: "Desenhamos e testamos as soluções com usuários." },
      { title: "Entrega para o desenvolvimento", text: "Especificamos as telas e acompanhamos a implementação." },
    ],
    connections: [
      { key: "cro", text: "Depois do redesenho, o CRO mede e ajusta o efeito em vendas." },
      { key: "seo", text: "Categorias bem organizadas também ajudam a loja a ser encontrada na busca." },
    ],
    faq: [
      { q: "Vocês desenvolvem a loja?", a: "Não. Entregamos pesquisa, protótipos e especificação para o seu time ou a sua agência de desenvolvimento, e acompanhamos a implementação." },
      { q: "Preciso trocar de plataforma?", a: "Raramente. A maioria dos problemas de experiência se resolve dentro da plataforma atual." },
      { q: "Quanto tempo leva um projeto de UX?", a: "Depende do escopo. Uma frente específica, como checkout, é bem mais curta que um redesenho da loja inteira. Definimos o prazo no diagnóstico." },
    ],
  },
  "social-media": {
    key: "social-media",
    name: "Social media",
    path: "/social-media-para-marcas",
    title: "Social media para marcas que vendem online",
    description:
      "Social media para marcas e e-commerces: estratégia, calendário, conteúdo e atendimento no Instagram e em outras redes, ligados ao que a loja precisa vender.",
    h1: "Social media para marcas que vendem online",
    nav: "Social media",
    summary: "Conteúdo e calendário ligados às vendas",
    intro:
      "Rede social de marca que vende online precisa conversar com o catálogo, os lançamentos e as campanhas. Nosso time planeja e produz o conteúdo junto com o calendário comercial da loja.",
    audiences: [
      { title: "Marcas que postam sem plano", text: "Post solto não constrói marca nem ajuda a vender. Um calendário ligado às campanhas resolve." },
      { title: "Lojas que lançam produto com frequência", text: "Cada lançamento precisa de conteúdo antes, durante e depois." },
      { title: "Marcas que querem conteúdo para anúncios", text: "Conteúdo orgânico bem feito vira matéria-prima para os criativos de mídia paga." },
    ],
    includes: [
      { title: "Estratégia e linha editorial", text: "Temas, formatos e tom de voz definidos a partir da marca e do público." },
      { title: "Calendário", text: "Planejamento mensal alinhado a lançamentos, datas comerciais e campanhas." },
      { title: "Produção de conteúdo", text: "Textos, roteiros de vídeo curto e direção das peças." },
      { title: "Comunidade", text: "Respostas a comentários e mensagens dentro de um fluxo combinado com o seu atendimento." },
      { title: "Relatório", text: "Alcance, engajamento e cliques para a loja, com os ajustes do mês seguinte." },
    ],
    steps: [
      { title: "Imersão", text: "Conhecemos a marca, o público, os produtos e o histórico das redes." },
      { title: "Linha editorial", text: "Definimos o que publicar, com que frequência e em que tom." },
      { title: "Produção mensal", text: "Calendário aprovado com você antes de cada mês começar." },
      { title: "Análise", text: "Leitura dos resultados e ajuste do plano." },
    ],
    connections: [
      { key: "trafego-pago", text: "Os conteúdos que vão bem no orgânico ganham verba e viram anúncio." },
      { key: "email-marketing", text: "Lançamentos e campanhas saem coordenados nas redes e no e-mail." },
    ],
    faq: [
      { q: "Vocês fazem fotos e vídeos?", a: "Fazemos roteiro e direção. A produção de imagem pode ser feita pelo seu time ou por fornecedores de produção indicados no plano." },
      { q: "Quais redes vocês atendem?", a: "Instagram, Facebook, TikTok, LinkedIn e Pinterest, escolhidas conforme o público da marca." },
      { q: "Social media vende?", a: "Ajuda a vender quando está ligada ao catálogo, às campanhas e à mídia paga. Sozinha, constrói marca e relacionamento." },
    ],
  },
};

export const AMAZON_SERVICE: ServiceSummary = {
  key: "amazon",
  name: "Amazon",
  path: "/consultoria-amazon-para-marcas",
  summary: "Catálogo, anúncios, Ads e margem por SKU na Amazon",
};

// Os 8 serviços na ordem de exibição (grade da home, formulário, JSON-LD).
export const SERVICE_LIST: ServiceSummary[] = [
  AMAZON_SERVICE,
  ...Object.values(SERVICES).map(({ key, name, path, summary }) => ({ key, name, path, summary })),
];

export function isServiceKey(value: string): value is ServiceKey {
  return SERVICE_LIST.some((service) => service.key === value);
}

// ?servico=<chave> na URL do contato; qualquer outra coisa é ignorada.
export function parseServiceParam(value: string | string[] | undefined): ServiceKey | undefined {
  return typeof value === "string" && isServiceKey(value) ? value : undefined;
}

export function serviceSummary(key: ServiceKey): ServiceSummary {
  return SERVICE_LIST.find((service) => service.key === key)!;
}

export function contactHref(key: ServiceKey): string {
  return `/contato?servico=${key}`;
}
