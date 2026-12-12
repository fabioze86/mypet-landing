# Histórico de sessões

Uma entrada curta por sessão de trabalho, a mais recente no topo. Registra o que
foi feito, onde ficou (commits) e o que ficou pendente. Detalhe técnico fica no
código, nos commits e no `ARCHITECTURE.md`; aqui fica só a narrativa.

Para adicionar uma entrada ao fim de uma sessão: diga "sessão concluída" ou use
`/encerrar-sessao`.

<!-- Novas entradas logo abaixo desta linha. -->

## 2026-12-12 — Zemann: texto do Vendor Central na voz editorial e início do manual de redação
**Resumo:** o Fábio achou os textos do zemann com "cara de IA"; só remover os tiques não bastou. A página /amazon-vendor-central foi reescrita a partir de trechos ditados por ele, em tom jornalístico: lide que desperta curiosidade, operação descrita na ordem real, terceira pessoa (sem "você") e sem prometer resultado. Saíram o link do Vendor Central oficial e o marcador [CONFERIR] do convite. Também foi analisado um texto de referência (Chewy) e montado um prompt de avaliação de textos. Isso abriu uma frente nova: um manual de redação e estilo para os agentes, nos moldes dos manuais do Estadão e da Folha.
**Commits/branch:** main @87ffb20 (texto da página Vendor Central; tsc, lint e 143 testes ok; push feito, deploy na Vercel ainda não conferido no ar).
**Pendências:** conferir zemann.com.br/amazon-vendor-central no ar; reescrever a tabela, os cards e o FAQ da página (ainda com "você"), de preferência com o manual pronto; brainstorming do manual (frente "Manual de redação dos agentes" no Obsidian). Seguem sem commit as mudanças do layout da distribuidora, de outra sessão.

## 2026-12-02 — Zemann: reposicionamento como agência de e-commerce e páginas de cauda longa
**Resumo:** o zemann.com.br passou a se posicionar como "agência de e-commerce", com a Amazon como carro-chefe e os serviços em ordem de prioridade (SEO, tráfego pago com Google Shopping e Amazon Ads, CRO, e-mail/CRM, assessoria). As 7 páginas existentes ganharam title/meta/H1 novos, blocos H2 com palavras secundárias e FAQ de decisão. Entraram 6 páginas novas de cauda longa (Vendor Central, 3 guias, indústria, pet shop), e 2 guias ficaram em rascunho até o Fábio preencher números e o case. Onde falta experiência real ou a regra externa pode ter mudado, o texto traz marcadores `[PREENCHER]`/`[CONFERIR]` em amarelo. Nenhuma URL antiga mudou.
**Commits/branch:** zemann-cauda-longa, mesclada na main @f29e794 (deploy de produção do zemann-site, conferido no ar); plano em `docs/superpowers/specs/2026-12-02-zemann-reposicionamento-cauda-longa.md`.
**Pendências:** pedir indexação das 6 URLs novas no Search Console; preencher os marcadores; publicar `margem-real-amazon` e `ecommerce-b2b` (draft: false); teste do formulário de contato (generate_lead) é instável sob carga; apagar a branch remota se não for mais útil.

## 2026-10-16 — IA de atendimento: cota, Vertex e fallback OpenAI → Gemini
**Resumo:** aplicada no Supabase (hub_catalogo) a migration `ai_usage_limits` (tabela `ai_usage_events` + `consume_ai_quota`, só service role). Corrigido o erro do provedor `google-vertex` na Vercel: o JSON da service account estava em `GOOGLE_APPLICATION_CREDENTIALS`, que espera um caminho de arquivo; agora o JSON vai em `GOOGLE_VERTEX_CREDENTIALS`. Na Vercel, `AI_PROVIDER` foi removido para usar a cadeia padrão: OpenAI principal, Gemini (AI Studio) como fallback. Criado este histórico, com a regra no `CLAUDE.md` e o comando `/encerrar-sessao`.
**Commits/branch:** main @872dfa8 (correção do Vertex); commit deste histórico.
**Pendências:** revogar no Google Cloud a chave `55d3a884…` da service account `app-marketingos@apps-fabio`, que vazou num log.
