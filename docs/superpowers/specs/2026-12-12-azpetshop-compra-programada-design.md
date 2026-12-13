# AZ Pet Shop: Compra programada (assinatura) — design

Data: 2026-12-12 · App: `apps/azpetshop` · Status: aprovado em brainstorming, aguardando spike no sandbox.

## Objetivo

Criar recompra automática de consumíveis na loja www.azpetshop.com.br, com desconto agressivo no
1º pedido (aquisição) e desconto menor e fixo nas entregas seguintes (retenção), no modelo do
Chewy Autoship.

## Referências estudadas

- **Grüns** (gruns.co): a assinatura é o produto principal. Dá 25% sobre o avulso para sempre e
  frete grátis só para assinante. No 1º pedido chega a até 55% com cupom de SMS. O intervalo é
  fixo em 4 semanas. Dá para pular, trocar ou cancelar pela conta. Ancora o preço com valor
  riscado e custo por dia.
- **Chewy Autoship**: dá 35% no 1º pedido, com teto de US$ 20, e 5% nas entregas seguintes em
  itens elegíveis. O cliente escolhe o intervalo e pode pular, adiantar ou cancelar quando quiser.
  O frete segue a regra geral da loja. A retenção vem da conveniência, não do desconto.

## Decisões (do Fábio, 2026-12-12)

| Tema | Decisão |
|---|---|
| Margem bruta de referência | 20% a 35% (média de cerca de 27%) |
| Modelo | Igual ao Chewy |
| Desconto do 1º pedido | **35% nos itens programados, teto de R$ 50**, uma vez por CPF |
| Desconto das entregas seguintes | **5% fixo** nos itens programados, sobre o preço atual da loja |
| Frete | Sempre cobrado (cotação Melhor Envio a cada entrega) |
| Produtos elegíveis | Só consumíveis: ração, areia, petiscos, tapete higiênico, antipulgas, vermífugo (por categoria) |
| Fidelidade | Nenhuma. A proteção contra abuso é o teto em reais e o limite de uma vez por CPF |
| Intervalos | 2, 4, 6 ou 8 semanas; padrão 4 semanas; a loja controla as datas (ver plano B) |
| Gestão sem conta | Página `/programada/[token]` aberta por link seguro enviado por e-mail |
| Pagamento | Só cartão de crédito, à vista (Pix e parcelamento continuam no pedido avulso) |
| Carrinho misto | Cada item escolhe "Compra única" ou "Compra programada"; **uma cobrança só** no 1º pedido |
| Padrão na página do produto | Compra programada **pré-selecionada** nos elegíveis, com o preço da compra única visível |
| Nome na loja | "Compra programada" |

Restrição de copy: o termo "uma vez por cartão" saiu porque o checkout hospedado do Asaas não
devolve a identidade do cartão, então a trava fica só no CPF.

## Regras de negócio

**Preço do 1º pedido**
- O desconto dos programados é `min(35% × subtotal dos programados, R$ 50)`.
- Os avulsos entram a preço cheio, só nessa entrega.
- O frete é somado.
- Uma cobrança só, no cartão.

**Preço das entregas seguintes**
- É a soma dos programados ao preço atual da loja, menos 5%, mais o frete cotado no dia.

**Trava por CPF**
- Um CPF só ganha os 35% uma vez na vida, mesmo depois de cancelar.
- Quem já usou e assina de novo começa direto nos 5%.
- A trava é gravada quando a 1ª cobrança é paga. Antes disso, o checkout consulta a tabela e
  recusa os 35% se o CPF já estiver lá.

**Intervalo**
- É um só por compra programada.
- Se o carrinho tiver intervalos diferentes, vale o do último item ajustado, e o carrinho avisa.

**Itens indisponíveis na hora da entrega**
- Item esgotado ou sem preço sai daquela entrega, e o cliente é avisado.
- Se nenhum item estiver disponível, a entrega é adiada um ciclo.

**Mudança de preço**
- O e-mail enviado 3 dias antes da cobrança mostra o valor novo, com o link para gerenciar.

**Cobrança recusada**
- O Asaas faz a nova tentativa e o cliente recebe um link para trocar o cartão.
- Depois de 2 falhas seguidas, o status vira `pausada` e o cliente recebe um aviso.

