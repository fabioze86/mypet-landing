# Sites na VPS (Locaweb)

| Site | App | Serviço |
|---|---|---|
| pedido.mypetbrasil.com | `apps/mypet` | `site-pedido` |
| www.azpetshop.com.br | `apps/azpetshop` | `site-azpetshop` |

O GitHub Actions (`.github/workflows/imagens-vps.yml`) monta as imagens a cada push na
`main` e guarda no `ghcr.io`. A VPS busca a versão nova, como já faz com o Hub
(`hub-clientes/deploy/vps`).

## Antes da primeira montagem (Settings > Secrets and variables > Actions)

- **Variables:** `SITES_SUPABASE_URL`, `SITES_SUPABASE_ANON_KEY` (públicos) e, para trocar o número que recebe os pedidos (padrão: 5511940091284), `SITES_WHATSAPP_NUMBER`.
- **Secret:** `SITES_SUPABASE_SERVICE_ROLE_KEY`. Sem ela, as páginas sairiam sem preços.

## Variáveis em execução (na VPS, fora do Git)

- `site-pedido.env`: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
  `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `ACCESS_SESSION_SECRET`,
  `REVALIDATE_CENTRAL_AJUDA_SECRET`, `OPENAI_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`.
- `site-azpetshop.env`: as do `apps/azpetshop/.env.example`, mais `CRON_SECRET`.

Na Vercel, em 29/12/2026, não havia `MELHOR_ENVIO_TOKEN` nem `CRON_SECRET` no azpetshop:
sem o primeiro o checkout não conclui, e sem o segundo a rotina
`/api/cron/compras-programadas` (diária, 11h UTC) responde erro.
