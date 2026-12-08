# Distribuidora Pet Shop — loja própria (saída da MKX)

**Data:** 2026-12-08
**Status:** Design aprovado; aguardando revisão da spec para o plano de implementação

## Contexto

A loja www.distribuidorapetshop.com.br roda hoje na plataforma terceirizada MKX
(DPZ Commerce Ltda, CNPJ 67.145.989/0001-00): 877 produtos ativos, cartão em até 3x,
Pix com 5% de desconto, frete por CEP, login e programa de pontos. O objetivo é trocar a
MKX por uma loja própria no monorepo, com a **identidade visual atual da Distribuidora**
e o **layout inspirado na Pague Menos** (www.paguemenos.com.br): estrutura da home,
menus, banners, cards de produto, página de categoria e de produto.

Copiamos a estrutura e o layout. Logos, fotos, banners e textos da Pague Menos não
entram; usamos os da Distribuidora.

### Estado verificado (2026-12-07)

- Canal `distribuidora` no hub_catalogo: **215 produtos com `sale_price`**. A MKX tem 877
  ativos. Decisão: a loja nova usa **só o que está no hub** (sem importação da MKX).
- `product_channel_prices` já tem `promo_price` (resolve o de/por).
- O checkout online completo existe no `apps/azpetshop` (Asaas hospedado, Melhor Envio,
  webhook que marca pago, baixa estoque e manda e-mail), ainda em `checkout: "whatsapp"`
  esperando credenciais de produção. AZ Pet Shop e Distribuidora são o **mesmo CNPJ**
  (DPZ Commerce): a conta Asaas e o token Melhor Envio podem ser os mesmos.
- Tabela `banners` e admin de banners existem, com os tipos `principal`, `mini` e `categoria`.
- `apps/distribuidora` (marca My Pet, canal `mypetbrasil`) e `apps/distribuidora-instagram`
  (hotsite de ofertas, canal `ffa_fabrica`) **não são alterados**.
- A página de categoria e de produto da Pague Menos são renderizadas por JavaScript e
  não foram capturadas; para elas seguimos boas práticas de UI e SEO de e-commerce com a
  pele (cores, tipografia, cards) da Pague Menos.

## Decisões

| Tema | Decisão |
|---|---|
| Escopo da troca | Vitrine + carrinho + checkout online + cadastro no checkout. Pontos e área do cliente ficam para depois |
| Catálogo | Só os 215 produtos do canal `distribuidora` do hub; novos produtos entram pelo admin |
| App | Novo: `apps/distribuidorapetshop` (abordagem A) |
| Preço | Aberto para todos; cadastro (CPF ou CNPJ) só ao fechar a compra (checkout de convidado) |
| Promoção | De/por via `promo_price` + selo automático. Sem "Leve X pague Y" |
| Pix | Sem desconto: mesmo preço no Pix e no cartão |
| Parcelamento | Até 3x sem juros, parcela mínima R$ 40 (`RetailConfig.installments = { max: 3, minInstallment: 40 }`) |
| CEP no header | Não na v1; frete só no produto e na cesta |
| Prateleiras da home | Arquivo de config do app, sem tela no admin |

**Fora da v1:** programa de pontos, área do cliente/login, Leve X pague Y, desconto no Pix,
QR do app, importação da MKX.

## Arquitetura (abordagem A)

`apps/distribuidorapetshop` tem os **componentes visuais próprios** (layout Pague Menos).
Do `packages/core` vêm só as partes sem visual:

- Catálogo: `queryCatalogByChannelCategory`, `getChannelCategories`,
  `getCategoriesWithProducts`, `getProductById`, `getProductIdBySlug`, `getSitemapProducts`.
- Preço: `sale_price` / `promo_price` do canal `distribuidora`; estoque por `stock_qty`
  (`inStockFromQty`); parcela por `installmentPlan` / `installmentLabel`.
- Carrinho: `cart.ts` / `cart-provider`.
- Checkout: `retail-checkout-server`, `asaas`, `melhor-envio`, `retail-webhook-server`,
  `retail-orders-server`, `guest-orders-server`.
- Banners: `getBanners`, com um **tipo novo `duplo`** (enum/check no banco, `BannerType` no
  core e opção no admin de banners).
