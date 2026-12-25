# Fase 1: widget de atendimento no app (plano de implementação)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** botão flutuante que abre o agente em qualquer página React do apps/mypet, com a mesma conversa e o mesmo pedido do `/agente`, e medição por origem.

**Architecture:** o chat e o painel do pedido saem de `app/agente/` para `app/_components/agente/` e passam a servir à página e ao widget. O layout raiz ganha só o botão; o chat é baixado no primeiro clique. A sessão vem de `GET /api/agente/sessao`, para o layout não ler cookie e as páginas continuarem em cache. A origem viaja na requisição e é gravada quando a conversa é criada.

**Tech Stack:** Next.js 16.3.8 (Cache Components), React 19, Vitest e Testing Library, Supabase, GA4.

**Spec:** `docs/superpowers/specs/2026-12-24-widget-atendimento-ia-design.md`, seções "Fase 1", "Erros" e "Testes".

## Global Constraints

- Começar depois da fase 0 (`2026-12-25-agente-fase0-modelos.md`): os trechos abaixo partem do código dela.
- O botão não aparece em `/agente` (nem abaixo dela), `/cadastro`, `/entrar` e `/completar-cadastro`.
- Copy: nunca "atacado" nem "cotação", e não chamar o app de "loja". Visitante não vê preço, e a origem nunca decide permissão, preço ou modo.
- Origens: `agente`, `widget-app`, `widget-mkx`; valor desconhecido vira `agente`.
- Fora desta fase: contexto da página e "Falar com uma pessoa" (fase 2); MKX (fase 3).
- Ler `node_modules/next/dist/docs/` antes de mudar algo do Next: esta versão difere da conhecida.
- **Memória:** o computador do Fábio fica com pouca memória livre, e muitos processos derrubam o Vitest ("Worker exited unexpectedly", que também ocorre no código atual, nos testes de `_components/pre-access`). No mypet, acrescentar `--maxWorkers=1` e, se cair, rodar por pasta.
- Trabalhar na `main` local, sem worktree, e adicionar em cada commit só os arquivos da tarefa.
- Nenhum push, migration em produção ou deploy sem o ok do Fábio.
- Todo commit termina com `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.

## Decisões deste plano

- **Texto do prompt:** duas frases diziam "ao lado da conversa", o que não vale no widget. Passam a citar "Seu pedido" e `/cadastro`, corretos nos dois lugares.
- **Pedido no widget:** o painel alterna entre conversa e "Seu pedido", sem um diálogo sobre o outro.
- **Celular:** abre em tela cheia, e o resto da página fica inerte. No computador é uma janela no canto, e a página continua utilizável.
- **Fechar:** o painel fica montado e oculto, então uma resposta em andamento termina normalmente.
- **Barras fixas:** cada barra define `--agw-barra` no próprio CSS com `:root:has(...)`; sem barra, vale zero.

## O que já foi verificado

O código abaixo rodou em uma cópia do repositório: 235 testes do agente no core, 30 do admin e 113 do mypet passaram, sem erro de tipo novo. **Não foram verificados:** a migration em um banco, o `next build` e a aparência no navegador (Tasks 1 e 5).

## Arquivos

| Arquivo | Papel |
|---|---|
| `packages/core/src/agent-origem.ts` | Lista e validação das origens |
| `packages/core/src/agent-{client,request,conversations,server,prompt}.ts` | Enviam, validam e gravam a origem; texto do prompt |
| `supabase/migrations/20261226120000_agent_conversations_origem.sql` | Coluna, view e indicadores |
| `apps/admin/lib/agent-dashboard.ts`, `apps/admin/app/(dashboard)/agente/page.tsx` | Filtro e coluna de origem |
| `apps/mypet/app/_components/agente/` | Chat, pedido, estilos (movidos), botão e painel (novos) |
| `apps/mypet/app/api/agente/sessao/route.ts` | Quem está logado, para o widget |
| `apps/mypet/app/layout.tsx` | Monta o botão |

---

### Task 1: Origem da conversa no servidor e no banco

**Files:**
- Create: `packages/core/src/agent-origem.ts`, `supabase/migrations/20261226120000_agent_conversations_origem.sql`
- Modify: `packages/core/src/agent-client.ts`, `agent-request.ts`, `agent-conversations.ts`, `agent-server.ts`, `agent-prompt.ts`
- Test: `packages/core/src/agent-request.test.ts`, `agent-conversations.test.ts`

**Interfaces:**
- Produces: `AgentOrigem = "agente" | "widget-app" | "widget-mkx"`, também exportado de `@mypet/core/agent-client`; `normalizeOrigem(value: unknown): AgentOrigem`; `useAgentChat({ ..., origem?: AgentOrigem })`; coluna `origem` na view; `agent_dashboard_indicators(p_channel, p_since, p_mode, p_origem)`.

- [ ] **Step 1: Escrever os testes**

```diff
--- a/packages/core/src/agent-conversations.test.ts
+++ b/packages/core/src/agent-conversations.test.ts
@@ -10,5 +10,5 @@ function callsAfter(calls: FakeCall[], method: string) {
 }
 
-const base = { id: "conv-1", channel: "mypetbrasil", ipHash: "h", mode: "visitante" as const };
+const base = { id: "conv-1", channel: "mypetbrasil", ipHash: "h", mode: "visitante" as const, origem: "widget-app" as const };
 
 // Linha de agent_conversations como o select devolve.
@@ -30,5 +30,5 @@ describe("ensureConversation", () => {
       table: "agent_conversations",
       method: "insert",
-      args: [{ id: "conv-1", channel: "mypetbrasil", buyer_id: null, ip_hash: "h", started_as: "visitante" }],
+      args: [{ id: "conv-1", channel: "mypetbrasil", buyer_id: null, ip_hash: "h", started_as: "visitante", origem: "widget-app" }],
     });
   });
--- a/packages/core/src/agent-request.test.ts
+++ b/packages/core/src/agent-request.test.ts
@@ -10,5 +10,5 @@ describe("parseAgentRequest", () => {
     expect(result).toEqual({
       ok: true,
-      value: { id, message: { id: "m1", role: "user", parts: [{ type: "text", text: "Tem shampoo?" }] }, cart: [] },
+      value: { id, message: { id: "m1", role: "user", parts: [{ type: "text", text: "Tem shampoo?" }] }, cart: [], origem: "agente" },
     });
   });
@@ -83,2 +83,16 @@ describe("parseAgentRequest", () => {
   });
 });
+
+describe("parseAgentRequest: origem", () => {
+  it("aceita as origens conhecidas; o resto vira agente", () => {
+    const origemDe = (origem: unknown) => {
+      const result = parseAgentRequest({ id, message, cart: [], origem });
+      return result.ok ? result.value.origem : null;
+    };
+    expect(origemDe("widget-app")).toBe("widget-app");
+    expect(origemDe("widget-mkx")).toBe("widget-mkx");
+    expect(origemDe("outro-site")).toBe("agente");
+    expect(origemDe(undefined)).toBe("agente");
+    expect(origemDe({ a: 1 })).toBe("agente");
+  });
+});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm --filter @mypet/core exec vitest run agent-request agent-conversations`
Expected: FAIL (`origem` ausente).

- [ ] **Step 3: Criar `agent-origem.ts`**

```ts
// De onde a conversa do agente começou. Vem do navegador e serve só para
// medição: nunca decide permissão, preço ou modo.

export const AGENT_ORIGENS = ["agente", "widget-app", "widget-mkx"] as const;
export type AgentOrigem = (typeof AGENT_ORIGENS)[number];

export function normalizeOrigem(value: unknown): AgentOrigem {
  return AGENT_ORIGENS.find((origem) => origem === value) ?? "agente";
}
```

- [ ] **Step 4: Ligar a origem e ajustar o prompt**

```diff
--- a/packages/core/src/agent-client.ts
+++ b/packages/core/src/agent-client.ts
@@ -8,4 +8,5 @@ import type { CartChange } from "./agent-customer-tools";
 import type { AgentCartItem } from "./agent-prompt";
 import { normalizeAgentLead, type AgentLead } from "./agent-lead";
+import type { AgentOrigem } from "./agent-origem";
 
 // Lado do navegador do agente /agente. A conversa fica no sessionStorage para
@@ -15,5 +16,5 @@ import { normalizeAgentLead, type AgentLead } from "./agent-lead";
 export type AgentMessage = UIMessage;
 export type { AgentProduct, AgentCartItem, CartChange };
-export type { AgentLead };
+export type { AgentLead, AgentOrigem };
 export { normalizeAgentLead, LEAD_NAME_MAX, LEAD_WHATSAPP_MAX } from "./agent-lead";
 export type StoredConversation = { id: string; messages: AgentMessage[] };
