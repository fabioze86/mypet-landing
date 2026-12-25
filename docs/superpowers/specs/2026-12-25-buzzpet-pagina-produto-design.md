# BuzzPet — Parte 4: página de produto no padrão Chewy

## Contexto

Parte 4 do plano da BuzzPet (www.buzzpet.com.br, `apps/buzzpet`), adiantada a pedido do
Fábio em 2026-12-24, antes das partes 2 (checkout online) e 3 (B2B). A parte 1
(fundação) está no ar desde 2026-12-23: a BuzzPet lê o catálogo do canal `buzzpet`.

Decisões de negócio que valem aqui:

- Preço único, no estilo modabicho.com.br: a copy fala com o dono de pet shop e banho
  e tosa; o consumidor final compra pelo mesmo preço.
- Kit é produto próprio no Hub Catálogo (SKU, foto e preço do kit); tamanhos são
  variações.
- Avaliações com estrelas são a parte 5. Nesta parte só fica o espaço reservado,
  sem exibir nada: estrela sem avaliação real engana o cliente e é penalizada pelo
  Google.

A página atual (`apps/buzzpet/app/produtos/[id]/page.tsx`) é herdada da AZ Pet: uma foto,
selo de estoque, `ProductVariantPanel`, descrição corrida e tabela de medidas, com
estilos da identidade antiga (fontes Baloo e Nunito).

O que o catálogo já tem (levantado em 2026-12-24):

- `product_assets` aceita vários tipos; o Hub já sobe `gallery_image` com ordem e
  herança do pai para as variações. Hoje há 1149 fotos, todas `main_image` (média de
  1 por produto).
- `product_bullets` (destaques) existe e 134 produtos têm.
- `product_attribute_values` quase não é usado (2 produtos).

## Objetivo

Página de produto da BuzzPet com: galeria com miniaturas, título, espaço das estrelas,
bloco de preço (Pix, parcelas e preço por unidade do kit), tamanhos como botões com
preço, quantidade e compra, destaques em tópicos, abas de descrição e especificações,
espaço das avaliações e prateleira "Combina com". Os blocos ficam no core para outras
lojas reaproveitarem; a página da BuzzPet só os monta com a identidade da marca.

## Decisões

- **Abordagem**: blocos no core (`packages/core/src/components/pdp/`), página montada
  no `apps/buzzpet`. O `ProductVariantPanel` atual **não muda**: ele é usado por
  azpetshop, mypet e distribuidora, que adotam os blocos novos quando cada uma passar
  pela própria parte de página de produto.
- **"Combina com"**: automático, produtos da mesma categoria do produto, em estoque,
  sem o próprio, até 8. Sem curadoria manual nesta parte (pode vir depois, por cima,
  sem refazer).
- **Unidades por kit**: atributo "Unidades por kit" no Hub (tabela `attributes`, sem
  mudança de schema; o Fábio cria e preenche) e, na falta dele, leitura do nome do
  produto ("15 UN", "C/ 5 UNID", "C/ 12 UNIDADES"). Sem nenhum dos dois, o preço por
  unidade não aparece.
- **Desconto do Pix**: sai do valor fixo `DESCONTO_PIX = 0.05` em
  `apps/buzzpet/lib/card.ts` e vira campo da configuração de varejo de cada loja
  (`RetailConfig.pixDiscount`). Card, página de produto e, na parte 2, o checkout leem
  o mesmo valor.

## Layout

### Desktop (duas colunas, largura máxima da loja)

Coluna esquerda — **galeria**:
- miniaturas na vertical à esquerda, foto grande ao lado; principal primeiro, depois as
  de galeria na ordem do Hub;
- zoom ao passar o mouse na foto grande;
- produto com uma foto só: sem coluna de miniaturas.

