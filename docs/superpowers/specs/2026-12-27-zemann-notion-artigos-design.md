# Zemann: artigos editados no Notion

Data: 2026-12-27 · App: `apps/zemann` · Desenho aprovado pelo Fábio em 2026-12-27

## Objetivo

Editar os guias e cases do zemann.com.br no Notion e publicá-los mudando um status, sem abrir o editor de código. O site continua estático, lendo `.mdx` do git: se o Notion cair, o site não é afetado.

**Pronto quando:** o Fábio edita um guia no Notion, marca "Aprovado" e, sem outra ação, o texto novo aparece no site e o status vira "Publicado". Se houver problema, o status vira "Erro", com o motivo, e o site não muda.

## Fluxo

1. **Carga inicial, uma vez:** os 12 `.mdx` atuais (7 guias, 5 cases) viram páginas no Notion.
2. **Daí em diante:** Notion → git → site. Só status, datas, URL, versão e mensagem de erro voltam para o Notion.

O Notion é a fonte oficial depois da carga.

## Base "Artigos Zemann"

Fica na página "Conteúdo Zemann", nos moldes da "Conteúdo azpetshop".

| Propriedade | Tipo | Campo no `.mdx` |
|---|---|---|
| Nome | título | `title` (até 55 caracteres) |
| Slug | texto | nome do arquivo |
| Tipo | seleção: Guia, Case | pasta `guias` ou `cases` |
| Status | seleção | ver abaixo |
| Descrição | texto | `description` (até 160 caracteres) |
| Resposta direta | texto | `answer` |
| CTA | seleção | `cta` |
| Relacionados | texto, um caminho por linha | `related` |
| Publicado em | data | `publishedAt` |
| Atualizado em | data | `updatedAt` |
| Cliente, Problema, Solução, Impacto | texto | campos de case |
| Autorizado | caixa de seleção | `authorized` |
| URL publicada | URL | preenchida pela rotina |
| Erro | texto | preenchida pela rotina |
| Versão no git | texto | hash do último `.mdx` sincronizado; não editar |

`author` é sempre `fabio`.

### Status

Pauta → Rascunho → Em revisão → **Aprovado** → Publicado, mais **Erro**.

- A rotina só lê páginas em "Aprovado".
- Aprovar equivale a `draft: false`.
- Editar uma página publicada não muda o site até ela voltar para "Aprovado".
- Voltar uma página publicada para "Rascunho", ou apagá-la, não tira o artigo do ar. A retirada é manual, no git.

Na carga inicial, guias e cases no ar entram como "Publicado". Os que têm `draft: true` ou `authorized: false` entram como "Em revisão", exceto `vendor-ou-seller-na-amazon`, que entra como "Rascunho" porque está fora do ar por decisão editorial.

### Corpo da página

- Blocos aceitos: parágrafo, títulos 2 e 3, listas (inclusive aninhadas), citação, tabela e divisor.
- Formatação aceita: negrito, itálico, código e link. Links só com `https://`, `http://`, `mailto:` ou caminho interno começando com `/`. No Notion, link interno aparece com a URL completa do site; a rotina o converte em caminho interno.
- FAQ: seção final com título 2 "Perguntas frequentes"; cada título 3 é uma pergunta e os parágrafos abaixo são a resposta. Vai para `faq`, não para o corpo.
- `[PREENCHER...]` e `[CONFERIR...]` no corpo viram `<Pendente>`, em amarelo no site, como hoje. No FAQ e nos campos ficam como texto simples, como hoje.
- Notas `REVISÃO` viram destaque (callout) no Notion. Página aprovada com destaque ou com a palavra `REVISÃO` dá erro.
- Qualquer outro bloco, inclusive imagem, dá erro com o nome do bloco. Nada é descartado em silêncio.

## Rotina de publicação

Workflow do GitHub Actions a cada 15 minutos e por botão (`workflow_dispatch`). O GitHub pode atrasar execuções agendadas. Uma execução por vez.

