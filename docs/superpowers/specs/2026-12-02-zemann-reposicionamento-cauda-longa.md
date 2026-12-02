# Zemann: reposicionamento e páginas de cauda longa (plano)

Data: 2026-12-02 · App: `apps/zemann` · Status: aguardando aprovação do Fábio

Título final no navegador = título + " | Zemann" (9 caracteres), exceto na home. Os números entre
parênteses são o total já com o sufixo. Guias têm limite de 55 caracteres no título (validação do
`lib/content.ts`) e o H1 do guia é o próprio título.

Marcadores: `[PREENCHER: ...]` (dado ou experiência do Fábio) e `[CONFERIR: ...]` (regra externa que
pode ter mudado) aparecem no texto da página, em destaque amarelo, para ninguém deixar passar.

---

## 0. Mudanças estruturais (código)

| Arquivo | Mudança |
|---|---|
| `lib/services.ts` | Campos novos: `h1` (separa H1 do title), `topics` (blocos H2 com as palavras secundárias). Reordena: SEO, Tráfego pago, CRO, E-mail, Assessoria, UX, Social media. Textos e FAQs da Parte 1. |
| `app/_components/service-page.tsx` | Renderiza `h1` e os blocos `topics` (entre "O que inclui" e "Como funciona"); links internos dentro dos textos. |
| `lib/segments.ts` + `app/_components/segment-page.tsx` (novos) | Catálogo e modelo das páginas de segmento (indústria e pet shop), com o mesmo visual das páginas de serviço. |
| `lib/pages.ts` | Home, guias e diagnóstico com novos title/meta; página nova `vendor`; menu: **Amazon** (Vendor Central, Para marcas, Para sellers, Diagnóstico) · **Serviços** (na ordem acima) · **Segmentos** (Indústria, Pet shop, E-commerce B2B) · **Recursos** (Guias, Cases, Perguntas frequentes, Sobre, Contato). Rodapé segue o menu. |
| `lib/content.ts` + `content-header.tsx` | CTA de guia aceita também `cro`, `email` e `contato`. |
| `app/_components/pending-mark.tsx` (novo) | Destaque visual de `[PREENCHER]`/`[CONFERIR]`, usável no MDX. |
| `app/page.tsx` | H1/hero novos, seções "Segmentos", "Guias" e FAQ da home (FAQPage). |
| `app/diagnostico-conta-amazon/page.tsx` | Seção "Conteúdos sobre Amazon" com links para todas as páginas Amazon. |
| `site.config.ts` | `tagline`: "Agência de e-commerce para marcas, indústrias e lojas virtuais". |
| `lib/site-index.ts`, `app/sitemap.ts`, `llms.txt` | Incluem página Vendor, segmentos e os guias novos. |
| Testes (`*.test.ts[x]`) | Ajustados para a nova ordem e para cobrir as URLs novas (sitemap, sem noindex, uma única H1). |

Nenhuma URL existente muda ou some. Os dois guias em rascunho (`vendor-ou-seller-na-amazon`,
`buy-box-na-amazon`) continuam rascunho: o primeiro concorreria com `/amazon-vendor-central`.

---

## PARTE 1 — Páginas existentes

### Home `/`
- **Title** (absoluto): Agência de e-commerce: Amazon, SEO e tráfego | Zemann (53)
- **Meta**: Agência de e-commerce com 17 anos de operação própria no mercado pet: Amazon Vendor e Seller, SEO, tráfego pago, CRO e e-mail para marcas e indústrias. (~150)
- **H1**: Agência de e-commerce para marcas, indústrias e lojas virtuais
- **H2**: Serviços · Consultoria de e-commerce de quem opera uma (fábrica, distribuidora, B2B, Amazon) · Amazon: o nosso carro-chefe (faixa atual) · Segmentos que conhecemos por dentro (pet, indústria, B2B) · Consultoria de marketing digital ou execução? (link assessoria) · Guias · Cases · Perguntas frequentes
- **FAQ**
  1. Faz sentido contratar uma agência de e-commerce ou montar time interno?
  2. Por qual canal começar: Amazon, loja própria ou marketplace?
  3. Vocês atendem quem não é do mercado pet?
  4. O que vocês não fazem? (desenvolvimento de loja, produção de foto/vídeo)
- **CTA**: Fale com um especialista / Agendar diagnóstico da conta Amazon

