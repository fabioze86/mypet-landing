# Arquitetura do projeto

Este documento registra a fundação arquitetural da My Pet Landing, separando o
que existe hoje das diretrizes para a evolução do produto.

## 1. Objetivo

A aplicação funciona como porta de entrada digital para o atacado B2B da My Pet
Brasil. Sua responsabilidade inicial é apresentar a oferta, permitir a
exploração de um catálogo e converter visitantes qualificados em leads.

Princípios da fundação:

- manter a experiência pública simples e rápida;
- executar integrações e manipular segredos somente no servidor;
- separar progressivamente conteúdo, interface, regras e infraestrutura;
- validar dados nas fronteiras da aplicação;
- permitir a troca do Google Sheets por um CRM ou banco sem reescrever a UI;
- observar conversão e falhas sem coletar dados além do necessário.

## 1.1 Estrutura multi-cliente

O projeto é um monorepo pnpm: `apps/mypet` e `apps/distribuidora` são apps Next.js
independentes (deploy próprio, domínio próprio), compartilhando `packages/core`
(catálogo, carrinho, leads, tema, componentes React). Cada app define sua marca,
paleta e canal de catálogo em `client.config.ts`. Visibilidade de produto por app é
controlada pela tabela `product_channel_links` do Supabase `hub_catalogo`
(campo `channel`), populada fora deste repositório.

Variáveis de ambiente por app (`.env.local`, não versionado):
`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_WHATSAPP_NUMBER`,
`AI_PROVIDER`, `AI_MODEL`, e as credenciais do provedor de IA escolhido:

`NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` espelham
`SUPABASE_URL`/`SUPABASE_ANON_KEY` (mesmos valores), mas precisam do prefixo
`NEXT_PUBLIC_` para ficarem disponíveis ao client Supabase do navegador.

- `google`: `GOOGLE_GENERATIVE_AI_API_KEY`
- `google-vertex`: `GOOGLE_VERTEX_CREDENTIALS` (conteúdo JSON da service
  account; use na Vercel) ou `GOOGLE_APPLICATION_CREDENTIALS` (caminho para o
  arquivo, só local), `GOOGLE_VERTEX_PROJECT` (opcional com
  `GOOGLE_VERTEX_CREDENTIALS`: cai no `project_id` do JSON),
  `GOOGLE_VERTEX_LOCATION` (opcional; padrão `global`)
- `openai`: `OPENAI_API_KEY`
- `anthropic`: `ANTHROPIC_API_KEY`

Sem `AI_PROVIDER`, vale a cadeia padrão: Gemini no Vertex AI e, se falhar,
OpenAI. Para isso, configure as credenciais dos dois. Definir `AI_PROVIDER`
fixa um único provedor e desliga a reserva. Para comparar modelos antes de
trocar: `pnpm agente:comparar` (`packages/core/src/agent-eval`).

## 2. Estado atual

```mermaid
flowchart LR
    U[Visitante] -->|HTTPS| P[Landing /]
    P -->|Interações React| C[Catálogo estático]
    P -->|POST /api/leads| A[Route Handler]
    A -->|Credenciais server-side| G[Google Sheets API]
    G --> S[(Planilha Leads)]
    A -->|JSON| P
    P -->|Sucesso| V[Preços liberados em memória]
```

### Camadas atuais

| Camada | Local | Responsabilidade |
| --- | --- | --- |
| Shell da aplicação | `app/layout.tsx` | HTML raiz, fontes e metadados |
| Apresentação e interação | `app/page.tsx` | Conteúdo, catálogo, filtros, modal e formulário |
| Estilos globais | `app/globals.css` | Tailwind e tokens globais básicos |
| API/BFF | `app/api/leads/route.ts` | Receber e validar minimamente o lead |
| Integração externa | `googleapis` | Autenticar e gravar no Google Sheets |
| Configuração | `.env.local` | Credenciais e identificador da planilha |

`app/page.tsx` é um Client Component porque usa estado e eventos. O layout
permanece um Server Component. O endpoint `/api/leads` é um Route Handler
executado no servidor; por isso, as credenciais do Google não entram no bundle
do navegador.

## 3. Fluxos principais

### 3.1 Navegação no catálogo

1. Produtos e categorias são carregados de constantes locais.
2. O usuário escolhe uma categoria.
3. O React filtra os produtos no navegador.
4. Enquanto `unlocked` for falso, a UI oculta os preços.

### 3.2 Cadastro do lead

1. Um CTA abre o modal.
2. O formulário controla os valores em estado local.
3. O cliente envia `nome`, `empresa`, `whatsapp` e `cnpj` para `/api/leads`.
4. O Route Handler exige nome, empresa e WhatsApp.
5. O servidor grava o lead na tabela `leads` do Supabase `hub_catalogo`, com o
   canal (`mypetbrasil`/`distribuidora`) resolvido a partir do `client.config.ts`
   do app, nunca enviado pelo navegador.