**O que o cliente faz sozinho**
- Pular a próxima entrega, adiar, trocar o intervalo, mudar quantidades (inclusive remover item),
  trocar o cartão e cancelar.
- Cancelar não tem atrito: um botão e uma confirmação.

**Copy na página do produto**
- `Compra única: R$ X` / `Compra programada: R$ Y no 1º pedido · R$ Z nas seguintes · a cada [4 semanas]`.
- Selo: "Cancele, pule ou adie quando quiser · Sem fidelidade".
- Nada de "Atacado", "Cotação" ou "CNPJ" (é loja de varejo).

## Arquitetura

### Fonte da verdade

O banco (`hub_catalogo`) é a fonte da verdade: ele guarda os itens, o intervalo e a próxima data.
O Asaas guarda o cartão e executa as cobranças.

### Banco (migration nova)

- `retail_subscriptions`
  - Identificação: `id`, `channel`, `access_token` (único).
  - Cliente: `customer_nome`, `customer_cpf`, `customer_email`, `customer_whatsapp`.
  - Endereço: os mesmos campos de `order_shipping`, mais `service_id` e `service_name`.
  - Ciclo: `interval_weeks` (2/4/6/8), `next_charge_date`.
  - `status`: `aguardando_pagamento` · `ativa` · `pausada` · `cancelada` · `expirada`.
  - Asaas: `asaas_checkout_id`, `asaas_subscription_id`.
  - Controle: `entregas` (int), `falhas_seguidas` (int), `canceled_at`, `created_at`, `updated_at`.
- `retail_subscription_items`: `subscription_id`, `product_id`, `qty`.
- `retail_first_order_discounts`: `cpf` (PK), `subscription_id`, `used_at`.
- `orders`:
  - colunas novas `subscription_id` (nullable) e `subscription_cycle` (int; 1 = 1º pedido);
  - cada entrega é um pedido normal, então estoque, e-mail de pedido pago, `/pedido/[id]` e o
    painel seguem iguais.
- RLS: só admin (o mesmo padrão de `order_payments`). O app usa o service role.

### Core (opt-in, os outros sites não mudam)

**`clientConfig.retail.programada`**
- `firstOrderPct: 35`, `firstOrderCap: 50`, `recurringPct: 5`.
- `intervalsWeeks: [2,4,6,8]`, `defaultWeeks: 4`.
- `eligibleCategorySlugs: [...]`.

**`packages/core/src/retail-programada.ts`** (funções puras, com testes)
- Elegibilidade.
- Separação de programados e avulsos.
- Preço do 1º pedido (com o teto) e das entregas seguintes.
- Próxima data.
- Transições de status.

**`CartItem`**
- Ganha o campo opcional `programada?: { weeks: number }`.

**`asaas.ts`**
- O checkout aceita `chargeTypes: ["RECURRENT"]`, só com `CREDIT_CARD`.
- Funções novas: `updateAsaasSubscription` (valor, `nextDueDate`, `updatePendingPayments`) e
  `cancelAsaasSubscription`.
- Parsers para `SUBSCRIPTION_CREATED` e `PAYMENT_CONFIRMED` (com `payment.subscription`).

**`retail-webhook-server.ts`**
- `SUBSCRIPTION_CREATED`: grava `asaas_subscription_id` (o vínculo é por `externalReference` ou
  `checkoutSession`, o que o spike mostrar que vem no evento).
- `PAYMENT_CONFIRMED` de uma assinatura:
  - cria o pedido da entrega (`orders` + `order_items` + `order_shipping`);
  - marca o pedido como pago e baixa o estoque (`mark_order_paid`);
  - soma 1 em `entregas` e zera `falhas_seguidas`;
  - grava a trava do CPF no ciclo 1;
  - move a próxima data no Asaas para hoje + intervalo.
- `PAYMENT_OVERDUE` ou cobrança recusada: soma 1 em `falhas_seguidas` e avisa o cliente.
- A idempotência usa a tabela `payment_webhook_events`, que já existe.

### Intervalos de 2, 4, 6 e 8 semanas, e o plano B

O Asaas só tem os ciclos `WEEKLY`, `BIWEEKLY`, `MONTHLY`, `BIMONTHLY`, `QUARTERLY`, `SEMIANNUALLY`
e `YEARLY`.