1. Busca as páginas em "Aprovado". Se não houver, termina sem instalar o projeto.
2. Para cada página, separadamente: confere slug e conflito, converte, valida com as funções de `lib/content.ts` e compila o MDX. Quem falha vai para "Erro"; os outros seguem.
3. Grava os `.mdx`. Preenche `publishedAt` na primeira publicação, se vazio, e usa a data do dia em São Paulo em `updatedAt`.
4. Roda os testes e o build do app em paralelo. Se o lote falhar, repete artigo por artigo para isolar o culpado.
5. Faz commit e push na main só com os arquivos de `apps/zemann/content`. Se a main andou, faz rebase e tenta mais uma vez. Nunca usa push forçado.
6. Depois do push, grava no Notion "Publicado", URL, datas e versão, e limpa o erro.

"Publicado" quer dizer que o texto passou no build e está na main. A Vercel leva alguns minutos para colocá-lo no ar.

### Casos especiais

| Situação | Comportamento |
|---|---|
| O `.mdx` mudou no git desde a última sincronização | Erro de conflito; não sobrescreve |
| Slug alterado depois da publicação | Erro; a URL publicada não muda |
| Slug vazio, inválido ou repetido | Erro |
| Case aprovado sem "Autorizado" | Erro; nada vai para o git |
| Push feito, mas a gravação no Notion falhou | Na rodada seguinte, conteúdo igual ao do git (sem contar `updatedAt`) só atualiza o Notion, sem conflito nem commit novo |
| Página editada durante a rotina | Continua em "Aprovado" e é publicada de novo na rodada seguinte |
| Notion fora do ar ou no limite de uso | Novas tentativas com espera; se persistir, o workflow falha sem mudar nada |
| Falha geral, sem artigo culpado | Páginas continuam em "Aprovado" e o workflow falha, com aviso do GitHub |

## Componentes

Ficam em `apps/zemann/scripts/notion/`, com uma responsabilidade cada:

- `blocks-to-mdx`: blocos do Notion → corpo e FAQ. Função pura.
- `mdx-to-blocks`: `.mdx` → blocos. Função pura, usada na carga inicial.
- `page-to-article`: propriedades ↔ frontmatter.
- `notion-client`: única parte que fala com a API do Notion.
- `publish`: orquestra a rotina.
- `import`: carga inicial. Por padrão só mostra o que faria; grava com `--apply` e pula slugs que já existem.

O carregamento e as páginas do site não mudam.

## Segurança

O repositório é público e MDX executa código no build.

- Todo texto vindo do Notion é escapado: `{`, `}`, `<`, `import` e `export` nunca viram código. O único componente gerado é `<Pendente>`.
- O token fica nos segredos do GitHub (`NOTION_TOKEN`), e a integração só enxerga a página "Conteúdo Zemann".
- O workflow não roda em pull request e tem apenas permissão de escrita em conteúdo. As actions de terceiros são fixadas por SHA.
- Rascunhos e cases não autorizados não vão do Notion para o git nem aparecem nos logs.

## Testes

- Ida e volta dos 12 textos reais: `.mdx` → blocos → `.mdx`, com o mesmo frontmatter e o mesmo HTML renderizado.
- Conversor: cada bloco aceito, bloco recusado, escape de código, marcadores e FAQ.
- Rotina, com Notion e git simulados: cada linha da tabela de casos especiais.
- Teste real: publicar uma mudança pequena num guia, conferir no ar e provocar um erro de título longo.

## Passos do Fábio

1. Criar a integração no Notion e dar acesso à página "Conteúdo Zemann".
2. Salvar `NOTION_TOKEN` nos segredos do GitHub e, para a carga inicial, no `.env.local`.
3. Conferir as 12 páginas antes de a rotina ser ligada.

## Fora do escopo

- Imagens, prévia do rascunho no site e retirada de artigos pelo Notion.
- Páginas de serviço e segmento, que não são `.mdx`.
- Blog do azpetshop.
- Visibilidade do repositório e conteúdo não autorizado que já está nele: decisão separada do Fábio.
