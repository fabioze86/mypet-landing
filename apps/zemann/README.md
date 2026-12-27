# Zemann — site da agência de crescimento para e-commerce

App Next.js (porta 4109). Amazon é o carro-chefe; os outros 7 serviços vêm do catálogo `lib/services.ts`
(uma página por serviço, modelo único em `app/_components/service-page.tsx`).
Specs: `docs/superpowers/specs/2026-10-17-zemann-site-amazon-design.md` e
`docs/superpowers/specs/2026-10-25-zemann-agencia-servicos-design.md`.

## Rodar

    pnpm dev:zemann

Copie `.env.example` para `.env.local`. Sem SMTP, o formulário mostra erro de envio (esperado no dev).

## Publicar um guia ou case

Os textos são editados no Notion, na base "Artigos Zemann". **Não edite os `.mdx` à mão:** a rotina acusa
conflito e para de publicar o artigo até alguém conciliar as versões.

1. Edite a página no Notion. O FAQ fica no fim, na seção "Perguntas frequentes" (título 3 = pergunta).
2. Mude o status para "Aprovado". Case exige também "Autorizado", só com autorização por escrito do cliente.
3. O workflow `zemann-notion` valida, faz o commit na main e muda o status para "Publicado". A Vercel leva
   alguns minutos para atualizar o site.
4. Se virar "Erro", o motivo está na propriedade "Erro". Corrija e volte para "Aprovado".

Aceita parágrafo, títulos 2 e 3, listas, citação, tabela, divisor, negrito, itálico, código e link.
Imagem ainda não. Tirar um artigo do ar é manual, no git.

**Conflito:** leve para o Notion o que mudou no `.mdx` e copie para "Versão no git" o hash do arquivo atual:
`git show HEAD:apps/zemann/content/guias/<slug>.mdx | sha256sum | cut -c1-16`.

Regras de todo guia: resposta direta em 2–3 frases, tabela ou passo a passo quando couber, pelo menos um dado
real da operação e FAQ. Spec: `docs/superpowers/specs/2026-12-27-zemann-notion-artigos-design.md`.

## Dados da empresa

`site.config.ts`: e-mail, CNPJ, LinkedIn, nome do fundador e preço do diagnóstico. Campos `null` ficam ocultos.