Coluna direita — **bloco de compra**, nesta ordem:
1. breadcrumb pela árvore da loja (o atual) e título (`h1`);
2. espaço das estrelas (componente que não renderiza nada até a parte 5);
3. **preço**: Pix em destaque ("R$ 19,86 no Pix"), linha do cartão ("ou 6x de R$ 3,48
   sem juros" ou "ou R$ 20,90 no cartão"), linha do kit ("R$ 1,32 a unidade no Pix ·
   kit com 15");
4. **tamanhos como botões**, cada um com o preço da variação; esgotado riscado e sem
   clique; a escolha troca foto, preço, SKU e estoque (comportamento atual do
   `useSelectedVariant`, inclusive `?v=` na URL);
5. quantidade de kits + "Adicionar ao carrinho" (controle de carrinho atual);
6. "Pedir pelo WhatsApp" como ação secundária (`RetailBuyAction` atual);
7. destaques em tópicos (até 5, de `product_bullets`).

Abaixo, largura total:
- **abas** "Descrição" e "Especificações". Especificações: SKU, EAN, unidades por kit,
  peso, largura, altura, comprimento e os atributos preenchidos;
- **avaliações**: espaço reservado, não renderiza nada nesta parte;
- **"Combina com"**: prateleira com o card da BuzzPet (`app/_componentes/card-produto.tsx`)
  no carrossel da loja.

### Celular

- galeria vira carrossel deslizável com indicador de posição;
- coluna única na ordem acima;
- abas viram sanfona (Descrição aberta);
- **barra fixa** no rodapé com preço no Pix e "Adicionar" quando o botão principal sai
  da tela (IntersectionObserver); some quando ele volta.

### Identidade

Fontes e cores da BuzzPet: títulos em Cormorant Garamond, texto em Montserrat
(variáveis já carregadas no `app/layout.tsx`), paleta do `client.config.ts` (carvão,
creme, terracota, sálvia). Sai o bloco `<style>` com Baloo/Nunito da página atual.
Alvos de toque com no mínimo 44 px. Foco visível.

## Dados (core)

### `getProductById(id, channel)` — `packages/core/src/catalog.ts`

Campos novos no retorno (os atuais continuam):

- `images: string[]` — `main_image` primeiro, depois `gallery_image` por `sort_order`.
  Variação sem foto própria herda as do pai (mesma regra de
  `asset-inheritance.ts` do Hub). `img` continua sendo a primeira.
- `bullets: string[]` — `product_bullets.text` por `sort_order`, até 5.
- `attributes: { name: string; value: string }[]` — `product_attribute_values` com
  `attributes.name`, valores não vazios.
- `unidadesPorKit: number | null` — atributo "Unidades por kit" (inteiro > 0) ou, sem
  ele, `unidadesDoNome(name)`.

Cada variação em `variants` ganha `images` (as próprias ou herdadas) e
`unidadesPorKit` pela mesma regra, para a foto e o preço por unidade acompanharem a
escolha.

A consulta mantém `"use cache"`, `cacheLife("days")` e `cacheTag("catalog")`.

### `unidadesDoNome(nome)` — `packages/core/src/kit-units.ts` (novo)

Função pura. Reconhece, sem diferenciar maiúsculas: `15 UN`, `15UN`, `15 UND`,
`15 UNID`, `15 UNIDADES`, `C/ 5 UNID`, `C/5`, `KIT 12`, `KIT COM 12`. Devolve o inteiro
ou `null`. Não confunde medidas ("28 CM", "2 KG", "Gravata 28") com unidades.

### `getRelatedProducts(categoryId, channel, excludeId, limit = 8)` — core

Produtos ativos do canal na mesma categoria, com preço, em estoque (regra
`inStockFromQty !== false`), sem `excludeId`, até `limit`, no formato `CatalogProduct`
do card. Mesmo cache e tag do catálogo. Sem categoria: lista vazia.

### Preço — `packages/core/src/retail-pricing.ts` (novo)

`precosVarejo(preco, cfg, unidades)` devolve, para preço vendável:
`{ pix: number; cheio: number; parcelas: { count; value } | null; unidadePix: number | null }`,
ou `null` sem preço. Pix em centavos inteiros (a conta de hoje do card:
24,90 × 0,95 não pode virar 23,65 por erro de ponto flutuante). `unidadePix` =
`pix / unidades` arredondado em centavos, só com `unidades > 1`.

`RetailConfig` ganha `pixDiscount?: number` (0 a 1; ausente = sem desconto no Pix).
`apps/buzzpet/lib/empresa.ts` passa `pixDiscount: 0.05`. `apps/buzzpet/lib/card.ts`
passa a usar `precosVarejo` (o texto do card não muda), e `DESCONTO_PIX` sai.

## Componentes (core, `packages/core/src/components/pdp/`)

Cada um com uma responsabilidade e testes próprios:

| Componente | Recebe | Faz |
|---|---|---|
| `ProductGallery` | `images`, `alt`, `selectedImage?` | miniaturas + foto grande + zoom; carrossel no celular |
| `PdpPriceBlock` | `precos` (de `precosVarejo`), `unidades`, `aPartir?` | linhas de Pix, cartão e unidade |
| `VariantPriceButtons` | `variants`, `selectedId`, `onSelect`, `cfg` | botões de tamanho com preço; esgotado riscado |
| `ProductHighlights` | `bullets` | lista; nada se vazia |
| `ProductTabs` | `description`, `specs: {label; value}[]` | abas no desktop, sanfona no celular; some a aba vazia |
| `StickyBuyBar` | `price`, `targetRef`, `children` | barra fixa no celular quando o alvo sai da tela |
| `RelatedShelf` | `items`, `renderItem`, `title` | prateleira; nada com menos de 2 itens |
| `RatingSummarySlot` | — | não renderiza nada (lugar das estrelas na parte 5) |

`PdpBuyBox` (client) junta seleção de variação, preço, botões, quantidade, carrinho e
WhatsApp, reaproveitando `useSelectedVariant`, `AddToCartControl` e `RetailBuyAction`.
Os componentes usam a paleta por `useClientConfig()` e as fontes por variáveis CSS
(`--font-marca` / herança), sem fonte fixa.

## Página da BuzzPet

`apps/buzzpet/app/produtos/[id]/page.tsx` é reescrita com os blocos acima. Continuam
iguais: `generateMetadata`, `buscarProduto` (slug ou uuid), redirect permanente do
uuid, breadcrumb pela árvore, JSON-LD (`productGroupJsonLd`/`productJsonLd`, política de
devolução de 7 dias), `notFound()`. A prateleira chama `getRelatedProducts` com a
categoria do produto e usa o `CardProduto` da loja.

## Erros e casos-limite

- Sem foto de galeria: só a principal, sem miniaturas. Sem foto nenhuma: a imagem
  padrão atual de `mainImage`.
- Sem destaques, atributos, descrição ou medidas: o bloco ou a aba some; nunca texto
  "não cadastrado".
- Sem unidades por kit: a linha de unidade não aparece.
- Sem preço vendável: no lugar do botão de compra, "Consultar no WhatsApp" (regra atual
  de `hasSellablePrice`).
- Variação esgotada: botão riscado e desabilitado; todas esgotadas: "Esgotado" + WhatsApp.
- Prateleira com menos de 2 produtos: não aparece.
- `?v=` de variação inexistente: cai na primeira disponível (comportamento atual).
- Falha da consulta de relacionados: log e prateleira vazia, sem derrubar a página.

## Testes

- `kit-units.test.ts`: os formatos aceitos, medidas que não são unidade, nome sem número.
- `retail-pricing.test.ts`: Pix em centavos (24,90 → 23,66), parcelas com mínimo,
  unidade com 15 e com 1, sem preço, sem `pixDiscount`.
- `catalog` (com cliente Supabase simulado): ordem das imagens, herança do pai,
  bullets limitados a 5, `unidadesPorKit` pelo atributo e pelo nome;
  `getRelatedProducts` exclui o próprio, esgotados e sem preço, respeita o limite.
- Componentes: cada um no caso cheio e no vazio; `VariantPriceButtons` com esgotado;
  `ProductTabs` sem uma das abas; `StickyBuyBar` aparece/some com o observer simulado.
- BuzzPet: a página com produto completo mostra todos os blocos; com produto mínimo,
  os blocos vazios somem; card e página mostram o mesmo preço no Pix.
- `tsc`, testes do core, buzzpet e azpetshop (que usa o core), `next build` da BuzzPet;
  conferência no navegador em 1280 e 390 px.

## Cadastro (Fábio, no Hub)

- Criar o atributo "Unidades por kit" (inteiro) e preencher nos kits.
- Subir fotos de galeria nos kits (o Hub já aceita).
- Destaques em tópicos nos kits (o Hub já aceita).

## Fora de escopo

- Avaliações e estrelas (parte 5).
- Curadoria manual do "Combina com".
- Levar os blocos novos para azpetshop, mypet, distribuidora e distribuidorapetshop.
- Compra por grade (vários tamanhos de uma vez) e pedido mínimo (parte 3).
- Checkout online (parte 2).