6. O painel administrativo (`apps/admin`) é a fonte de verdade para acompanhar
   e atualizar o status desses leads.
7. A resposta bem-sucedida fecha o modal e altera `unlocked` para verdadeiro.

### 3.3 Falhas

Erros de envio são apresentados ao usuário por uma mensagem genérica. No estado
atual, falhas de configuração, JSON inválido e erros do Google não possuem uma
classificação própria nem observabilidade estruturada.

## 4. Fronteiras de segurança

```text
Navegador (não confiável)
  └── dados do formulário
        ↓ validação obrigatória
Servidor Next.js (fronteira de confiança)
  ├── GOOGLE_CREDENTIALS
  ├── GOOGLE_SHEET_ID
  └── chamada autenticada
        ↓
Google Sheets (serviço externo)
```

Regras:

- nunca prefixar credenciais com `NEXT_PUBLIC_`;
- nunca retornar credenciais ou erros internos completos ao cliente;
- considerar todo campo recebido do navegador como não confiável;
- aplicar validação, normalização e limites no servidor;
- conceder à conta de serviço apenas o acesso necessário;
- não usar o estado `unlocked` como autorização para dados comerciais reais;
- manter arquivos `.env*` fora do repositório.

O desbloqueio atual é apenas uma condição visual em memória. Um usuário pode
inspecionar o JavaScript entregue ao navegador, e o estado se perde ao
recarregar a página.

## 5. Arquitetura fundação recomendada

À medida que a landing crescer, a estrutura deve evoluir por responsabilidades:

```text
app/
├── api/
│   └── leads/
│       └── route.ts
├── _components/
│   ├── catalog/
│   ├── lead-form/
│   └── sections/
├── layout.tsx
└── page.tsx
lib/
├── env.ts
├── leads/
│   ├── schema.ts
│   ├── service.ts
│   └── types.ts
└── integrations/
    └── google-sheets.ts
```

Responsabilidades propostas:

- `page.tsx`: composição da rota, sem concentrar toda a implementação visual;
- `_components`: componentes de apresentação e ilhas interativas;
- `schema.ts`: contrato e validação dos dados recebidos;
- `service.ts`: caso de uso de criação de lead;
- `google-sheets.ts`: detalhes do fornecedor externo;
- `env.ts`: leitura e validação centralizada das variáveis de ambiente.

Essa divisão deve ser introduzida quando houver mudança funcional relevante,
evitando abstrações prematuras.

## 6. Contrato da API

### `POST /api/leads`

Entrada:

```ts
type CreateLeadInput = {
  nome: string;
  empresa: string;
  whatsapp: string;
  cnpj?: string;
};
```

Contrato atual:

| Status | Significado |
| --- | --- |
| `200` | Lead gravado |
| `400` | Campo obrigatório ausente |
| `500` | Falha não tratada |

Contrato recomendado:

| Status | Significado |
| --- | --- |
| `201` | Lead criado |
| `400` | Corpo inválido ou campo malformado |
| `409` | Lead duplicado, se essa regra for adotada |
| `429` | Limite de requisições excedido |
| `502` | Dependência externa indisponível |
| `500` | Erro interno inesperado |

As respostas devem usar uma forma estável, por exemplo:

```json
{
  "ok": false,
  "error": {
    "code": "INVALID_INPUT",
    "message": "Revise os campos informados."
  }
}
```

## 7. Dados e integrações

### Google Sheets

O Sheets é adequado para a fase inicial por reduzir o custo operacional, mas
não deve concentrar regras de negócio. A aplicação deve tratá-lo como um
adaptador substituível.

Limitações a acompanhar:

- concorrência e cotas da API;
- ausência de garantias fortes contra duplicidade;
- consultas e relatórios limitados;
- gestão manual de permissões;
- dificuldade de auditoria e evolução de esquema.

Quando esses limites forem relevantes, `service.ts` poderá passar a escrever em
um CRM ou banco de dados, preservando o contrato consumido pela interface.

> **Atualizado em 2026-07-17:** o fluxo de leads não usa mais o Google Sheets —
> grava direto na tabela `leads` do Supabase `hub_catalogo`. Esta seção
> permanece como referência histórica.

### Catálogo

Hoje o catálogo é uma coleção estática no bundle do cliente. A evolução natural
é disponibilizá-lo por uma camada server-side que possa combinar banco, ERP ou
API externa, com cache e revalidação definidos conforme a frequência de
atualização.

Preços protegidos não devem ser enviados ao navegador antes da autorização.

### Assistente de compras com IA

