# Loja própria da Distribuidora Pet Shop: o código aguenta a troca da MKX?

Data: 22/12/2026. Escopo: o código (`apps/distribuidorapetshop` e `packages/core`), não o catálogo.
Medido com `pnpm auditoria:loja` (`C:\Projetos\mypet-landing\scripts\auditoria-loja.ts`): build de produção local na porta 4117, comparado com www.distribuidorapetshop.com.br (MKX) ao vivo.

## Veredito

O código é de nível profissional e, em velocidade e SEO técnico, já está bem à frente da MKX. Diante de VTEX e Magazord, ele empata no que o Google mede (velocidade, dados estruturados, URLs limpas) e perde em recursos de plataforma: busca inteligente, medição, integrações (NF-e, marketplace) e o pacote de marketing de fábrica (cupom, carrinho abandonado, avaliações).

Para a Distribuidora, que vende cerca de R$ 250 por mês pela loja, isso basta para competir em ranking e velocidade, **desde que quatro lacunas sejam fechadas antes da troca**: o mapa de 301, a medição (GA4/GTM), o monitoramento de erros e o piloto do pagamento. Sem o 301, a troca derruba o ranqueamento, por melhor que seja o código.

## Números

### Velocidade (Lighthouse, celular)

| | MKX (home) | Loja nova (home) |
|---|---|---|
| Performance | **34** | **85 a 96** |
| SEO | 85 | 100 |
| Acessibilidade | 83 | 100 |
| Boas práticas | 79 | 100 |
| LCP (maior elemento visível) | 47,5 s | 2,5 a 2,7 s |
| TBT (tempo travado) | 3,3 s | 0,1 a 0,5 s |

Ressalva: a loja nova foi medida sem produtos e na própria máquina; a MKX, pela internet. A diferença real vai ser menor, mas a arquitetura explica a vantagem: a home sai estática e produto e categoria usam pré-renderização parcial (HTML pronto do cache, só o variável chega depois). A MKX entrega 128 KB de HTML e 834 KB de JavaScript por página, em média; a loja nova, 30 KB e 615 KB (185 KB comprimidos, o normal de React 19 com Next).

### SEO técnico (páginas pedidas como o Google as pede)

| Item | MKX | Loja nova |
|---|---|---|
| Sitemap | não tem (404) | tem, com categorias, produtos e políticas |
| Canonical | 20% das páginas | todas |
| Um único H1 por página | 0% (todas têm 2) | todas |
| Dados estruturados de produto (preço, EAN, estoque) | nenhum | Product e ProductGroup com variações, EAN, marca, disponibilidade e devolução |
| Breadcrumb estruturado | não | sim |
| Página inexistente | — | 404 de verdade (também para o Googlebot) |
| Filtros duplicando páginas | — | `noindex` com canonical para a base |

Sem dados estruturados de produto, a MKX não aparece com preço nos resultados nem nas listagens gratuitas do Google Shopping. A loja nova já sai pronta para os dois.

### Qualidade do código

| Verificação | Resultado |
|---|---|
| TypeScript | sem erros |
| Testes | 127 de 127 passando no app; o core tem 86 arquivos de teste |
| Lint | 5 erros reais, de regras de React Hooks (`calculo-frete.tsx`, `galeria.tsx`, `busca-header.tsx`, `menu-mobile.tsx`, `carrossel.tsx`); sem bug visível, mas dá para limpar |
| Build de produção | **estava quebrado no main** (ver Achados) e foi corrigido |
| Segurança do checkout | preço e estoque recalculados no servidor, webhook do Asaas com token, pedido acessado só por token, filtro por canal na conta Asaas compartilhada |

## Achados desta auditoria

1. **O build da loja estava quebrado.** O commit `d9f6096` (compra programada da AZ) acrescentou `discount` ao pedido no core e não atualizou um teste da Distribuidora. A Vercel teria recusado o deploy. Corrigido em `C:\Projetos\mypet-landing\apps\distribuidorapetshop\lib\pedido-emails.test.ts`. A causa de fundo é não haver CI: uma mudança no core quebra outro app sem ninguém ver.
2. **O lint do monorepo lia a pasta de build.** O `pnpm lint` contava 14 mil problemas, quase todos de `.next`. Corrigido em `C:\Projetos\mypet-landing\eslint.config.mjs`.
3. **As 909 URLs públicas da MKX dariam 404 na loja nova.** São 549 de produto. A MKX usa `/categoria/subcategoria/produto/`, e a loja nova, `/produto/p`. O mapa de 301 (`C:\Projetos\mypet-landing\apps\distribuidorapetshop\lib\redirects-mkx.ts`) está vazio.
4. **A política de privacidade diz que o site usa Google Analytics, mas não há nenhuma medição no código**, nem banner de cookies. A frase está errada hoje, e depois da troca a perda de tráfego passaria sem ser vista.
5. **A MKX bloqueia por IP quem faz muitos pedidos.** O rastreio de 941 páginas fez a rede do escritório receber 403. O script foi ajustado para ir devagar na MKX e avisar quando for bloqueado.