### `/seo-para-ecommerce`
- **Title**: SEO para e-commerce: consultoria e auditoria (53)
- **Meta**: SEO para e-commerce feito por quem opera loja: auditoria técnica, categorias, produtos e conteúdo para a sua loja virtual aparecer no Google e vender. (~150)
- **H1**: SEO para e-commerce: tráfego orgânico que vende
- **H2 novos**: Auditoria SEO: por onde começamos · SEO para loja virtual: categorias e produtos antes do blog · Consultoria SEO para e-commerce ou execução completa
- **FAQ**
  1. Vale investir em SEO se quase toda a venda vem de anúncio hoje?
  2. Texto de categoria ainda ajuda ou virou enfeite?
  3. Catálogo grande: indexar todas as páginas ou só parte?
  4. O que mais derruba o orgânico numa troca de plataforma?
  5. Em quanto tempo dá para saber se o SEO está funcionando?

### `/trafego-pago-para-ecommerce`
- **Title**: Tráfego pago para e-commerce: Google Shopping e Ads (60)
- **Meta**: Gestão de tráfego pago para e-commerce guiada por margem: Google Shopping, Google Ads e Amazon Ads, com feed organizado e mensuração conferida. (~145)
- **H1**: Tráfego pago para e-commerce, guiado por margem
- **H2 novos**: Google Ads para e-commerce: Shopping, Pesquisa e Performance Max · Tráfego pago para loja virtual e Amazon Ads no mesmo plano · Gestor de tráfego para e-commerce: o que olhamos que o painel não mostra
- **FAQ**
  1. Qual ROAS mínimo o meu produto precisa para não perder dinheiro? (conta de equilíbrio pela margem, sem números inventados)
  2. Shopping ou Performance Max: quando separar?
  3. Vale anunciar produto de ticket baixo?
  4. Quando o problema é a loja e não a campanha?
  5. As contas de anúncio ficam com quem?

### `/cro-otimizacao-de-conversao`
- **Title**: Otimização de conversão para e-commerce (CRO) (54)
- **Meta**: Otimização de conversão para e-commerce: descubra onde a loja perde venda (produto, frete, carrinho abandonado ou checkout) e teste o que corrigir. (~150)
- **H1**: Otimização de conversão para e-commerce
- **H2 novos**: Taxa de conversão do e-commerce: com o que comparar · Carrinho abandonado: mensagem, preço ou frete? (link guia) · UX do e-commerce no celular (link /ux-para-ecommerce)
- **FAQ**
  1. Minha taxa de conversão está baixa ou é normal para o meu nicho?
  2. Quando o carrinho abandonado é problema de preço ou frete, e não de mensagem?
  3. Vale fazer teste A/B com pouco tráfego?
  4. O que mexer primeiro: página de produto ou checkout?

### `/email-marketing-para-ecommerce`
- **Title**: E-mail marketing para e-commerce e CRM (47)
- **Meta**: E-mail marketing e CRM para e-commerce: automações de carrinho, boas-vindas e recompra e uma régua de relacionamento que chega à caixa de entrada. (~145)
- **H1**: E-mail marketing para e-commerce
- **H2 novos**: Automação de e-mail marketing: os fluxos que vêm primeiro · Régua de relacionamento por estágio do cliente · CRM para e-commerce: e-mail, WhatsApp e base de clientes (link guia carrinho)
- **FAQ**
  1. Por qual automação começar se a loja não tem nenhuma?
  2. O WhatsApp substitui o e-mail na régua?
  3. Com que frequência dá para mandar e-mail sem queimar a base?
  4. Como saber quanto da receita é mesmo do e-mail?
  5. No atacado (B2B) o e-mail funciona igual?

### `/assessoria-de-marketing-digital`
- **Title**: Assessoria de marketing digital para e-commerce (56)
- **Meta**: Assessoria e consultoria de marketing digital para e-commerce: plano de canais, prioridades e indicadores, com acompanhamento do seu time interno. (~146)
- **H1**: Assessoria de marketing digital para e-commerce
- **H2 novo**: Consultoria de marketing digital: o plano antes da execução
- **FAQ**
  1. Assessoria ou contratar um gestor interno?
  2. Com verba curta, qual canal priorizar?
  3. Quando a assessoria não é a melhor opção?
  4. Qual a diferença entre assessoria e gestão completa? (mantida)

### `/diagnostico-conta-amazon`
- **Title**: Diagnóstico de conta Amazon (Seller e Vendor) (54)
- **Meta**: Diagnóstico de conta Amazon para Seller e Vendor: anúncios, pendências, Buy Box, Amazon Ads e margem real por SKU, com plano de ação priorizado. (~145)
- **H1**: Diagnóstico de conta Amazon
- **H2 novo**: Conteúdos sobre Amazon (links: Vendor Central, Brand Registry, Margem real, CPF/CNPJ/MEI, Para marcas, Para sellers)
- **FAQ**: as 3 atuais + "O que o diagnóstico costuma achar que o painel da Amazon não mostra?" `[PREENCHER: exemplo real]`