O bloco de destaque na home (`AssistantSearch`) chama `POST /api/assistant`
(`packages/core/src/assistant-server.ts`), que usa a Vercel AI SDK com tool
use sobre o catálogo real: a IA só pode citar produtos retornados por uma
busca de verdade em `getCatalog`. O modelo/provedor de IA é resolvido por
`packages/core/src/ai-provider.ts` a partir de `AI_PROVIDER`/`AI_MODEL` —
trocar de provedor (Google, OpenAI ou Anthropic) é uma mudança de variável
de ambiente, não de código. O perfil do visitante (pet shop revendedor vs.
banho-e-tosa) é inferido pela IA a cada conversa e vive apenas em memória
da sessão do navegador; nada é persistido no Supabase nesta fase.

### Agente de vendas (/agente) e limites de uso da IA

A página `/agente` (`apps/mypet/app/agente`) é o agente de vendas da My Pet.
Ela chama `POST /api/agente` (`packages/core/src/agent-server.ts`). Visitante
conversa sem ver preços (o servidor não os envia) e tem um painel de cadastro;
cliente logado vê os preços do canal. O navegador manda só `{ id, message,
cart }` e o servidor lê o histórico da conversa no banco; o lado do navegador
fica em `packages/core/src/agent-client.ts` (a conversa vive no
`sessionStorage` para sobreviver ao recarregamento depois do cadastro).

`/api/assistant` e `/api/agente` são públicos e cada chamada custa tokens,
então ambos passam por `packages/core/src/ai-usage-limits.ts`:

- só JSON da própria origem (`rejectForeignRequest`);
- tamanho da conversa (nº de mensagens, caracteres por mensagem e total);
- `maxOutputTokens` e timeout de 25s por chamada ao provedor;
- cota no Supabase (função `consume_ai_quota`, migration
  `20261012120000_ai_usage_limits.sql`): rajada por IP (10 min), diária por IP
  e teto diário global por canal. Sem conseguir contar, a rota responde 503 e
  não chama a IA (falha fechada) — por isso exige `SUPABASE_SERVICE_ROLE_KEY`.

O `/agente` conta a cota por escopo: visitante por IP (escopo `duvidas`) e
cliente por comprador (escopo `agente_cliente`).

Padrões (por escopo, em `ai-usage-limits.ts`) ajustáveis por env:
`AI_LIMIT_{DUVIDAS|AGENTE_CLIENTE|ASSISTANT}_IP_BURST`, `AI_LIMIT_{...}_IP_DAILY`,
`AI_LIMIT_{...}_GLOBAL_DAILY`. `AI_ASSISTANTS_DISABLED=true` desliga os dois
assistentes na hora (503), sem deploy de código.

## 8. Qualidade e operação

### Validação mínima por mudança

```bash
npm run lint
npm run build
```

Para alterações no fluxo de leads, validar também:

- cadastro válido;
- ausência de cada campo obrigatório;
- erro de credencial;
- planilha ou aba inexistente;
- indisponibilidade do Google;
- repetição rápida de envios;
- experiência em viewport móvel.

### Observabilidade

A fundação deve registrar no servidor:

- identificador da requisição;
- resultado e duração da integração;
- código de erro normalizado;
- data/hora;
- ambiente e versão da aplicação.

Não registrar credenciais, corpo completo do lead, CNPJ ou WhatsApp em logs.
Métricas de conversão devem usar eventos e identificadores com o mínimo de dados
pessoais possível.

## 9. Decisões arquiteturais

| Decisão | Motivo | Consequência |
| --- | --- | --- |
| App Router | Convenção atual do Next.js usado pelo projeto | Rotas e APIs ficam sob `app/` |
| Client Component na landing | Filtros, modal e formulário exigem interação | A página inteira entra no bundle cliente hoje |
| Route Handler para leads | Mantém segredo e integração fora do navegador | Requer runtime server-side |
| Google Sheets como destino inicial | Operação simples para MVP | Escalabilidade e consistência limitadas |
| Variáveis privadas sem `NEXT_PUBLIC_` | Evita exposição das credenciais | Dev e produção precisam configurar o ambiente |
| Catálogo estático no MVP | Entrega rápida sem dependência de backend | Dados e preços não são fonte de verdade |

## 10. Próximos marcos

1. Corrigir metadados, idioma e conteúdo de produção.
2. Extrair componentes da página sem alterar o comportamento.
3. Adicionar schema de validação e respostas de erro estáveis.
4. Isolar a integração com Google Sheets em um adaptador.
5. Implementar proteção contra spam e observabilidade.
6. Definir política de privacidade e retenção de leads.
7. Integrar catálogo, estoque e preço a uma fonte de verdade.
8. Adicionar autenticação/sessão se o preço exigir controle de acesso real.