## Loja própria × VTEX e Magazord

| Recurso | MKX hoje | Loja própria | VTEX / Magazord |
|---|---|---|---|
| Velocidade e Core Web Vitals | fraca | **forte** | boa (depende do tema) |
| SEO técnico | fraco | **forte** | bom |
| Variações (tamanho, cor) | sim | sim | sim |
| Busca | básica | trecho exato, sem plural, sinônimo nem erro de digitação | busca inteligente com autocorreção e sinônimos |
| Filtros | básicos | marca, preço, oferta, estoque | atributos (tamanho, cor, material) |
| Promoção de/por | sim | sim | sim, com motor de regras |
| Cupom no checkout | sim | não | sim |
| Conta do cliente e histórico | sim | não (pedido por link com token) | sim |
| Pix e cartão | sim | sim (Asaas), nunca usado em produção | sim |
| Frete calculado | PAC e Sedex com contrato | Melhor Envio, com caixa padrão | sim, com regras e frete grátis |
| Carrinho abandonado, e-mail marketing | desligado | não | sim |
| Avaliações de produto | — | não | sim |
| GA4, GTM, Pixel | sim | **não** | sim |
| Antifraude | ClearSale | o que o Asaas oferece | sim |
| NF-e e ERP | Bling desconectado | não | Magazord tem ERP próprio; VTEX integra |
| Marketplace (Mercado Livre) | 10 anúncios | não | sim |
| Monitoramento de erros | da plataforma | **não** | da plataforma |
| Custo | mensalidade | hospedagem e tempo de desenvolvimento | mensalidade ou percentual sobre a venda |

Onde a loja própria ganha: velocidade, SEO, controle total e custo. Onde perde: tudo o que uma plataforma traz pronto e que aqui precisaria ser construído. Para uma distribuidora B2B com pouco volume online, a maior parte dessa coluna não pesa no dia 1. As exceções são a medição, a NF-e (como ela sai hoje continua em aberto) e os 10 anúncios no Mercado Livre, que deixam de existir junto com a MKX.

## O que fazer

**Antes da troca (bloqueia):**
1. Mapa de 301 de todas as URLs da MKX: o rastreio do script somado ao export de páginas com cliques do Search Console. Uma nova rodada do script (depois que a MKX liberar o IP) grava a lista completa em `.auditoria/<data>/dados.json`; a desta auditoria foi sobrescrita pela rodada bloqueada.
2. GA4 e GTM (e Pixel, se houver anúncio), com banner de cookies e a política de privacidade ajustada.
3. Monitoramento de erros (Sentry ou o da Vercel) e limite de requisições em `/api/sugestoes` e no checkout.
4. CI no GitHub rodando `tsc` e testes de todos os apps a cada push, para que o erro do achado 1 não se repita.
5. Piloto do pagamento e do frete em produção na AZ Pet Shop antes de ligar na Distribuidora.

**Logo depois:**
6. Busca com plural e tolerância a erro de digitação (o Postgres do Supabase resolve com `unaccent` e `pg_trgm`, sem serviço novo).
7. Os 5 erros de lint de React Hooks.
8. Dados de frete no JSON-LD (`shippingDetails`), para o Google Shopping.

**Quando o volume pedir:** cupom, conta do cliente, carrinho abandonado, integração com NF-e e Mercado Livre.

## Como repetir

```
pnpm --filter distribuidorapetshop build
pnpm --filter distribuidorapetshop exec next start -p 4117
pnpm auditoria:loja --nova http://localhost:4117 --codigo --lighthouse
```

Com o preview da Vercel no ar, troque `--nova` pela URL dele: aí a medição sai com catálogo e rede reais, e a paridade de URL passa a mostrar quantos 301 já funcionam.