**Plano A**
- A assinatura é criada como `MONTHLY`.
- Depois de cada cobrança paga, a loja manda `nextDueDate = hoje + interval_weeks`.
- Se a cobrança pendente já tiver sido gerada, a loja ajusta a data dela.

**Plano B** (se o spike mostrar que o plano A não é confiável)
- Os intervalos passam a ser 15, 30 e 60 dias, mapeados para `BIWEEKLY`, `MONTHLY` e `BIMONTHLY`.
- Muda só o mapeamento do intervalo e a copy; o resto do desenho fica igual.

### Rotina diária

- Rota: `/api/cron/compras-programadas` (Vercel Cron, diário às 8h de Brasília).
- Proteção: `CRON_SECRET`.
- Para cada compra programada `ativa` com cobrança em 3 dias:
  1. reprecifica (preço atual, 5%, tira os esgotados);
  2. recota o frete;
  3. manda `PUT` do valor no Asaas com `updatePendingPayments: true`;
  4. manda o e-mail de aviso.
- Sem nenhum item disponível: adia um ciclo e avisa.

### Telas

**Produto**
- Seletor "Compra única / Compra programada", com o intervalo, só para produtos elegíveis.
- A compra programada vem pré-selecionada.

**Carrinho**
- O mesmo seletor em cada linha.
- Resumo em duas partes: "Programados (a cada X semanas)" e "Só nesta compra".

**Checkout**
- Se houver item programado: um checkout `RECURRENT` só no cartão, cobrando o total da 1ª entrega.
- Se não houver: o fluxo atual, sem mudança.

**`/programada/[token]`**
- Mostra os itens, o intervalo, a próxima data e o valor estimado.
- Ações: pular, adiar, trocar intervalo, quantidades, trocar cartão, cancelar.
- Trocar cartão abre um novo checkout `RECURRENT`. Quando ele é pago, a assinatura antiga é
  cancelada no Asaas e a nova fica vinculada. O site nunca toca em dados de cartão.

**`/programada`**
- Formulário "reenviar meu link" por e-mail.
- A resposta é sempre a mesma, para não revelar se o e-mail tem cadastro.

**`/politicas/compra-programada`**
- Regras, desconto e teto, trava por CPF, cancelamento e mudança de preço.

### E-mails (SMTP atual, `lib/pedido-emails.ts`)

- Confirmação da compra programada (com o link).
- Aviso 3 dias antes da cobrança.
- Entrega cobrada (é o e-mail de pedido pago que já existe, com o link de gerenciar).
- Cobrança recusada.
- Pausa por falhas.
- Cancelamento confirmado.
- Item indisponível.

## Dependências

- **A frente "Checkout online AZ Pet Shop" precisa estar no ar** (credenciais de produção do Asaas
  e do Melhor Envio, webhook, SMTP). Antes disso, tudo é feito e testado no sandbox.
- **Para o desenvolvimento:**
  - chave de API do sandbox do Asaas (com a permissão CHECKOUT e a de assinaturas);
  - token do sandbox do Melhor Envio;
  - webhook do sandbox apontando para um túnel ou preview, com os eventos `CHECKOUT_*`,
    `SUBSCRIPTION_CREATED`, `PAYMENT_CONFIRMED` e `PAYMENT_OVERDUE`.
- **Para produção:**
  - `CRON_SECRET` na Vercel;
  - os eventos de assinatura e pagamento acrescentados ao webhook de produção.

## Ordem de execução

1. **Spike no sandbox.** Registrar o resultado nesta spec. Ele responde:
   - se o checkout `RECURRENT` gera a assinatura e quais eventos chegam (e com que campos de vínculo);
   - se o `PUT /v3/subscriptions/{id}` aceita `value`;
   - se o `nextDueDate` move a próxima cobrança;
   - quando o Asaas gera a cobrança pendente;
   - se `updatePendingPayments` altera uma cobrança já gerada;
   - como pular uma cobrança já gerada.

   Esse resultado decide entre o plano A e o plano B.
2. Migration e `retail-programada.ts`, com os testes.
3. Seletor no produto e no carrinho, e o checkout com itens programados.
4. Webhook.
5. Rotina diária e e-mails.
6. `/programada/[token]` e o reenvio do link.
7. Página de política e revisão de copy.

## Testes

**Unitários (vitest)**
- Preço do 1º pedido com e sem teto.
- Carrinho misto.
- Trava por CPF.
- Cálculo de datas para cada intervalo.
- Transições de status.
- Item esgotado.

