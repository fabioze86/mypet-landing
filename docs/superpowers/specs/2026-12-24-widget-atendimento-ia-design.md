# Widget de atendimento com IA (apps/mypet e mypetbrasil.com)

Data: 2026-12-24
Status: desenho aprovado; spec em revisão
Base: `2026-10-14-agente-plataforma-design.md` (agente `/agente`, em produção)

## Contexto

O apps/mypet já tem um agente de IA em `/agente`, com dois modos (visitante e cliente), busca no catálogo, montagem de pedido, reposição, status, limites de uso e painel no admin. Ele é pouco usado porque o lojista precisa sair da página em que está para perguntar.

O widget leva o mesmo agente às demais páginas do app e, depois, ao e-commerce mypetbrasil.com (plataforma MKX).

## Decisões

| Tema | Decisão |
|---|---|
| Onde aparece | Nos dois sites: apps/mypet primeiro, MKX depois. |
| Tecnologia | Interface própria em React sobre a rota `/api/agente` existente. |
| Modelo | Gemini no Vertex AI como principal, OpenAI como reserva. |
| CX Agent Studio | Descartado por ora: US$ 0,50 por sessão, conteúdo rico do widget só em inglês, regiões só nos EUA e na UE, e exigiria reintegrar login, preço e pedido. Reavaliar se houver demanda por voz ou telefone. |
| Integração na MKX | Script carregado pelo GTM que abre uma página do app em iframe. |
| Atendimento humano | Só para cliente cadastrado, pelo WhatsApp. Visitante nunca vê a opção. |

Continuam valendo as regras do agente: visitante não recebe preço, nada de promessa de desconto, e a copy não usa "atacado", "cotação" nem chama o app de "loja".

## Fase 0: modelos

Prazo: antes de 14/01/2027, quando a OpenAI desliga `gpt-4o-mini` e `gpt-4o`. O `gemini-2.5-flash` já foi aposentado; a API do Gemini redireciona os pedidos para `gemini-3.5-flash-lite`.

- **Comparação:** cerca de 30 perguntas, tiradas das conversas reais e sem dados pessoais, rodadas em `gemini-3.5-flash-lite`, `gemini-3.8-flash` e `gpt-6-luna`.
- **Critérios, nesta ordem:** respeito às regras do prompt; uso correto das ferramentas; tempo até o primeiro trecho; custo. Um modelo que revele preço a visitante ou invente produto é eliminado.
- **Raciocínio:** esses modelos podem gastar tokens de raciocínio dentro do limite de resposta (`MAX_REPLY_TOKENS = 600`), o que causaria resposta vazia. O nível de raciocínio e o limite são definidos na comparação.
- **Código:** atualizar `SELECTABLE_MODELS`, `DEFAULT_MODEL_BY_PROVIDER` e `DEFAULT_FALLBACK_CHAIN` (de `["openai", "google"]` para `["google-vertex", "openai"]`) em `packages/core/src/ai-models.ts` e `ai-provider.ts`.
- **Outros usuários do core:** a mudança atinge também o `/api/assistant` do mypet e da distribuidora. Conferir `AI_PROVIDER` e `AI_MODEL` de cada projeto na Vercel e a seleção salva no painel admin, que podem fixar um modelo desligado.
- **Reserva:** simular a falha do Vertex e confirmar resposta pela OpenAI, com o evento `provider_fallback` gravado.

## Fase 1: widget no app

### Componentes

| Unidade | Responsabilidade |
|---|---|
| `AgentLauncher` | Botão flutuante no layout raiz. Decide se aparece na rota e carrega o painel no primeiro clique (import dinâmico). |
| `AgentWidgetPanel` | Moldura do chat: abrir, fechar, foco e tela cheia no celular. |
| `AgentChat` | Chat existente, movido de `app/agente/` para um local comum. Usado por `/agente`, pelo widget e pelo iframe. O título passa a aceitar nível configurável, para não haver dois `h1` na página. |
| `GET /api/agente/sessao` | Devolve `{ mode, displayName }` a partir do cookie, com `Cache-Control: no-store`. Evita ler o cookie no layout e tirar as páginas do cache. |

### Comportamento

- O botão aparece em todas as páginas React, exceto `/agente`, `/agente/embed`, `/cadastro`, `/entrar` e `/completar-cadastro`. O catálogo, o show-room e o jornal são HTML estático e ficam fora desta fase.
- No celular, o botão fica acima das barras fixas de `/pedido-rapido`, das vitrines e de `/campeoes`. Cada barra informa sua altura por uma variável CSS; sem barra, o valor é zero.
- Conversa e carrinho são os mesmos do `/agente`, pois usam o mesmo `sessionStorage` e o mesmo `CartProvider`. O fechamento do chat não apaga a conversa. Outra aba começa uma conversa nova, como hoje.
- **Cliente:** adiciona produtos, altera o pedido e o envia pelo painel "Seu pedido" (`CartPanel` atual), aberto dentro do widget.
- **Visitante:** mantém o roteiro de nome e WhatsApp. Itens com cadeado levam a `/cadastro?next=/agente`, onde a conversa continua.
- **Acessibilidade:** diálogo com nome, Esc fecha, foco volta ao botão e movimento reduzido é respeitado.

### Medição