- SEO: `productJsonLd`, `breadcrumbJsonLd`, `faqPageJsonLd`, `organizationJsonLd`,
  `metaDescription`, `canonicalUrl`.

Se um dia outro app quiser o mesmo visual, os componentes sobem para o core nesse momento.

`client.config.ts`: nome "Distribuidora Pet Shop", domínio `www.distribuidorapetshop.com.br`,
`catalogChannel: "distribuidora"`, paleta da identidade atual (azul ~`#0060A0` e
vermelho-rosado ~`#CC2B4E`, valores exatos tirados do CSS da loja MKX), `retail` com a regra
de 3x. Novo `SITES.distribuidoraPetshop` em `packages/core/src/features.ts` com
`commerce: "cart"`, `checkout: "whatsapp"` até as credenciais, depois `"ambos"`,
`productUrl: "slug"`. `lib/empresa.ts` com os dados da DPZ Commerce e nome fantasia
"Distribuidora Pet Shop".

## Rotas

| Rota | Página |
|---|---|
| `/` | Home |
| `/[...path]` | Resolver: último trecho `p` → produto (`/{slug}/p`); senão → categoria (`/{departamento}/{sub}/...`) |
| `/busca?q=` | Resultado de busca (layout da categoria) |
| `/carrinho` | Cesta |
| `/checkout` | Dados, endereço, frete → Asaas |
| `/pedido/[id]` | Situação do pedido |
| `/politicas/*` | Privacidade, trocas, entrega, pagamento |
| `/api/webhooks/asaas` | Webhook do Asaas |
| `/api/revalidate-catalog` | Revalidação do cache do catálogo |
| `sitemap.ts`, `robots.ts` | SEO técnico |

Rotas fixas têm precedência sobre a coringa. Slug que não resolve para produto nem
categoria → `notFound()` (ou 301 do mapa da MKX, ver Troca).

## Páginas

### Header e menu (todas as páginas)

1. Faixa de promoção no topo (texto e link configuráveis no config do app).
2. Barra de utilidades: WhatsApp, Central de ajuda.
3. Linha principal: logo, busca com sugestões ao digitar, "Acompanhar pedido", cesta com
   contador e subtotal.
4. Barra de departamentos: categorias de nível 1 com produto no canal. No hover abre um
   painel (mega menu) com níveis 2 e 3 e "Ver todos". No mobile: menu hambúrguer em gaveta
   com acordeão.

### Home (ordem da Pague Menos)

1. Fileira de 5 banners de vitrine (`mini`).
2. Faixa de benefícios: frete para todo o Brasil, 3x sem juros, atendimento profissional,
   loja 100% segura.
3. Carrossel principal (`principal`) com setas e bolinhas.
4. "Navegue por departamentos": carrossel de cards (imagem + nome da categoria).
5. Prateleiras de produtos (carrossel de cards) com sobretítulo e título, ex.:
   "Aproveite as / Melhores ofertas" (produtos com `promo_price`) e prateleiras por categoria.
6. Banner duplo (`duplo`) em carrossel.
7. "Conheça / Nossas marcas": cards de marca que levam à busca por marca.
8. Rodapé: card "Está com problemas?" → central de ajuda; cards WhatsApp e atendimento;
   colunas de links (institucional, políticas, ajuda, formas de pagamento); dados da
   empresa (razão social, CNPJ); horário de atendimento.

Prateleiras definidas em `config/home.ts`: `{ sobretitulo, titulo, filtro: { categoria } | { emOferta: true }, limite }`.
Prateleira sem produto não aparece.

### Card de produto

Selo no topo ("Oferta" ou "-X%" quando há `promo_price`), imagem quadrada, nome em até 2
linhas, marca, botão redondo de cesta (adiciona 1 e vira seletor de quantidade), preço "de"
riscado com o %, preço "por" em destaque, "ou 3x de R$ X sem juros" (respeitando a parcela
mínima). Sem estoque ou sem preço: "Indisponível", botão desativado e link "Consultar no
WhatsApp".

### Categoria

- Breadcrumb, H1, uma linha de introdução e o banner da categoria (`categoria`), se houver.
- Desktop: filtros na coluna esquerda com contagem (subcategorias, marca, faixa de preço,
  "Em oferta", "Em estoque"); grid de 4 por linha.