**Webhook**
- Payloads de exemplo da documentação do Asaas, incluindo evento repetido e eventos fora de ordem.

**Rotina diária**
- Com Asaas, Melhor Envio e SMTP falsos.

**Ponta a ponta no sandbox**
- Assinar, receber a 1ª cobrança (35%), adiantar a data e ver a 2ª cobrança com 5%.
- Pular uma entrega e cancelar.

## Fora de escopo

- Pix Automático: o Asaas oferece em assinaturas pela API, mas não pelo checkout hospedado. Fica
  para depois.
- Conta de cliente.
- Intervalo diferente por item.
- Painel interno de compras programadas (por enquanto, a consulta é direto no Supabase).
- Métricas de retenção.
- Desconto progressivo.

## Pendências em aberto

- Resultado do spike (plano A ou B).
- Lista final dos slugs das categorias elegíveis (confirmar na árvore de categorias do canal
  azpetshop).

## Implementação

Entregue em 2026-12-13, direto na `main`, construída sobre o plano A (2/4/6/8 semanas, a loja move o `nextDueDate`).

Commits (`git log --oneline 68c6ab5..HEAD`, mais o deste registro):

```
c21a3c4 fix(azpetshop): token fora do GA, cancelamento seguro, janela de quantidade, troca de cartão única e limite de reenvio
280a460 feat(azpetshop): página para gerenciar a compra programada e reenvio do link
3314316 fix(azpetshop): rotina da compra programada com janela de retry, aviso que falha libera a entrega e auth antes do env
cef46d0 feat(azpetshop): rotina diária reprecifica e avisa 3 dias antes da cobrança programada
b9209f9 fix(core): troca de cartão em assinatura cancelada, trava do 1º pedido no reenvio e aviso de cobrança sem entrega
6eba885 fix(core): webhook da compra programada retoma entrega parcial e protege falhas e cancelamentos
c77c6c5 feat(azpetshop): webhook da compra programada cria o pedido de cada entrega
894b986 feat(azpetshop): checkout da compra programada com checkout recorrente do Asaas
35eaae0 feat(azpetshop): compra programada por linha no carrinho
14e7f33 feat(azpetshop): seletor de compra programada na página dos consumíveis
baa58b7 feat(core): linha programável e intervalo único da compra programada no carrinho
8e18548 feat(core): checkout recorrente, assinatura e parser de eventos do Asaas
f23990a feat(db): tabelas da compra programada e colunas de assinatura em orders
a201992 feat(core): regras puras da compra programada (desconto, teto, intervalos, datas)
(este commit) feat(azpetshop): política e desconto da compra programada no pedido; registro da entrega
```

Ordem do deploy: aplicar a migration no `hub_catalogo` ANTES de dar push ou deploy deste código. O fallback em `retail-orders-server.ts` (retenta sem `discount` se a coluna não existir) protege só as páginas e e-mails de pedido; a compra programada em si precisa da migration.

Atenção: com `RETAIL.programada` ligado, o webhook do azpetshop consulta `retail_subscriptions` antes do fluxo de pedido avulso. Sem a migration, todo evento de checkout do Asaas recebe 500 e nem o pedido avulso é marcado como pago. Hoje não há impacto (checkout só por WhatsApp), mas a migration tem de estar aplicada antes de ligar o checkout online.

Pendente antes de ir para produção:

- **Spike e teste no sandbox.** A Task 1 (spike do Asaas, que decide entre o plano A e o plano B de 15/30/60 dias) e o teste ponta a ponta da Task 12 seguem pendentes. Precisam da chave do sandbox do Asaas e do token do sandbox do Melhor Envio.
- **Migration.** Aplicar `supabase/migrations/20261212120000_retail_programada.sql` no `hub_catalogo` antes do deploy. O código lê colunas acrescentadas nas revisões: `last_failed_payment_id`, `replacement_started_at`, `link_sent_at`, `replacement_delivery` e `asaas_sync_pending` (ver "Revisão final" abaixo).
- **`CRON_SECRET`** configurado na Vercel.
- **Eventos do webhook do Asaas em produção:** SUBSCRIPTION_CREATED, PAYMENT_CONFIRMED, PAYMENT_OVERDUE, PAYMENT_CREDIT_CARD_CAPTURE_REFUSED, PAYMENT_REPROVED_BY_RISK_ANALYSIS, CHECKOUT_EXPIRED e CHECKOUT_CANCELED (o CHECKOUT_PAID já é tratado).
- **Checkout em "ambos"**, que depende da frente "Checkout online AZ Pet Shop".