- Migration: `agent_conversations.origem text not null default 'agente'`, com valores `agente`, `widget-app` e `widget-mkx`. Vale a origem em que a conversa começou.
- O navegador envia a origem; valor desconhecido vira `agente`. Ela serve só para medição e nunca decide permissão.
- O admin ganha a origem na lista de conversas e um filtro.
- GA4: evento `agente_widget_aberto` com a origem. Em `trackPedidoEnviado`, a origem do pedido passa a distinguir o widget.

## Fase 2: contexto e atendimento humano

### Contexto da página

- A requisição ganha `pagina: { tipo, id? }`, com `tipo` em lista fechada (`home`, `tabela`, `produto`, `fabrica`, `pedidos`, `ajuda`).
- Para `produto`, o servidor busca o item pelo id no canal e usa os dados do banco. Texto enviado pelo navegador não entra no prompt. Id inválido é ignorado.
- O contexto entra no fim das instruções, marcado como dado, para preservar o cache do prompt. Sem preço para visitante.
- As sugestões iniciais variam conforme o tipo de página e são textos fixos, sem chamada à IA.

### Falar com uma pessoa

- Botão visível só no modo cliente, depois da primeira resposta do agente.
- Abre o WhatsApp de `NEXT_PUBLIC_WHATSAPP_NUMBER` com nome, empresa, as três últimas perguntas do cliente e os itens do pedido. O resumo é montado por código, sem IA, e o cliente pode editá-lo antes de enviar.
- Sem número configurado, o botão não aparece.
- Registra `agente_humano_solicitado` no GA4.
- O prompt do cliente passa a citar o botão quando a pessoa pedir atendimento. O prompt do visitante não muda.

## Fase 3: widget na MKX

### Pré-requisito

Subdomínio de `mypetbrasil.com` apontado para o projeto do app na Vercel (sugestão: `tabela.mypetbrasil.com`). Ação do Fábio no DNS e na Vercel.

Com o subdomínio, o iframe é do mesmo site que a página, e o cookie `mypet_acesso` (`SameSite=Lax`) deve chegar ao servidor: quem já entrou no app é reconhecido. O login da MKX continua separado e não identifica ninguém no agente.

No mesmo passo, `clientConfig.domain` passa a ser o subdomínio. Hoje ele é `mypetbrasil.com.br`, que redireciona para a MKX, onde `/agente` dá 404. Isso corrige canonicals, sitemap e dados estruturados. O endereço `mypet-landing-eta.vercel.app` redireciona para o novo; quem estava logado nele precisa entrar de novo.

### Componentes

- **`/agente/embed`:** página só com o chat, `noindex`, com `Content-Security-Policy: frame-ancestors 'self' https://www.mypetbrasil.com https://mypetbrasil.com`.
- **`public/widget.js`:** script pequeno, sem dependências, que cria o botão e só cria o iframe no primeiro clique. Usa Shadow DOM para não conflitar com o CSS da MKX e não faz nada se carregado duas vezes.
- **GTM (`GTM-NDMLJNP`):** tag que carrega o script em todas as páginas, exceto carrinho e checkout.

O iframe chama a API na própria origem. `rejectForeignRequest` não muda e nenhum CORS é aberto.

### Comunicação

`postMessage` entre a página e o iframe, com origem conferida dos dois lados e só estas mensagens: `fechar` e `pagina` (caminho da URL). O servidor procura o produto pelo slug do canal `mypetbrasil`; se não achar, segue sem contexto. A correspondência entre as URLs da MKX e os slugs do catálogo ainda precisa ser conferida em uma amostra.

Links do agente e o cadastro abrem em nova aba, no app.

## Erros

- Falha ao carregar o painel: mensagem curta com link para `/agente`. A página continua funcionando.
- Falha em `/api/agente/sessao`: o widget abre como visitante. O modo real continua decidido pelo servidor a cada pergunta.
- Cota, provedor fora e conversa recusada: mesmas mensagens do `/agente`.
- Desligamento rápido: `AI_ASSISTANTS_DISABLED=true` faz `/api/agente/sessao` devolver `disabled: true`, e o painel informa que o atendimento está indisponível. Na MKX, basta pausar a tag no GTM.

## Testes

- **Core:** cadeia de modelos; validação de `origem` e `pagina`; contexto sem preço para visitante; id de produto inválido.
- **App:** rotas com e sem botão; carregamento só no clique; conversa mantida entre widget e `/agente`; pedido alterado e enviado pelo widget; botão humano ausente para visitante; resumo do WhatsApp; `/api/agente/sessao`; cabeçalho `frame-ancestors`.
- **`widget.js`:** carga dupla e recusa de mensagens de outra origem.
- **Manual:** iPhone (Safari) e Android a 375 px, com teclado aberto e barras de pedido; computador; na MKX, cliente logado no app e visitante.

## Entrega

Cada fase tem plano próprio, vai ao ar separadamente e deixa o sistema funcionando. Ordem: 0, 1, 2, 3. A fase 0 não depende do widget e tem prazo.

**Como saber se funcionou:** conversas por semana, cadastros vindos de conversa e pedidos com `agent_conversation_id`, por origem, comparados às quatro semanas anteriores ao lançamento.

## Fora do escopo

Voz, WhatsApp automatizado, login único entre a MKX e o app, mensagens proativas, resposta humana dentro do widget e uso em outros canais (azpetshop, distribuidora).