- Mobile: botões "Filtrar" e "Ordenar" fixos, abrindo uma gaveta; grid de 2.
- Ordenação: relevância, menor preço, maior preço, maior desconto, A-Z. Contador "N produtos".
- Paginação numerada com links `?page=N` rastreáveis (sem rolagem infinita).
- Rodapé da página: texto de SEO da categoria e FAQ, quando houver.
- SEO: canonical sem parâmetros de filtro/ordem; `noindex,follow` quando há filtro;
  JSON-LD `BreadcrumbList` e `ItemList`; title "{Categoria} para pet shop | Distribuidora Pet Shop".

### Produto

- Breadcrumb e duas colunas.
- Esquerda: galeria com miniaturas verticais, zoom no hover; no mobile, troca de foto
  deslizando com bolinhas.
- Direita: marca (link), H1, código e EAN, selo, de/por com %, "ou 3x de R$ X sem juros",
  situação do estoque, seletor de quantidade, "Adicionar à cesta" e "Comprar agora",
  cálculo de frete pelo CEP (Melhor Envio), faixa de confiança (compra segura, entrega no
  Brasil todo, troca e devolução).
- Abaixo: descrição, especificações (marca, peso, dimensões, EAN) e prateleira "Da mesma
  categoria".
- Mobile: barra fixa com preço e botão de compra.
- SEO: JSON-LD `Product` + `Offer` (preço vigente, disponibilidade) e `BreadcrumbList`;
  title e description via `metaDescription`; canonical `/{slug}/p`.

### Cesta e checkout

Mesmo fluxo do azpetshop com a pele nova: cesta → dados (nome, CPF ou CNPJ, e-mail,
WhatsApp) e endereço (CEP via ViaCEP) → escolha do frete → página hospedada do Asaas
(Pix ou cartão até 3x, mesmo valor) → `/pedido/[id]`. O webhook marca pago, baixa
estoque e envia e-mail ao cliente e à equipe.

## Tratamento de erros

- Produto sem preço ou sem estoque: não entra na cesta; botão leva ao WhatsApp.
- Item da cesta que ficou indisponível ou mudou de preço: o `retail-checkout-server` relê
  preço e estoque no servidor antes de criar o pagamento; o plano confere se a mensagem ao
  cliente nesse caso é clara e ajusta se não for.
- Falha na cotação do Melhor Envio: aviso e opção de fechar pelo WhatsApp.
- Falha ao criar o pagamento no Asaas: pedido não é criado como pago; mensagem de erro com
  "tentar de novo" e WhatsApp.
- Enquanto `checkout: "whatsapp"`, o botão da cesta fecha pelo WhatsApp (como o azpetshop hoje).

## Troca de domínio (pré-requisitos)

1. Credenciais de produção na Vercel do novo projeto: Asaas, Melhor Envio, token do webhook,
   SMTP, CEP de origem, `SITE_URL`, e-mail da equipe (as mesmas da frente "Checkout online
   AZ Pet Shop").
2. Webhook novo no Asaas: `https://www.distribuidorapetshop.com.br/api/webhooks/asaas`.
3. Mapa de 301 das URLs da MKX com tráfego (GSC; levantamento da frente "Categorias e SEO da
   loja MKX"): categorias → categoria nova; produtos fora do hub → categoria deles. Implementado
   em `next.config.ts` (`redirects`).
4. Logo em SVG ou PNG grande (Fábio envia) e cores exatas da loja atual.
5. `checkout: "ambos"`, build, pedido real de valor baixo.
6. DNS apontado para a Vercel; sitemap enviado ao GSC; acompanhar cobertura e 404 no GSC
   nas semanas seguintes.

## Testes

- Vitest: resolver da rota coringa (produto × categoria × 404); filtros e ordenação da
  categoria (incluindo "maior desconto" e "em oferta"); card (de/por, %, parcela com mínimo
  de R$ 40, indisponível); prateleiras da home (filtro, vazia some); actions do checkout
  (adaptando os testes do azpetshop); mapa de 301.
- Build de produção do app.
- Conferência no navegador, desktop e mobile: home, mega menu, categoria com filtros,
  produto, cesta e checkout até a página do Asaas.