@@ -241,4 +242,5 @@ export function useAgentChat({
   getCart,
   getLead,
+  origem = "agente",
   onConversationReset,
   onAssistantMessage,
@@ -247,4 +249,5 @@ export function useAgentChat({
   getCart?: () => AgentCartItem[];
   getLead?: () => AgentLead | null;
+  origem?: AgentOrigem;
   onConversationReset: (notice: string) => void;
   onAssistantMessage?: (message: AgentMessage) => void;
@@ -268,4 +271,5 @@ export function useAgentChat({
               message: messages[messages.length - 1],
               cart: getCartRef.current?.() ?? [],
+              origem,
               ...(lead ? { lead } : {}),
             },
@@ -273,5 +277,5 @@ export function useAgentChat({
         },
       }),
-    [],
+    [origem],
   );
 
--- a/packages/core/src/agent-conversations.ts
+++ b/packages/core/src/agent-conversations.ts
@@ -3,4 +3,5 @@ import type { UIMessage } from "ai";
 import type { AgentMode } from "./agent-prompt";
 import type { AgentLead } from "./agent-lead";
+import type { AgentOrigem } from "./agent-origem";
 
 // Conversas do agente no Supabase (service role). Falhas do banco nunca
@@ -22,5 +23,12 @@ export function messageText(message: UIMessage): string {
 type ConversationRow = { buyer_id: string | null; channel: string; started_as: AgentMode };
 
-type EnsureInput = { id: string; channel: string; buyerId: string | null; ipHash: string; mode: AgentMode };
+type EnsureInput = {
+  id: string;
+  channel: string;
+  buyerId: string | null;
+  ipHash: string;
+  mode: AgentMode;
+  origem: AgentOrigem;
+};
 
 async function hasClienteMessage(supabase: SupabaseClient, conversationId: string): Promise<boolean> {
@@ -92,4 +100,5 @@ export async function ensureConversation(
       ip_hash: input.ipHash,
       started_as: input.mode,
+      origem: input.origem,
     });
     if (!insertError) return "ok";
--- a/packages/core/src/agent-request.ts
+++ b/packages/core/src/agent-request.ts
@@ -2,9 +2,16 @@ import type { UIMessage } from "ai";
 import type { AgentCartItem } from "./agent-prompt";
 import { normalizeAgentLead, type AgentLead } from "./agent-lead";
+import { normalizeOrigem, type AgentOrigem } from "./agent-origem";
 
 // O navegador manda só a pergunta nova, o carrinho e, no visitante, o lead do
 // roteiro; o histórico vem do banco. Nada aqui decide modo nem comprador.
 
-export type ParsedAgentRequest = { id: string; message: UIMessage; cart: AgentCartItem[]; lead?: AgentLead };
+export type ParsedAgentRequest = {
+  id: string;
+  message: UIMessage;
+  cart: AgentCartItem[];
+  origem: AgentOrigem;
+  lead?: AgentLead;
+};
 
 type ParseResult = { ok: true; value: ParsedAgentRequest } | { ok: false; message: string };
@@ -40,5 +47,5 @@ function parseCartItem(raw: unknown): AgentCartItem | null {
 export function parseAgentRequest(body: unknown): ParseResult {
   if (!body || typeof body !== "object") return fail("Corpo da requisição inválido.");
-  const { id, message, cart, lead: rawLead } = body as Record<string, unknown>;
+  const { id, message, cart, origem, lead: rawLead } = body as Record<string, unknown>;
 
   if (typeof id !== "string" || !UUID_PATTERN.test(id)) return fail("Conversa inválida.");
@@ -79,4 +86,5 @@ export function parseAgentRequest(body: unknown): ParseResult {
       message: { id: messageId, role: "user", parts: [{ type: "text", text }] },
       cart: cartItems,
+      origem: normalizeOrigem(origem),
       ...(lead ? { lead } : {}),
     },
--- a/packages/core/src/agent-server.ts
+++ b/packages/core/src/agent-server.ts
@@ -132,5 +132,5 @@ export function createAgentHandler(config: AgentConfig) {
     const parsed = parseAgentRequest(await req.json().catch(() => null));
     if (!parsed.ok) return errorResponse(400, "INVALID_INPUT", parsed.message);
-    const { id, message, cart, lead: requestLead } = parsed.value;
+    const { id, message, cart, origem, lead: requestLead } = parsed.value;
 
     const buyer = await safeResolveBuyer(config, req);
@@ -172,5 +172,5 @@ export function createAgentHandler(config: AgentConfig) {
 
     const access: ConversationAccess = supabase
-      ? await ensureConversation(supabase, { id, channel: config.channel, buyerId: buyer?.id ?? null, ipHash, mode })
+      ? await ensureConversation(supabase, { id, channel: config.channel, buyerId: buyer?.id ?? null, ipHash, mode, origem })
       : "unavailable";
     if (access === "forbidden") {
```

Em `agent-prompt.ts`, duas trocas:

- `indique o botão "Enviar pedido pelo WhatsApp" ao lado da conversa.` → `indique o botão "Enviar pedido pelo WhatsApp" em "Seu pedido".`
- `para quem se cadastra com CNPJ e WhatsApp, no painel ao lado da conversa.` → `para quem se cadastra com CNPJ e WhatsApp em /cadastro.`

- [ ] **Step 5: Rodar e ver passar**

Run: `pnpm --filter @mypet/core exec vitest run src/agent-`
Expected: PASS.

- [ ] **Step 6: Criar a migration**

```sql
-- Origem da conversa do agente: página /agente, widget no app ou widget na MKX.
-- Só medição. Vale a origem em que a conversa começou.
--
-- Aplicar ANTES do deploy do app: o insert da conversa passa a enviar a coluna.
-- O app e o admin antigos continuam funcionando com a migration aplicada.

alter table public.agent_conversations
  add column if not exists origem text not null default 'agente'
  constraint agent_conversations_origem_check check (origem in ('agente', 'widget-app', 'widget-mkx'));

-- Mesma view de 20261017130000, com origem no fim (create or replace só aceita
-- coluna nova no fim).
create or replace view public.v_agent_conversation_summary
with (security_invoker = true) as
select
  c.id,
  c.channel,
  c.started_as,
  c.buyer_id,
  c.created_at,
  c.updated_at,
  b.empresa,
  (select count(*) from public.agent_messages m where m.conversation_id = c.id)::int as message_count,
  (select left(m.content, 160)
     from public.agent_messages m
    where m.conversation_id = c.id and m.role = 'user'
    order by m.created_at
    limit 1) as first_question,
  (c.started_as = 'visitante' and exists (
     select 1 from public.agent_messages m where m.conversation_id = c.id and m.mode = 'cliente'
  )) as became_client,
  (select count(*)
     from public.agent_events e
    where e.conversation_id = c.id and e.kind in ('provider_error', 'aborted', 'empty_reply'))::int as failure_count,
  o.number as order_number,
  o.status as order_status,
  c.origem
from public.agent_conversations c
left join public.buyers b on b.id = c.buyer_id
left join lateral (
  select number, status
    from public.orders
   where agent_conversation_id = c.id
   order by created_at desc
   limit 1
) o on true;

-- Indicadores com filtro de origem. A assinatura muda, então a função antiga sai
-- antes; p_origem tem padrão, e o admin antigo segue chamando com 3 argumentos.
-- Evento sem conversa gravada (cota) não tem origem: fica fora quando há filtro.
drop function if exists public.agent_dashboard_indicators(text, timestamptz, text);

create function public.agent_dashboard_indicators(
  p_channel text,
  p_since timestamptz,
  p_mode text default null,
  p_origem text default null
) returns table (
  conversations int,
  failures int,
  fallbacks int,
  quota_blocks int,
  avg_first_token_ms int,
  usage jsonb
)
language sql
stable
security invoker
set search_path = public
as $$
  with eventos as (
    select e.kind
      from agent_events e
     where e.channel = p_channel and e.created_at >= p_since
       and (p_mode is null or e.mode = p_mode)
       and (p_origem is null or exists (
             select 1 from agent_conversations c where c.id = e.conversation_id and c.origem = p_origem))
  ), respostas as (
    select m.model, m.first_token_ms, m.input_tokens, m.output_tokens
      from agent_messages m
      join agent_conversations c on c.id = m.conversation_id
     where c.channel = p_channel and m.role = 'assistant' and m.created_at >= p_since
       and (p_mode is null or m.mode = p_mode)
       and (p_origem is null or c.origem = p_origem)
  )
  select
    (select count(*) from agent_conversations c
      where c.channel = p_channel and c.updated_at >= p_since
        and (p_mode is null or c.started_as = p_mode)
        and (p_origem is null or c.origem = p_origem))::int,
    (select count(*) from eventos where kind in ('provider_error', 'aborted', 'empty_reply'))::int,
    (select count(*) from eventos where kind = 'provider_fallback')::int,
    (select count(*) from eventos where kind = 'quota_blocked')::int,
    (select round(avg(first_token_ms))::int from respostas),
    (select coalesce(jsonb_agg(jsonb_build_object(
              'model', u.model, 'input_tokens', u.input_tokens, 'output_tokens', u.output_tokens)), '[]'::jsonb)
       from (
         select model,
                sum(coalesce(input_tokens, 0))::bigint as input_tokens,
                sum(coalesce(output_tokens, 0))::bigint as output_tokens
           from respostas
          where model is not null
          group by model
       ) u)
$$;

revoke all on function public.agent_dashboard_indicators(text, timestamptz, text, text) from public, anon;
grant execute on function public.agent_dashboard_indicators(text, timestamptz, text, text) to authenticated;
```

- [ ] **Step 7: Commit**

```bash
git add packages/core/src/agent-origem.ts packages/core/src/agent-client.ts packages/core/src/agent-request.ts packages/core/src/agent-request.test.ts packages/core/src/agent-conversations.ts packages/core/src/agent-conversations.test.ts packages/core/src/agent-server.ts packages/core/src/agent-prompt.ts supabase/migrations/20261226120000_agent_conversations_origem.sql
git commit -m "feat(agente): origem da conversa (página, widget no app, widget na MKX)" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 2: Origem no painel admin

**Files:**
- Modify: `apps/admin/lib/agent-dashboard.ts`, `apps/admin/app/(dashboard)/agente/page.tsx`
- Test: `apps/admin/lib/agent-dashboard.test.ts`

**Interfaces:**
- Consumes: coluna `origem` da view e parâmetro `p_origem` (Task 1).
- Produces: `ORIGEM_LABELS: Record<string, string>`; `DashboardFilters.origem: string | null`.

- [ ] **Step 1: Ajustar os testes**

```diff
--- a/apps/admin/lib/agent-dashboard.test.ts
+++ b/apps/admin/lib/agent-dashboard.test.ts
@@ -21,17 +21,19 @@ const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
 describe("parseFilters", () => {
   it("padrão: hoje, todos os modos, sem filtro de falha", () => {
-    expect(parseFilters({})).toEqual({ period: "hoje", mode: null, onlyFailures: false });
+    expect(parseFilters({})).toEqual({ period: "hoje", mode: null, origem: null, onlyFailures: false });
   });
   it("lê valores válidos", () => {
-    expect(parseFilters({ periodo: "7d", modo: "cliente", falhas: "1" })).toEqual({
+    expect(parseFilters({ periodo: "7d", modo: "cliente", origem: "widget-app", falhas: "1" })).toEqual({
       period: "7d",
       mode: "cliente",
+      origem: "widget-app",
       onlyFailures: true,
     });
   });
   it("valores inválidos caem no padrão", () => {
-    expect(parseFilters({ periodo: "ontem", modo: "admin", falhas: "sim" })).toEqual({
+    expect(parseFilters({ periodo: "ontem", modo: "admin", origem: "toString", falhas: "sim" })).toEqual({
       period: "hoje",
       mode: null,
+      origem: null,
       onlyFailures: false,
     });
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm --filter admin exec vitest run agent-dashboard`
Expected: FAIL em `parseFilters`.

- [ ] **Step 3: Implementar**

```diff
--- a/apps/admin/app/(dashboard)/agente/page.tsx
+++ b/apps/admin/app/(dashboard)/agente/page.tsx
@@ -6,4 +6,5 @@ import {
   AWAITING_WINDOW_MS,
   LIVE_WINDOW_MS,
+  ORIGEM_LABELS,
   TERMINAL_EVENT_KINDS,
   awaitingConversations,
@@ -22,5 +23,5 @@ import { formatUsd, totalCostUsd, type ModelUsage } from "@/lib/agent-pricing";
 import { LiveRefresh } from "./live-refresh";
 
-type SearchParams = { periodo?: string; modo?: string; falhas?: string };
+type SearchParams = { periodo?: string; modo?: string; origem?: string; falhas?: string };
 
 type SummaryRow = {
@@ -37,4 +38,5 @@ type SummaryRow = {
   order_number: number | string | null;
   order_status: string | null;
+  origem: string;
 };
 
@@ -49,5 +51,5 @@ type Indicators = {
 
 const SUMMARY_COLUMNS =
-  "id, started_as, buyer_id, empresa, created_at, updated_at, message_count, first_question, became_client, failure_count, order_number, order_status";
+  "id, started_as, buyer_id, empresa, created_at, updated_at, message_count, first_question, became_client, failure_count, order_number, order_status, origem";
 
 const BADGE: Record<Exclude<LiveBadge, null>, { label: string; className: string }> = {
@@ -82,4 +84,5 @@ async function AgenteContent({ searchParams }: { searchParams: Promise<SearchPar
     .limit(100);
   if (filters.mode) listQuery = listQuery.eq("started_as", filters.mode);
+  if (filters.origem) listQuery = listQuery.eq("origem", filters.origem);
   if (filters.onlyFailures) listQuery = listQuery.gt("failure_count", 0);
 
@@ -87,5 +90,10 @@ async function AgenteContent({ searchParams }: { searchParams: Promise<SearchPar
     listQuery,
     supabase
-      .rpc("agent_dashboard_indicators", { p_channel: AGENT_CHANNEL, p_since: since, p_mode: filters.mode })
+      .rpc("agent_dashboard_indicators", {
+        p_channel: AGENT_CHANNEL,
+        p_since: since,
+        p_mode: filters.mode,
+        p_origem: filters.origem,
+      })
       .single(),
     supabase
@@ -164,4 +172,12 @@ async function AgenteContent({ searchParams }: { searchParams: Promise<SearchPar
           <option value="cliente">Cliente</option>
         </select>
+        <select name="origem" defaultValue={filters.origem ?? ""} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
+          <option value="">Todas as origens</option>
+          {Object.entries(ORIGEM_LABELS).map(([value, label]) => (
+            <option key={value} value={value}>
+              {label}
+            </option>
+          ))}
+        </select>
         <label className="flex items-center gap-2 text-sm text-slate-600">
           <input type="checkbox" name="falhas" value="1" defaultChecked={filters.onlyFailures} />
@@ -211,4 +227,5 @@ async function AgenteContent({ searchParams }: { searchParams: Promise<SearchPar
               <th className="px-4 py-3">Quem</th>
               <th className="px-4 py-3">Modo</th>
+              <th className="px-4 py-3">Origem</th>
               <th className="px-4 py-3 text-right">Mensagens</th>
               <th className="px-4 py-3">Primeira pergunta</th>
@@ -240,4 +257,5 @@ async function AgenteContent({ searchParams }: { searchParams: Promise<SearchPar
                     {row.became_client && <span className="ml-1 text-xs text-emerald-700">(virou cliente)</span>}
                   </td>
+                  <td className="px-4 py-3 whitespace-nowrap">{ORIGEM_LABELS[row.origem] ?? row.origem}</td>
                   <td className="px-4 py-3 text-right">{row.message_count}</td>
                   <td className="max-w-xs truncate px-4 py-3 text-slate-600">{row.first_question ?? "—"}</td>
@@ -251,5 +269,5 @@ async function AgenteContent({ searchParams }: { searchParams: Promise<SearchPar
             {rows.length === 0 && !error && (
               <tr>
-                <td colSpan={9} className="px-4 py-6 text-center text-slate-400">
+                <td colSpan={10} className="px-4 py-6 text-center text-slate-400">
                   Nenhuma conversa no período.
                 </td>
--- a/apps/admin/lib/agent-dashboard.ts
+++ b/apps/admin/lib/agent-dashboard.ts
@@ -15,12 +15,20 @@ const DAY_MS = 24 * 60 * 60_000;
 export type Period = "hoje" | "7d" | "30d";
 export type ModeFilter = "visitante" | "cliente" | null;
-export type DashboardFilters = { period: Period; mode: ModeFilter; onlyFailures: boolean };
+export type DashboardFilters = { period: Period; mode: ModeFilter; origem: string | null; onlyFailures: boolean };
+
+// Valores de agent_conversations.origem.
+export const ORIGEM_LABELS: Record<string, string> = {
+  agente: "Página do agente",
+  "widget-app": "Widget no app",
+  "widget-mkx": "Widget na MKX",
+};
 
 const PERIODS: readonly Period[] = ["hoje", "7d", "30d"];
 
-export function parseFilters(params: { periodo?: string; modo?: string; falhas?: string }): DashboardFilters {
+export function parseFilters(params: { periodo?: string; modo?: string; origem?: string; falhas?: string }): DashboardFilters {
   const period = PERIODS.includes(params.periodo as Period) ? (params.periodo as Period) : "hoje";
   const mode = params.modo === "visitante" || params.modo === "cliente" ? params.modo : null;
-  return { period, mode, onlyFailures: params.falhas === "1" };
+  const origem = params.origem && Object.hasOwn(ORIGEM_LABELS, params.origem) ? params.origem : null;
+  return { period, mode, origem, onlyFailures: params.falhas === "1" };
 }
```

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm --filter admin exec vitest run agent-dashboard`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/admin/lib/agent-dashboard.ts apps/admin/lib/agent-dashboard.test.ts "apps/admin/app/(dashboard)/agente/page.tsx"
git commit -m "feat(admin): origem e filtro por origem nas conversas do agente" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 3: Chat em local comum

**Files:**
- Move de `apps/mypet/app/agente/` para `apps/mypet/app/_components/agente/`: `agent-chat.tsx`, `agent-chat.test.tsx`, `cart-panel.tsx`, `cart-panel.test.tsx`, `cart-sync.ts`, `cart-sync.test.ts`, `product-cards.tsx`, `use-sheet-dialog.ts`, `styles.ts`
- Create: `apps/mypet/app/_components/agente/use-is-mobile.ts`
- Modify: `apps/mypet/app/agente/{page,agent-shell,access-panel}.tsx`, `agent-shell.test.tsx`, `apps/mypet/lib/analytics.ts`

**Interfaces:**
- Consumes: `AgentOrigem` e `useAgentChat({ origem })` (Task 1).
- Produces: `AgentChat` com `origem?: AgentOrigem` e `headingLevel?: 1 | 2`; `CartPanel` com `origem?: OrigemPedido`; `useIsMobile(): boolean`; `OrigemPedido = "cotacao" | "agente" | "widget-app"`; `trackWidgetAberto(origem: "widget-app"): void`.

- [ ] **Step 1: Mover os arquivos**

```bash
mkdir -p apps/mypet/app/_components/agente
cd apps/mypet/app && for f in agent-chat.tsx agent-chat.test.tsx cart-panel.tsx cart-panel.test.tsx cart-sync.ts cart-sync.test.ts product-cards.tsx use-sheet-dialog.ts styles.ts; do git mv agente/$f _components/agente/$f; done
```

- [ ] **Step 2: Escrever os testes novos**

No fim de `_components/agente/agent-chat.test.tsx`; em `cart-panel.test.tsx` só mudam os caminhos:

```diff
--- a/apps/mypet/app/_components/agente/agent-chat.test.tsx
+++ b/apps/mypet/app/_components/agente/agent-chat.test.tsx
@@ -499,2 +499,21 @@ describe("AgentChat", () => {
   });
 });
+
+describe("AgentChat no widget", () => {
+  it("título em h2 e saudação em h3, para não repetir o h1 da página", () => {
+    renderChat("cliente", { headingLevel: 2 });
+    expect(screen.getByRole("heading", { level: 2, name: "Agente My Pet" })).toBeInTheDocument();
+    expect(screen.getByRole("heading", { level: 3 })).toBeInTheDocument();
+    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
+  });
+
+  it("na página do agente o título segue h1", () => {
+    renderChat("cliente");
+    expect(screen.getByRole("heading", { level: 1, name: "Agente My Pet" })).toBeInTheDocument();
+  });
+
+  it("passa a origem para a conversa", () => {
+    renderChat("cliente", { origem: "widget-app" });
+    expect(chat.lastArgs).toMatchObject({ origem: "widget-app" });
+  });
+});
--- a/apps/mypet/app/_components/agente/cart-panel.test.tsx
+++ b/apps/mypet/app/_components/agente/cart-panel.test.tsx
@@ -20,6 +20,6 @@ vi.mock("@mypet/core/components/cart-provider", () => ({
   }),
 }));
-vi.mock("../cotacao/actions", () => ({ finalizeQuote: (...a: unknown[]) => finalizeQuote(...a) }));
-vi.mock("../cotacao/whatsapp-order", () => ({
+vi.mock("../../cotacao/actions", () => ({ finalizeQuote: (...a: unknown[]) => finalizeQuote(...a) }));
+vi.mock("../../cotacao/whatsapp-order", () => ({
   buildOrderWhatsAppUrl: (...a: unknown[]) => buildOrderWhatsAppUrl(...(a as [])),
   hasWhatsAppNumber: () => hasWhatsAppNumber(),
--- a/apps/mypet/app/agente/agent-shell.test.tsx
+++ b/apps/mypet/app/agente/agent-shell.test.tsx
@@ -2,5 +2,5 @@ import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
 import { render, screen, fireEvent, act } from "@testing-library/react";
 
-vi.mock("./agent-chat", async () => {
+vi.mock("../_components/agente/agent-chat", async () => {
   const { useEffect } = await import("react");
   return {
@@ -21,5 +21,5 @@ vi.mock("./agent-chat", async () => {
   };
 });
-vi.mock("./cart-panel", () => ({
+vi.mock("../_components/agente/cart-panel", () => ({
   CartPanel: ({
     conversationId,
```

- [ ] **Step 3: Rodar e ver falhar**

Run: `pnpm --filter mypet exec vitest run app/_components/agente app/agente`
Expected: FAIL (caminhos antigos e propriedades inexistentes).

- [ ] **Step 4: Criar `use-is-mobile.ts`**

```ts
import { useEffect, useState } from "react";

// SSR-safe: false até montar no navegador
export function useIsMobile() {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(max-width: 900px)");
    const update = () => setIsMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return isMobile;
}
```

- [ ] **Step 5: Ajustar os arquivos**

```diff
--- a/apps/mypet/app/_components/agente/agent-chat.tsx
+++ b/apps/mypet/app/_components/agente/agent-chat.tsx
@@ -14,4 +14,5 @@ import {
   type AgentLead,
   type AgentMessage,
+  type AgentOrigem,
   type AgentProduct,
   type StoredConversation,
@@ -31,4 +32,8 @@ type AgentChatProps = {
   // nome de exibição do cliente logado (cadastro: nome, senão empresa)
   displayName?: string | null;
+  // onde o chat está: só medição
+  origem?: AgentOrigem;
+  // 1 na página do agente; 2 no widget, que abre em páginas que já têm h1
+  headingLevel?: 1 | 2;
 };
 
@@ -84,5 +89,5 @@ export function AgentChat(props: AgentChatProps) {
     return (
       <section className="ag-chat" aria-labelledby="ag-chat-title" aria-busy="true">
-        <ChatHead />
+        <ChatHead level={props.headingLevel} />
       </section>
     );
@@ -91,5 +96,6 @@ export function AgentChat(props: AgentChatProps) {
 }
 
-function ChatHead() {
+function ChatHead({ level = 1 }: { level?: 1 | 2 }) {
+  const Title = level === 1 ? "h1" : "h2";
   return (
     <header className="ag-chat-head">
@@ -97,5 +103,7 @@ function ChatHead() {
         ✦
       </span>
-      <h1 id="ag-chat-title">Agente My Pet</h1>
+      <Title id="ag-chat-title" className="ag-chat-title">
+        Agente My Pet
+      </Title>
     </header>
   );
@@ -113,4 +121,6 @@ function AgentChatSession({
   onConversationChange,
   displayName,
+  origem = "agente",
+  headingLevel = 1,
 }: AgentChatProps & {
   conversation: StoredConversation;
@@ -138,4 +148,5 @@ function AgentChatSession({
     getCart: () => cart.items.map((item) => ({ id: item.id, name: item.name, qty: item.qty, unitPrice: item.unitPrice ?? null })),
     getLead: () => (isVisitor ? leadRef.current : null),
+    origem,
     onConversationReset: onReset,
     // só mensagens novas do agente passam por aqui: as restauradas da sessão não são reaplicadas
@@ -207,4 +218,5 @@ function AgentChatSession({
   }, [messages, busy, nomeAnswer, completedLead, needsLead]);
 
+  const Greeting = headingLevel === 1 ? "h2" : "h3";
   const intents = mode === "cliente" ? CLIENT_INTENTS : VISITOR_INTENTS;
   const greetingName = isVisitor ? (completedLead ?? lead)?.nome : displayName;
@@ -231,5 +243,5 @@ function AgentChatSession({
   return (
     <section className="ag-chat" aria-labelledby="ag-chat-title">
-      <ChatHead />
+      <ChatHead level={headingLevel} />
       <div
         ref={logRef}
@@ -245,5 +257,5 @@ function AgentChatSession({
         {showWelcome ? (
           <div className="ag-welcome">
-            <h2>{greeting}</h2>
+            <Greeting className="ag-welcome-title">{greeting}</Greeting>
             <p>
               {mode === "cliente"
--- a/apps/mypet/app/_components/agente/cart-panel.tsx
+++ b/apps/mypet/app/_components/agente/cart-panel.tsx
@@ -4,7 +4,7 @@ import { useEffect, useRef, useState, type RefObject } from "react";
 import { formatBRL } from "@mypet/core/catalog-utils";
 import { useCart } from "@mypet/core/components/cart-provider";
-import { finalizeQuote } from "../cotacao/actions";
-import { buildOrderWhatsAppUrl, hasWhatsAppNumber } from "../cotacao/whatsapp-order";
-import { trackPedidoEnviado } from "@/lib/analytics";
+import { finalizeQuote } from "../../cotacao/actions";
+import { buildOrderWhatsAppUrl, hasWhatsAppNumber } from "../../cotacao/whatsapp-order";
+import { trackPedidoEnviado, type OrigemPedido } from "@/lib/analytics";
 
 const SEND_FAILED = "Não foi possível enviar seu pedido agora. Tente novamente em instantes.";
@@ -22,7 +22,9 @@ export function CartPanel({
   conversationId,
   headingRef,
+  origem = "agente",
 }: {
   conversationId: string | null;
   headingRef?: RefObject<HTMLHeadingElement | null>;
+  origem?: OrigemPedido;
 }) {
   const { cart, updateQty, removeItem, clear } = useCart();
@@ -66,5 +68,5 @@ export function CartPanel({
     }
     const url = buildOrderWhatsAppUrl(result.buyer, result.pedido);
-    trackPedidoEnviado(result.pedido, "agente");
+    trackPedidoEnviado(result.pedido, origem);
     if (url) window.open(url, "_blank");
     clear();
--- a/apps/mypet/app/_components/agente/styles.ts
+++ b/apps/mypet/app/_components/agente/styles.ts
@@ -7,9 +7,9 @@ export const AGENT_STYLES = `
   .ag-chat { background: #fff; border: 1px solid var(--pa-line); border-radius: var(--pa-r-card); display: flex; flex-direction: column; height: calc(100vh - var(--hub-h, 68px) - 96px); min-height: 520px; overflow: hidden; }
   .ag-chat-head { display: flex; align-items: center; gap: 10px; padding: 16px 20px; border-bottom: 1px solid var(--pa-line); }
-  .ag-chat-head h1 { margin: 0; font-family: var(--pa-geist); font-weight: 700; font-size: 17px; color: var(--pa-navy); }
+  .ag-chat-title { margin: 0; font-family: var(--pa-geist); font-weight: 700; font-size: 17px; color: var(--pa-navy); }
   .ag-spark { display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 10px; background: var(--pa-navy); color: #fff; font-size: 16px; }
   .ag-log { flex: 1; overflow-y: auto; padding: 20px; display: flex; flex-direction: column; gap: 12px; }
 
-  .ag-welcome h2 { margin: 8px 0 6px; font-family: var(--pa-geist); font-weight: 700; font-size: 22px; color: var(--pa-ink); }
+  .ag-welcome-title { margin: 8px 0 6px; font-family: var(--pa-geist); font-weight: 700; font-size: 22px; color: var(--pa-ink); }
   .ag-welcome > p { margin: 0 0 16px; color: var(--pa-muted); font-size: 14px; line-height: 1.5; }
   .ag-intents { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
--- a/apps/mypet/app/agente/access-panel.tsx
+++ b/apps/mypet/app/agente/access-panel.tsx
@@ -1,5 +1,5 @@
 import type { RefObject } from "react";
 import { AccessForm } from "../_components/pre-access/access-form";
-import { useSheetDialog } from "./use-sheet-dialog";
+import { useSheetDialog } from "../_components/agente/use-sheet-dialog";
 
 export function AccessPanel({
--- a/apps/mypet/app/agente/agent-shell.tsx
+++ b/apps/mypet/app/agente/agent-shell.tsx
@@ -4,25 +4,12 @@ import { useCallback, useEffect, useRef, useState, type RefObject } from "react"
 import { formatBRL } from "@mypet/core/catalog-utils";
 import { useCart } from "@mypet/core/components/cart-provider";
-import { AgentChat, type AgentPageMode } from "./agent-chat";
+import { AgentChat, type AgentPageMode } from "../_components/agente/agent-chat";
+import { CartPanel } from "../_components/agente/cart-panel";
+import { useIsMobile } from "../_components/agente/use-is-mobile";
+import { useSheetDialog } from "../_components/agente/use-sheet-dialog";
 import { AccessPanel } from "./access-panel";
-import { CartPanel } from "./cart-panel";
-import { useSheetDialog } from "./use-sheet-dialog";
 import { HubNav } from "../_components/hub/hub-nav";
 import { VISITANTE } from "../_components/hub/doors";
 
-// SSR-safe: false até montar no navegador
-function useIsMobile() {
-  const [isMobile, setIsMobile] = useState(false);
-  useEffect(() => {
-    if (typeof window.matchMedia !== "function") return;
-    const query = window.matchMedia("(max-width: 900px)");
-    const update = () => setIsMobile(query.matches);
-    update();
-    query.addEventListener("change", update);
-    return () => query.removeEventListener("change", update);
-  }, []);
-  return isMobile;
-}
-
 // Barra fixa do celular (modo cliente) com o resumo do pedido; abre o painel "Seu pedido".
 function CartBar({
--- a/apps/mypet/app/agente/page.tsx
+++ b/apps/mypet/app/agente/page.tsx
@@ -6,5 +6,5 @@ import { requireBuyer } from "@/lib/require-buyer";
 import { LANDING_STYLES } from "../_components/pre-access/styles";
 import { viewerFromBuyer } from "../_components/hub/doors";
-import { AGENT_STYLES } from "./styles";
+import { AGENT_STYLES } from "../_components/agente/styles";
 import { AgentShell } from "./agent-shell";
 import { initialQuestionFrom } from "./agent-params";
--- a/apps/mypet/lib/analytics.ts
+++ b/apps/mypet/lib/analytics.ts
@@ -14,7 +14,9 @@ type PedidoEnviado = {
 };
 
+export type OrigemPedido = "cotacao" | "agente" | "widget-app";
+
 // Pedido gravado e WhatsApp aberto: é a conversão do site. generate_lead é evento
 // recomendado do GA4; marcar como evento-chave no painel. Sem gtag (dev/preview) não faz nada.
-export function trackPedidoEnviado(pedido: PedidoEnviado, origem: "cotacao" | "agente") {
+export function trackPedidoEnviado(pedido: PedidoEnviado, origem: OrigemPedido) {
   window.gtag?.("event", "generate_lead", {
     currency: "BRL",
@@ -25,2 +27,6 @@ export function trackPedidoEnviado(pedido: PedidoEnviado, origem: "cotacao" | "a
   });
 }
+
+export function trackWidgetAberto(origem: "widget-app") {
+  window.gtag?.("event", "agente_widget_aberto", { origem });
+}
```

- [ ] **Step 6: Rodar e ver passar**

Run: `pnpm --filter mypet exec vitest run app/_components/agente app/agente`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/mypet/app/agente apps/mypet/app/_components/agente apps/mypet/lib/analytics.ts
git commit -m "refactor(agente): chat e pedido em local comum, com origem e nível de título" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 4: Sessão, botão e painel

**Files:**
- Create: `apps/mypet/app/api/agente/sessao/route.ts`, `route.test.ts`; `apps/mypet/app/_components/agente/widget-styles.ts`, `agent-widget-panel.tsx`, `agent-widget-panel.test.tsx`, `agent-launcher.tsx`, `agent-launcher.test.tsx`
- Modify: `apps/mypet/app/layout.tsx`, `apps/mypet/app/_components/pre-access/styles.ts`, `apps/mypet/app/_components/pop/styles.ts`, `apps/mypet/app/_components/vitrine/vitrine-styles.ts`, `apps/mypet/app/pedido-rapido/pedido-rapido-table.tsx`, `ARCHITECTURE.md`

**Interfaces:**
- Consumes: `AgentChat`, `CartPanel`, `useIsMobile`, `trackWidgetAberto` (Task 3).
- Produces: `GET /api/agente/sessao` → `AgenteSessao = { mode: "visitante" | "cliente"; displayName: string | null; disabled: boolean }`; `<AgentLauncher />`; `mostraBotao(pathname: string): boolean`; `PA_TOKENS: string`; variável CSS `--agw-barra`.

- [ ] **Step 1: Teste da sessão** (`route.test.ts`)

```ts
import { afterEach, describe, expect, it, vi } from "vitest";

const requireBuyer = vi.hoisted(() => vi.fn());
vi.mock("@/lib/require-buyer", () => ({ requireBuyer }));

import { GET } from "./route";

afterEach(() => vi.unstubAllEnvs());

describe("GET /api/agente/sessao", () => {
  it("visitante, sem cache", async () => {
    requireBuyer.mockResolvedValue(null);
    const res = await GET();
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ mode: "visitante", displayName: null, disabled: false });
  });

  it("cliente: só o nome de exibição, sem CNPJ nem WhatsApp", async () => {
    requireBuyer.mockResolvedValue({ id: "b1", nome: "Ana", empresa: "Pet X", cnpj: "1", whatsapp: "2" });
    expect(await (await GET()).json()).toEqual({ mode: "cliente", displayName: "Ana", disabled: false });
  });

  it("avisa quando o atendimento está desligado", async () => {
    vi.stubEnv("AI_ASSISTANTS_DISABLED", "true");
    requireBuyer.mockResolvedValue(null);
    expect(await (await GET()).json()).toMatchObject({ disabled: true });
  });
});
```

- [ ] **Step 2: Teste do painel** (`agent-widget-panel.test.tsx`)

```tsx
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const chat = vi.hoisted(() => ({ props: null as Record<string, unknown> | null }));
vi.mock("./agent-chat", async () => {
  const { useEffect } = await import("react");
  return {
    AgentChat: (props: { onConversationChange?: (id: string) => void; onLockedIntent: (r: string) => void }) => {
      chat.props = props as unknown as Record<string, unknown>;
      const { onConversationChange } = props;
      useEffect(() => onConversationChange?.("conv-1"), [onConversationChange]);
      return (
        <button type="button" onClick={() => props.onLockedIntent("motivo")}>
          cadeado
        </button>
      );
    },
  };
});
vi.mock("./cart-panel", () => ({
  CartPanel: ({ conversationId, origem }: { conversationId: string | null; origem: string }) => (
    <p>
      pedido {conversationId} {origem}
    </p>
  ),
}));
vi.mock("@mypet/core/components/cart-provider", () => ({
  useCart: () => ({ cart: { items: [{ id: "p1", qty: 2 }, { id: "p2", qty: 1 }] } }),
}));
const goTo = vi.hoisted(() => vi.fn());
vi.mock("../../agente/navigate", () => ({ goTo }));

import { AgentWidgetPanel } from "./agent-widget-panel";

function sessao(value: unknown, ok = true) {
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok, status: ok ? 200 : 500, json: async () => value })));
}
function celular(matches: boolean) {
  vi.stubGlobal("matchMedia", () => ({ matches, addEventListener: () => {}, removeEventListener: () => {} }));
}

beforeEach(() => {
  chat.props = null;
  goTo.mockClear();
  celular(false);
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.style.overflow = "";
});

describe("AgentWidgetPanel", () => {
  it("cliente: conversa com origem do widget e pedido no mesmo painel", async () => {
    sessao({ mode: "cliente", displayName: "Ana", disabled: false });
    render(<AgentWidgetPanel open onClose={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: "Seu pedido (3)" }));
    expect(chat.props).toMatchObject({ mode: "cliente", displayName: "Ana", origem: "widget-app", headingLevel: 2 });
    expect(screen.getByText("pedido conv-1 widget-app")).toBeVisible();
    expect(screen.getByText("cadeado")).not.toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "‹ Voltar à conversa" }));
    expect(screen.getByText("cadeado")).toBeVisible();
  });

  it("visitante: sem pedido; cadeado leva ao cadastro e volta para o agente", async () => {
    sessao({ mode: "visitante", displayName: null, disabled: false });
    render(<AgentWidgetPanel open onClose={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: "cadeado" }));
    expect(goTo).toHaveBeenCalledWith("/cadastro?next=%2Fagente");
    expect(screen.queryByRole("button", { name: /Seu pedido/ })).toBeNull();
  });

  it("falha na sessão: abre como visitante", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    sessao(null, false);
    render(<AgentWidgetPanel open onClose={vi.fn()} />);
    await screen.findByRole("button", { name: "cadeado" });
    expect(chat.props).toMatchObject({ mode: "visitante" });
  });

  it("atendimento desligado: avisa e não mostra o chat", async () => {
    sessao({ mode: "cliente", displayName: null, disabled: true });
    render(<AgentWidgetPanel open onClose={vi.fn()} />);
    expect(await screen.findByText(/indisponível no momento/)).toBeInTheDocument();
    expect(chat.props).toBeNull();
    expect(screen.queryByRole("button", { name: /Seu pedido/ })).toBeNull();
  });

  it("recebe o foco ao abrir e fecha com Esc", async () => {
    sessao({ mode: "visitante", displayName: null, disabled: false });
    const onClose = vi.fn();
    render(<AgentWidgetPanel open onClose={onClose} />);
    await screen.findByText("cadeado");
    expect(screen.getByRole("dialog", { name: "Atendimento My Pet" })).toHaveFocus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("no celular é modal: o resto da página fica inerte até fechar", async () => {
    celular(true);
    sessao({ mode: "visitante", displayName: null, disabled: false });
    const pagina = document.body.appendChild(document.createElement("main"));
    const view = render(<AgentWidgetPanel open onClose={vi.fn()} />);
    await screen.findByText("cadeado");
    expect(screen.getByRole("dialog")).toHaveAttribute("aria-modal", "true");
    expect(pagina.inert).toBe(true);
    expect(document.body.style.overflow).toBe("hidden");
    view.rerender(<AgentWidgetPanel open={false} onClose={vi.fn()} />);
    expect(pagina.inert).toBe(false);
    expect(document.body.style.overflow).toBe("");
    pagina.remove();
  });
});
```

- [ ] **Step 3: Teste do botão** (`agent-launcher.test.tsx`)

```tsx
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const nav = vi.hoisted(() => ({ pathname: "/" }));
const painel = vi.hoisted(() => ({ carregou: 0, falha: false }));
const track = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));
vi.mock("@/lib/analytics", () => ({ trackWidgetAberto: track }));
vi.mock("./agent-widget-panel", () => ({
  get AgentWidgetPanel() {
    painel.carregou += 1;
    if (painel.falha) throw new Error("rede");
    return ({ open, onClose }: { open: boolean; onClose: () => void }) => (
      <div role="dialog" aria-label="painel" hidden={!open}>
        <button type="button" onClick={onClose}>
          fechar
        </button>
      </div>
    );
  },
}));

import { AgentLauncher, mostraBotao } from "./agent-launcher";

beforeEach(() => {
  nav.pathname = "/";
  painel.carregou = 0;
  painel.falha = false;
  track.mockClear();
});

const botao = () => screen.getByRole("button", { name: "Tire sua dúvida" });

describe("mostraBotao", () => {
  it.each(["/", "/pedido-rapido", "/produtos/abc", "/fabrica", "/central-de-ajuda/a/x", "/agentes"])("aparece em %s", (rota) => {
    expect(mostraBotao(rota)).toBe(true);
  });
  it.each(["/agente", "/agente/embed", "/cadastro", "/entrar", "/completar-cadastro"])("não aparece em %s", (rota) => {
    expect(mostraBotao(rota)).toBe(false);
  });
});

describe("AgentLauncher", () => {
  it("só carrega o painel no clique e mede a abertura", async () => {
    render(<AgentLauncher />);
    expect(painel.carregou).toBe(0);
    fireEvent.click(botao());
    expect(await screen.findByRole("dialog", { name: "painel" })).toBeVisible();
    expect(track).toHaveBeenCalledExactlyOnceWith("widget-app");
  });

  it("ao fechar, mantém o painel montado e devolve o foco ao botão", async () => {
    render(<AgentLauncher />);
    fireEvent.click(botao());
    fireEvent.click(await screen.findByRole("button", { name: "fechar" }));
    expect(botao()).toHaveFocus();
    expect(screen.getByRole("dialog", { hidden: true })).not.toBeVisible();
  });

  it("falha ao carregar: avisa com link para a página do agente", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    painel.falha = true;
    render(<AgentLauncher />);
    fireEvent.click(botao());
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Abrir a página do agente" })).toHaveAttribute("href", "/agente");
    expect(track).not.toHaveBeenCalled();
  });

  it("não renderiza nada na página do agente", () => {
    nav.pathname = "/agente";
    const { container } = render(<AgentLauncher />);
    expect(container).toBeEmptyDOMElement();
  });
});
```

- [ ] **Step 4: Rodar e ver falhar**

Run: `pnpm --filter mypet exec vitest run app/api/agente/sessao agent-launcher agent-widget-panel`
Expected: FAIL (arquivos inexistentes).

- [ ] **Step 5: Criar `route.ts` da sessão**

```ts
import { requireBuyer } from "@/lib/require-buyer";
import { viewerFromBuyer } from "../../../_components/hub/doors";

// Quem está no navegador, para o widget montar a tela. Só apresentação: o modo
// real é decidido pelo servidor em cada pergunta (/api/agente).
export type AgenteSessao = { mode: "visitante" | "cliente"; displayName: string | null; disabled: boolean };

export async function GET(): Promise<Response> {
  const viewer = viewerFromBuyer(await requireBuyer());
  const sessao: AgenteSessao = {
    mode: viewer.kind,
    displayName: viewer.kind === "cliente" ? viewer.displayName : null,
    disabled: process.env.AI_ASSISTANTS_DISABLED === "true",
  };
  return Response.json(sessao, { headers: { "Cache-Control": "no-store" } });
}
```

- [ ] **Step 6: Criar os estilos do widget** (`widget-styles.ts`)

```ts
import { PA_TOKENS } from "../pre-access/styles";

// Estilo do widget de atendimento. As cores ficam no .agw porque a maioria das
// páginas não carrega LANDING_STYLES. --agw-barra: altura da barra fixa da
// página, definida pelo CSS da própria barra; sem barra, zero.
export const LAUNCHER_STYLES = `
  .agw { ${PA_TOKENS} }
  .agw-btn { position: fixed; right: 16px; bottom: calc(16px + var(--agw-barra, 0px) + env(safe-area-inset-bottom, 0px)); z-index: 45; display: inline-flex; align-items: center; gap: 8px; min-height: 48px; padding: 0 18px; border: 0; border-radius: var(--pa-r-pill); background: var(--pa-navy); color: #fff; font-family: var(--pa-geist); font-size: 15px; font-weight: 600; box-shadow: 0 8px 24px rgba(15,31,69,.3); cursor: pointer; }
  .agw-btn[hidden] { display: none; }
  .agw-btn:hover { background: var(--pa-navy-dark); }
  .agw-btn:focus-visible { outline: 3px solid var(--pa-green); outline-offset: 2px; }
  .agw-aviso { position: fixed; right: 16px; bottom: calc(76px + var(--agw-barra, 0px)); z-index: 45; max-width: 300px; margin: 0; padding: 12px 14px; border: 1px solid var(--pa-line); border-radius: 12px; background: #fff; color: var(--pa-ink); font-family: var(--pa-geist); font-size: 14px; line-height: 1.5; }
  .agw-aviso a { color: var(--pa-green-dark); font-weight: 600; }
`;

export const PANEL_STYLES = `
  .agw-panel { position: fixed; right: 16px; bottom: 16px; z-index: 1000; display: flex; flex-direction: column; width: 400px; height: min(680px, calc(100dvh - 32px)); overflow: hidden; border: 1px solid var(--pa-line); border-radius: var(--pa-r-card); background: #fff; color: var(--pa-ink); font-family: var(--pa-geist); box-shadow: 0 20px 60px rgba(15,31,69,.3); animation: agw-abre .18s ease-out; }
  .agw-panel[hidden], .agw-view[hidden] { display: none; }
  .agw-panel:focus { outline: none; }
  @keyframes agw-abre { from { opacity: 0; transform: translateY(12px); } }
  .agw-top { display: flex; align-items: center; justify-content: flex-end; gap: 8px; padding: 8px 8px 8px 12px; background: var(--pa-navy); color: #fff; }
  .agw-top button { min-height: 40px; border: 0; border-radius: 10px; background: transparent; color: #fff; font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; }
  .agw-top button:hover { background: rgba(255,255,255,.14); }
  .agw-top button:focus-visible { outline: 2px solid #fff; outline-offset: -2px; }
  .agw-pedido-btn { padding: 0 12px; margin-right: auto; }
  .agw-fechar { width: 40px; font-size: 22px !important; }
  .agw-view { flex: 1; min-height: 0; overflow-y: auto; }
  .agw-view--chat { overflow: hidden; }
  .agw-msg { margin: 0; padding: 24px 20px; font-size: 15px; line-height: 1.55; }
  .agw-msg a { color: var(--pa-green-dark); font-weight: 600; }
  .agw .ag-chat { height: 100%; min-height: 0; border: 0; border-radius: 0; }
  .agw .ag-cart { position: static; border: 0; }
  .agw .ag-cart-items { max-height: none; overflow: visible; }
  @media (max-width: 900px) {
    .agw-panel { inset: 0; width: auto; height: 100dvh; border: 0; border-radius: 0; padding-bottom: env(safe-area-inset-bottom, 0px); }
  }
  @media (prefers-reduced-motion: reduce) { .agw-panel { animation: none; } }
`;
```

- [ ] **Step 7: Criar o painel** (`agent-widget-panel.tsx`)

```tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useCart } from "@mypet/core/components/cart-provider";
import type { AgenteSessao } from "../../api/agente/sessao/route";
import { goTo } from "../../agente/navigate";
import { cadastroHref } from "../hub/doors";
import { AgentChat } from "./agent-chat";
import { CartPanel } from "./cart-panel";
import { AGENT_STYLES } from "./styles";
import { useIsMobile } from "./use-is-mobile";
import { PANEL_STYLES } from "./widget-styles";

export type AgentWidgetPanelProps = { open: boolean; onClose: () => void };

const VISITANTE: AgenteSessao = { mode: "visitante", displayName: null, disabled: false };

async function buscarSessao(): Promise<AgenteSessao> {
  try {
    const res = await fetch("/api/agente/sessao", { cache: "no-store" });
    if (!res.ok) throw new Error(`status ${res.status}`);
    return (await res.json()) as AgenteSessao;
  } catch (error) {
    console.error("[agente-widget] falha ao ler a sessão:", error);
    return VISITANTE;
  }
}

const irParaCadastro = () => goTo(cadastroHref("/agente"));
const nada = () => {};

export function AgentWidgetPanel({ open, onClose }: AgentWidgetPanelProps) {
  const { cart } = useCart();
  const [sessao, setSessao] = useState<AgenteSessao | null>(null);
  const [view, setView] = useState<"chat" | "pedido">("chat");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const isMobile = useIsMobile();
  const panelRef = useRef<HTMLDivElement>(null);
  const cartHeadingRef = useRef<HTMLHeadingElement>(null);
  const modal = open && isMobile;

  useEffect(() => {
    let active = true;
    void buscarSessao().then((value) => {
      if (active) setSessao(value);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  // Em tela cheia o resto da página fica inerte: o foco não sai do painel.
  useEffect(() => {
    if (!modal) return;
    const outros = [...document.body.children].filter(
      (el): el is HTMLElement => el instanceof HTMLElement && !el.contains(panelRef.current) && !el.inert,
    );
    const overflow = document.body.style.overflow;
    for (const el of outros) el.inert = true;
    document.body.style.overflow = "hidden";
    return () => {
      for (const el of outros) el.inert = false;
      document.body.style.overflow = overflow;
    };
  }, [modal]);

  useEffect(() => {
    if (view === "pedido") cartHeadingRef.current?.focus();
  }, [view]);

  const handleConversation = useCallback((id: string) => setConversationId(id), []);
  const isCliente = sessao?.mode === "cliente";
  const itens = cart.items.reduce((sum, item) => sum + item.qty, 0);

  return (
    <div
      ref={panelRef}
      className="agw-panel"
      role="dialog"
      aria-label="Atendimento My Pet"
      aria-modal={modal || undefined}
      tabIndex={-1}
      hidden={!open}
    >
      <style>{AGENT_STYLES + PANEL_STYLES}</style>
      <div className="agw-top">
        {isCliente && !sessao.disabled && (
          <button type="button" className="agw-pedido-btn" onClick={() => setView(view === "chat" ? "pedido" : "chat")}>
            {view === "chat" ? `Seu pedido (${itens})` : "‹ Voltar à conversa"}
          </button>
        )}
        <button type="button" className="agw-fechar" aria-label="Fechar atendimento" onClick={onClose}>
          <span aria-hidden>×</span>
        </button>
      </div>

      {!sessao ? (
        <p className="agw-msg" role="status">
          Carregando…
        </p>
      ) : sessao.disabled ? (
        <p className="agw-msg" role="status">
          O atendimento está indisponível no momento. Veja a <a href="/central-de-ajuda">Central de Ajuda</a>.
        </p>
      ) : (
        <>
          <div className="agw-view agw-view--chat" hidden={view !== "chat"}>
            <AgentChat
              mode={sessao.mode}
              displayName={sessao.displayName}
              initialQuestion={null}
              onInitialQuestionUsed={nada}
              onLockedIntent={irParaCadastro}
              onConversationChange={handleConversation}
              origem="widget-app"
              headingLevel={2}
            />
          </div>
          {isCliente && (
            <div className="agw-view" hidden={view !== "pedido"}>
              <CartPanel conversationId={conversationId} headingRef={cartHeadingRef} origem="widget-app" />
            </div>
          )}
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 8: Criar o botão** (`agent-launcher.tsx`)

```tsx
"use client";

import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import { usePathname } from "next/navigation";
import { trackWidgetAberto } from "@/lib/analytics";
import type { AgentWidgetPanelProps } from "./agent-widget-panel";
import { LAUNCHER_STYLES } from "./widget-styles";

// Páginas em que o botão atrapalharia: a do próprio agente e as de acesso.
const SEM_BOTAO = ["/agente", "/cadastro", "/entrar", "/completar-cadastro"];

export function mostraBotao(pathname: string): boolean {
  return !SEM_BOTAO.some((rota) => pathname === rota || pathname.startsWith(`${rota}/`));
}

export function AgentLauncher() {
  const pathname = usePathname();
  return mostraBotao(pathname) ? <Launcher /> : null;
}

function Launcher() {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  // O chat só é baixado no primeiro clique.
  const [Panel, setPanel] = useState<ComponentType<AgentWidgetPanelProps> | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (wasOpen.current && !open) buttonRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  const handleClose = useCallback(() => setOpen(false), []);

  async function handleOpen() {
    setFailed(false);
    try {
      if (!Panel) {
        const { AgentWidgetPanel } = await import("./agent-widget-panel");
        setPanel(() => AgentWidgetPanel);
      }
      setOpen(true);
      trackWidgetAberto("widget-app");
    } catch (error) {
      console.error("[agente-widget] falha ao carregar o painel:", error);
      setFailed(true);
    }
  }

  return (
    <div className="agw" data-agente-widget>
      <style>{LAUNCHER_STYLES}</style>
      {failed && (
        <p className="agw-aviso" role="alert">
          Não foi possível abrir o atendimento aqui. <a href="/agente">Abrir a página do agente</a>
        </p>
      )}
      <button type="button" className="agw-btn" ref={buttonRef} hidden={open} aria-haspopup="dialog" onClick={handleOpen}>
        <span aria-hidden>✦</span> Tire sua dúvida
      </button>
      {/* continua montado ao fechar: a resposta em andamento não se perde */}
      {Panel && <Panel open={open} onClose={handleClose} />}
    </div>
  );
}
```

- [ ] **Step 9: Ligar no layout, separar as cores e informar a altura das barras**

```diff
--- a/apps/mypet/app/_components/pop/styles.ts
+++ b/apps/mypet/app/_components/pop/styles.ts
@@ -161,4 +161,6 @@ export const POP_STYLES = `
     .cp-card-rank { font-size: 17px; }
     .cp-hero-actions .cp-btn { width: 100%; }
+    /* altura da barra, para o botão de atendimento ficar acima dela */
+    :root:has(.cp-sticky) { --agw-barra: 76px; }
     .cp-sticky { display: block; position: fixed; left: 0; right: 0; bottom: 0; z-index: 40; padding: 10px 16px calc(10px + env(safe-area-inset-bottom, 0px)); background: rgba(255,255,255,.96); border-top: 1px solid var(--cp-line); backdrop-filter: blur(8px); }
     .cp-sticky .cp-btn { width: 100%; box-shadow: none; }
--- a/apps/mypet/app/_components/pre-access/styles.ts
+++ b/apps/mypet/app/_components/pre-access/styles.ts
@@ -1,8 +1,5 @@
-// Estilo da landing pública de pré-acesso (canal mypetbrasil). Um único bloco
-// <style>, renderizado uma vez em page.tsx. Paleta: navy âncora + verde como
-// único acento. Fonte Geist (layout.tsx, next/font: --font-geist /
-// --font-geist-mono). Sem dependência de estilo nova.
-export const LANDING_STYLES = `
-  :root {
+// Cores, raios e fontes: usados aqui no :root e, no widget de atendimento, só
+// dentro dele.
+export const PA_TOKENS = `
     --pa-navy: #1A3472; --pa-navy-dark: #0F1F45; --pa-navy-soft: #EDF0F8;
     --pa-green: #00A651; --pa-green-dark: #068A47; --pa-green-soft: #E3F5EC;
@@ -12,4 +9,13 @@ export const LANDING_STYLES = `
     --pa-geist: var(--font-geist), system-ui, sans-serif;
     --pa-mono: var(--font-geist-mono), ui-monospace, monospace;
+`;
+
+// Estilo da landing pública de pré-acesso (canal mypetbrasil). Um único bloco
+// <style>, renderizado uma vez em page.tsx. Paleta: navy âncora + verde como
+// único acento. Fonte Geist (layout.tsx, next/font: --font-geist /
+// --font-geist-mono). Sem dependência de estilo nova.
+export const LANDING_STYLES = `
+  :root {
+    ${PA_TOKENS}
   }
   * { box-sizing: border-box; }
--- a/apps/mypet/app/_components/vitrine/vitrine-styles.ts
+++ b/apps/mypet/app/_components/vitrine/vitrine-styles.ts
@@ -92,4 +92,6 @@ export const VITRINE_STYLES = `
         }
 
+        /* altura da barra, para o botão de atendimento ficar acima dela */
+        :root:has(.vt-cartbar) { --agw-barra: 72px; }
         .vt-cartbar { position: sticky; bottom: 0; z-index: 20; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 16px; border-top: 1px solid; }
         .vt-cartbar-info { display: grid; font-size: 14px; font-weight: 700; }
--- a/apps/mypet/app/layout.tsx
+++ b/apps/mypet/app/layout.tsx
@@ -1,2 +1,3 @@
+import { Suspense } from "react";
 import type { Metadata } from "next";
 import { Geist, Geist_Mono } from "next/font/google";
@@ -6,4 +7,5 @@ import { CartProvider } from "@mypet/core/components/cart-provider";
 import { organizationJsonLd, jsonLdScript } from "@mypet/core/seo";
 import { clientConfig } from "@/client.config";
+import { AgentLauncher } from "./_components/agente/agent-launcher";
 import { GoogleAnalytics } from "./google-analytics";
 import "./globals.css";
@@ -44,5 +46,11 @@ export default function RootLayout({
         />
         <ClientConfigProvider config={clientConfig}>
-          <CartProvider>{children}</CartProvider>
+          <CartProvider>
+            {children}
+            {/* Suspense: usePathname suspende nas rotas com parâmetro */}
+            <Suspense fallback={null}>
+              <AgentLauncher />
+            </Suspense>
+          </CartProvider>
         </ClientConfigProvider>
         <Analytics />
--- a/apps/mypet/app/pedido-rapido/pedido-rapido-table.tsx
+++ b/apps/mypet/app/pedido-rapido/pedido-rapido-table.tsx
@@ -304,4 +304,6 @@ function tableStyles(P: Palette) {
     .pr-page-btn:disabled { opacity: .4; cursor: default; }
 
+    /* altura da barra, para o botão de atendimento ficar acima dela */
+    :root:has(.pr-cartbar) { --agw-barra: 72px; }
     .pr-cartbar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 50; padding-bottom: env(safe-area-inset-bottom); box-shadow: 0 -8px 24px rgba(15,31,69,.18); }
     .pr-cartbar-inner { max-width: 1100px; margin: 0 auto; padding: 12px 24px; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
```

- [ ] **Step 10: Rodar e ver passar**

Run: `pnpm --filter mypet exec vitest run app/api/agente app/_components/agente app/_components/pre-access app/agente`
Expected: PASS.

- [ ] **Step 11: Documentar**

Em `ARCHITECTURE.md`, antes do parágrafo que começa com "`/api/assistant` e `/api/agente` são públicos", acrescentar:

```md
O mesmo chat abre em um widget nas demais páginas React do mypet
(`apps/mypet/app/_components/agente`). O layout raiz monta só o botão, e o
painel é baixado no primeiro clique. `GET /api/agente/sessao` informa se há
cliente logado, só para a tela. `agent_conversations.origem` guarda onde a
conversa começou. Uma barra fixa nova no rodapé deve definir `--agw-barra`
para o botão ficar acima dela.
```

- [ ] **Step 12: Commit**

```bash
git add apps/mypet/app/api/agente/sessao apps/mypet/app/_components/agente apps/mypet/app/layout.tsx apps/mypet/app/_components/pre-access/styles.ts apps/mypet/app/_components/pop/styles.ts apps/mypet/app/_components/vitrine/vitrine-styles.ts apps/mypet/app/pedido-rapido/pedido-rapido-table.tsx ARCHITECTURE.md
git commit -m "feat(mypet): widget de atendimento com o agente nas páginas do app" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 5: Verificar e publicar

- [ ] **Step 1: Testes e build**

Um de cada vez: `pnpm --filter @mypet/core test`, `pnpm --filter mypet exec vitest run --maxWorkers=1` e `pnpm --filter admin test`. Expected: PASS. Depois, um de cada vez, `pnpm --filter mypet build` e `pnpm --filter admin build`. Expected: sem erro, e as páginas que eram estáticas ou parciais continuam com o mesmo símbolo na lista de rotas do build (comparar com o build da `main` antes da fase).

- [ ] **Step 2 (Fábio): aplicar a migration, antes do deploy**

No SQL Editor do Supabase `hub_catalogo`, rodar entre `begin;` e `commit;` o conteúdo de `C:\Projetos\mypet-landing\supabase\migrations\20261226120000_agent_conversations_origem.sql`. Conferir:

```sql
select origem, count(*) from v_agent_conversation_summary group by 1;
select * from agent_dashboard_indicators('mypetbrasil', now() - interval '30 days');
```

Expected: a primeira consulta mostra só `agente`; a segunda, uma linha. A segunda sai zerada se o usuário do editor não passar pelas regras de acesso; nesse caso, conferir pelo painel do admin, que precisa continuar igual. Se o app subir antes da migration, as conversas deixam de ser gravadas.

- [ ] **Step 3: Subir em branch próprio, com o ok do Fábio**

Mesmo procedimento da fase 0 (Task 6, Step 3): clone temporário, branch `feat/widget-atendimento` a partir de `origin/main`, `git cherry-pick` dos quatro commits desta fase, testes, push e PR.

- [ ] **Step 4: Conferir no Preview**

Com `resize_window` a 375 px e a 1280 px, e o console aberto:

1. Home, visitante: abrir, responder nome e WhatsApp, perguntar "tem shampoo?". Produtos sem preço.
2. Fechar, reabrir, ir a `/central-de-ajuda` e abrir de novo: a conversa continua. Abrir `/agente`: a mesma conversa, sem o botão.
3. Tocar em "Ver preços": vai para `/cadastro`, sem o botão.
4. Cliente em `/pedido-rapido` com itens: o botão não cobre a barra. Pedir "põe 2 do shampoo neutro"; "Seu pedido" e a barra da página mostram a mesma quantidade.
5. Repetir a conferência da barra em `/campeoes`, `/creators`, `/fabrica` e `/produtos`.
6. Só com teclado: abrir, Tab, Esc; o foco volta ao botão.
7. Aba Network: o chat só é baixado depois do clique.

- [ ] **Step 5 (Fábio): celular de verdade**

iPhone (Safari) e Android: abrir, digitar com o teclado aberto, ver "Seu pedido" e enviar um pedido de teste. O campo de texto precisa ficar visível acima do teclado.

- [ ] **Step 6: Merge e conferência em produção**

Com o ok do Fábio, fazer o merge. Depois de uma conversa pelo widget:

```sql
select origem, count(*) from agent_conversations
where created_at > now() - interval '1 day' group by 1;
```

Expected: aparece `widget-app`. No admin, o filtro "Widget no app" mostra a conversa. No tempo real do GA4 aparece `agente_widget_aberto`; para ver a origem nos relatórios, cadastrar `origem` como dimensão personalizada, se ainda não existir.

**Para voltar atrás:** `AI_ASSISTANTS_DISABLED=true` desliga as respostas (inclusive no `/agente`); para tirar só o botão, reverter o commit da Task 4. A migration pode ficar.

- [ ] **Step 7: Registrar**

Atualizar a nota `Frentes/mypet-landing/Widget de atendimento com IA.md`. Anotar a data do lançamento: a comparação com as quatro semanas anteriores (conversas por semana, cadastros vindos de conversa e pedidos com `agent_conversation_id`) parte dela.