Páginas que **não** estão na lista e ficam como estão (só mudam de lugar no menu): UX, Social media,
Para marcas, Para sellers, Sobre, Cases, Perguntas frequentes, Contato. Para marcas e Para sellers
ganham links para as páginas novas de Amazon.

---

## PARTE 2 — Páginas novas

### 1. `/amazon-vendor-central` (serviço)
- **Title**: Amazon Vendor Central no Brasil: como funciona (55)
- **Meta**: Amazon Vendor Central no Brasil na prática: o que muda entre Vendor (1P) e Seller (3P), quando cada um compensa e o que a operação de POs exige. (~145)
- **H1**: Amazon Vendor Central no Brasil: o que muda na prática
- **H2/H3**: Vendor Central ou Seller Central: a diferença que importa · Como ser fornecedor da Amazon (convite; 2 frases + link oficial) · O dia a dia de quem é Vendor: POs, preço, estoque e margem · Quando ser Vendor compensa (e quando não) · Como a Zemann ajuda fornecedores da Amazon
- **FAQ**
  1. Vale a pena sair do Seller e virar Vendor? Em que situação não vale?
  2. O que a Amazon não te conta sobre aceitar ou recusar pedidos (POs) como Vendor?
  3. Dá para ser Vendor e Seller ao mesmo tempo sem brigar consigo mesmo no preço?
  4. O que fazer quando a Amazon para de mandar pedido?
- **Links**: diagnóstico, Brand Registry, Margem real, CPF/CNPJ/MEI, Para marcas · **CTA**: Agendar diagnóstico

### 2. `/guias/mensagem-carrinho-abandonado`
- **Title/H1**: Mensagem de carrinho abandonado: modelos e sequência (52)
- **Meta**: Modelos de mensagem de carrinho abandonado por e-mail e WhatsApp (1h, 24h e 72h) e como saber quando o problema é preço, frete ou checkout. (~140)
- **H2**: A sequência 1h, 24h e 72h · Modelos de e-mail de carrinho abandonado · Mensagem de carrinho abandonado no WhatsApp (consentimento e LGPD) · Como recuperar carrinho abandonado quando a mensagem não resolve · Sinais de que o problema é preço, frete ou checkout
- **FAQ**
  1. Quando o carrinho abandonado é problema de preço ou frete, e não de mensagem?
  2. Dar cupom logo no primeiro lembrete acostuma o cliente a abandonar?
  3. WhatsApp ou e-mail: qual mandar primeiro?
  4. No atacado o carrinho abandonado funciona igual?
- **CTA**: CRO (links no corpo para CRO e e-mail marketing)

### 3. `/guias/brand-registry-amazon`
- **Title/H1**: Brand Registry na Amazon: o que muda para a marca (49)
- **Meta**: Brand Registry na Amazon para quem tem marca própria: por que registrar muda o jogo, erros que travam o processo e o que fazer depois. (~135)
- **H2**: O básico em duas frases (link oficial) · Por que o registro de marca na Amazon muda o jogo · Erros que travam o registro de marca na Amazon · Depois do registro: A+, proteção do anúncio e o que monitorar
- **FAQ**
  1. Quais erros mais comuns travam o Brand Registry e como evitar?
  2. Dá para registrar com o pedido no INPI ainda em andamento? `[CONFERIR: regra atual]`
  3. Registrei a marca. Por que ainda tem gente mexendo no meu anúncio?
  4. Quem é Vendor também precisa cuidar do Brand Registry?
- **CTA**: Consultoria Amazon para marcas

### 4. `/guias/margem-real-amazon`
- **Title/H1**: Taxas para vender na Amazon: quanto sobra de margem (51)
- **Meta**: Taxas para vender na Amazon não são o custo todo: a conta completa com comissão, frete ou FBA, Ads, devoluções e impostos, e quanto sobra de margem. (~150)
- **H2**: As taxas oficiais (link da tabela) e por que só elas enganam · A conta completa: preço − comissão − frete/FBA − Ads − devoluções − impostos · Exemplo passo a passo (tabela com `[PREENCHER: valores do exemplo]`) · Custos para vender na Amazon que ficam fora da planilha · Quanto custa anunciar na Amazon sem comer a margem (ACOS de equilíbrio, só fórmula)
- **FAQ**
  1. Qual margem mínima o produto precisa ter para aguentar taxas, Ads e frete?
  2. ACOS bom é o mesmo para todo produto?
  3. FBA ou envio próprio: qual pesa mais na margem?
  4. Como Vendor, essa conta muda?
- **CTA**: Agendar diagnóstico