Risco aceito: o mesmo CPF abrindo vários checkouts em paralelo antes de pagar pode receber os 35% mais de uma vez. O webhook registra um aviso (warning) quando isso acontece.

### Revisão final (2026-12-13)

Correções da revisão do conjunto, antes do spike:

- **Ações só depois do 1º pagamento.** Pular, adiar, intervalo, quantidade e troca de cartão exigem `entregas >= 1` (o CHECKOUT_PAID ativa a assinatura antes de o PAYMENT_CONFIRMED criar o pedido do ciclo 1). Cancelar continua como estava.
- **Webhook pelo `externalReference`.** `prog:<id>` e `prog:<id>:troca` são lidos de assinatura e pagamento. Pagamento de assinatura desconhecida sem referência consulta `GET /v3/subscriptions/{id}` para ver se é nosso. Pagamento da compra programada que não casa com nada responde 500 (o Asaas reenvia) e avisa a equipe só com ids; eventos que não são da compra programada seguem para o fluxo avulso sem mudança.
- **Troca de cartão em coluna própria** (`replacement_delivery`): não divide mais `pending_delivery` com a rotina diária; uma troca abandonada não trava a rotina. Quantidade fica bloqueada com troca aberta (menos de 2 h).
- **Rotina diária** grava a entrega só se `next_charge_date` e `pending_delivery` não mudaram desde a leitura, e o PUT de valor não leva mais `nextDueDate`. Antes de tudo, reenvia a data das assinaturas com `asaas_sync_pending`.

**(a) Conta Asaas compartilhada com a distribuidorapetshop.** O webhook da azpetshop recebe os eventos da conta inteira. Sem a migration, todo evento que passa pela compra programada responde 500, e o Asaas pode pausar a fila do webhook (o que trava também os eventos da distribuidorapetshop nessa URL). Por isso: **aplicar a migration antes de cadastrar ou ligar o webhook da azpetshop no Asaas.**

**(b) Checklist do spike (cada item: passa / falha).**

- [ ] O pagamento de uma assinatura traz `checkoutSession`? Traz `externalReference` (o da assinatura)?
- [ ] O 1º pagamento de uma assinatura criada por checkout traz `payment.subscription`? (sem isso a troca de cartão não adota a assinatura nova)
- [ ] `PUT /v3/subscriptions/{id}` com `nextDueDate` e `updatePendingPayments: true` move uma cobrança que o Asaas já gerou?
- [ ] O Asaas tenta de novo, sozinho, uma cobrança de cartão recusada? Em quantos dias?
- [ ] O `value` da assinatura muda por `PUT` (e vale para a cobrança pendente com `updatePendingPayments`)?

**(c) Item em aberto I4 (depende do spike).** Uma cobrança recusada deixa a assinatura com `next_charge_date` no passado e `pending_delivery` velha. A rotina diária e as ações do cliente não mexem mais nela, e a próxima cobrança segue o calendário mensal do próprio Asaas. Corrigir depois que o spike confirmar como o Asaas retenta a cobrança recusada.

**(d) Impacto do plano B.** São cerca de 10 a 12 pontos que usam `addWeeks(interval_weeks)`, mais copy e testes: perto de um dia de trabalho. Os dois planos dependem de o `PUT nextDueDate` mover uma cobrança pendente.

**(e) Colunas novas na migration** (`supabase/migrations/20261212120000_retail_programada.sql`, ainda não aplicada, editada no lugar):

- `retail_subscriptions.replacement_delivery jsonb`: entrega cobrada pelo checkout de troca de cartão.
- `retail_subscriptions.asaas_sync_pending boolean not null default false`: o ajuste da próxima data no Asaas falhou depois de um pagamento; a rotina diária reenvia.
- Índice único `orders (subscription_id, subscription_cycle) where subscription_id is not null` (substitui o índice simples por `subscription_id`).
- Índice de e-mail simples em `customer_email` (antes `lower(customer_email)`); o e-mail já é gravado em minúsculas.