### 5. `/guias/ecommerce-b2b`
- **Title/H1**: E-commerce B2B: como vender no atacado online (45)
- **Meta**: E-commerce B2B na prática: tabela de preço por volume, pedido mínimo, cadastro de CNPJ, pedido pelo WhatsApp e reativação de clientes de atacado. (~145)
- **H2**: O que muda do B2C para o B2B · Tabela de preço por volume e pedido mínimo · Cadastro de CNPJ: para quem mostrar preço · Pedido pelo WhatsApp: quando a loja virtual B2B não precisa de checkout · Reativação de clientes · Plataforma: loja própria ou VTEX B2B Suite (`[CONFERIR]`, sem detalhar recursos) · Case: `[PREENCHER: case My Pet Brasil]`
- **FAQ**
  1. Pedido mínimo por valor ou por quantidade?
  2. Mostrar preço para quem não tem cadastro?
  3. No atacado, vale checkout com pagamento online ou o WhatsApp basta?
  4. Como reativar cliente que parou de comprar sem queimar margem com desconto?
- **CTA**: Contato · **Links**: home, SEO para e-commerce

### 6. `/guias/vender-na-amazon-cpf-cnpj-mei`
- **Title/H1**: Vender na Amazon com CPF, CNPJ ou MEI: qual escolher (52)
- **Meta**: Dá para vender na Amazon com CPF? Veja qual formato (CPF, MEI ou empresa) faz sentido em cada estágio, pensando em nota fiscal, imposto e escala. (~148)
- **H2**: O que a Amazon pede hoje (`[CONFERIR: regra atual]` + link oficial) · Vender na Amazon com CPF: quando faz sentido · Como vender na Amazon sendo MEI: os limites aparecem rápido · Empresa já existente: o que muda · Vender na Amazon precisa de nota fiscal? (`[CONFERIR]`) · Quando trocar de formato
- **FAQ**
  1. Quando faz sentido CPF, MEI ou empresa já existente, pensando em imposto e escala?
  2. Começar no CPF ou MEI e migrar depois dá trabalho na conta? `[CONFERIR]`
  3. Que sinal mostra que está na hora de abrir empresa?
- Aviso no texto: questão tributária se fecha com o contador.
- **CTA**: Consultoria para sellers

### 7. `/marketing-para-industria` (segmento)
- **Title**: Marketing para indústria: SEO, B2B e Google Ads (55)
- **Meta**: Marketing digital para indústria feito por quem tem fábrica: SEO B2B, Google Ads, Amazon e e-commerce para o fabricante vender mais. (~135)
- **H1**: Marketing para indústria, de quem também tem fábrica
- **H2**: Marketing digital para indústria: o que muda do varejo · SEO para indústria e SEO B2B · Tráfego pago B2B e Google Ads para indústria · Do distribuidor ao canal direto: Amazon e e-commerce
- **FAQ**
  1. A indústria deve vender direto ao consumidor ou isso briga com o distribuidor?
  2. Google Ads funciona com ciclo de venda longo?
  3. SEO B2B vale a pena com poucas buscas por mês?
  4. Por onde começa uma indústria sem marketing estruturado?
- `[PREENCHER: detalhes da fábrica de acessórios pet]` · **Links**: SEO, Tráfego pago · **CTA**: contato

### 8. `/marketing-para-pet-shop` (segmento)
- **Title**: Marketing para pet shop e e-commerce pet (49)
- **Meta**: Marketing para pet shop de quem está há 17 anos no mercado pet: estratégia de vendas, banho e tosa, e-commerce pet e marketing digital que traz cliente. (~150)
- **H1**: Marketing para pet shop, de quem está no mercado pet há 17 anos
- **H2**: Marketing digital para pet shop: o que traz cliente · Marketing para banho e tosa · E-commerce pet shop: quando vale ter loja online · Ideias de marketing para pet shop que cabem no orçamento · Estratégia de vendas: recompra e ticket
- **FAQ**
  1. Pet shop de bairro precisa de loja virtual ou o WhatsApp resolve?
  2. Como competir com marketplace e grandes redes no preço da ração?
  3. Banho e tosa: como encher a agenda nos dias fracos?
  4. Que produto puxa a recompra no pet shop?
- **Links**: SEO, Tráfego pago · **CTA**: contato

### `/guias` (índice)
- **Title**: Guias de Amazon e e-commerce (37) · H1 igual · meta atualizada para cobrir Amazon, conversão e B2B.

---

## Ordem dos commits (branch `zemann-cauda-longa`)
1. Estrutura: campos `h1`/`topics`, segmentos, CTA de guia, marcador visual, menu/rodapé.
2. Parte 1: uma página por commit (home, SEO, tráfego, CRO, e-mail, assessoria, diagnóstico).
3. Parte 2: uma página por commit, de 1 a 8, mais o índice de guias.
4. Testes, build e conferência de todas as URLs antigas (sem 404).
