# Plataforma de lojas própria: fundação (VPS, lojas separadas e login do painel)

## Contexto

As lojas do Fábio rodam na MKX (www.mkx.com.br). O objetivo é tirá-las de lá, começando
pela loja do app `apps/buzzpet`, sobre uma base que depois possa atender outros lojistas.

O admin atual (`apps/admin`) não serve para isso: quem está em `admin_users` enxerga
todas as lojas. O banco atual (Supabase `hub_catalogo`) também mistura todos os canais.

Etapas do projeto, cada uma com a própria spec, exceto 1 e 2, reunidas aqui:

1. **VPS:** segurança, banco, publicação e backup (este documento)
2. **Base:** lojas com dados separados e login do painel (este documento)
3. Produtos vindos do Hub Catálogo
4. Checkout completo, pedidos, clientes e cupons
5. Primeira loja no ar, com um pedido pago de verdade
6. Migração das outras lojas

### Decisões já tomadas (2026-12-26)

| Tema | Decisão |
|---|---|
| Infraestrutura | Postgres, painel e site na VPS da Locaweb, com a Cloudflare na frente |
| Lojas | Um banco para todas, com dados separados por loja |
| Produtos | Hub manda em nome, foto, preço e estoque; painel controla destaque, ordem e visibilidade |
| Compra | De ponta a ponta no site; CPF ou CNPJ; sem senha; pedidos consultados por código no e-mail |
| Pagamento | Pix no site com 5% de desconto; cartão na página do Asaas; sem boleto |
| Frete | Cotação no site; etiqueta comprada no Melhor Envio; rastreio lançado no painel |
| Cupons | %, R$ ou frete grátis; validade, pedido mínimo, limite total e por cliente |
| Clientes | Cada loja tem a própria lista |
| Acesso | Dono e operador por loja; Fábio acessa todas |
| WhatsApp | Só para dúvidas e vendas por fora |
| Backup | Diário, fora da VPS, guardado por 30 dias, com restauração testada |

Fora da primeira versão: nota fiscal, ERP, boleto, cadastro completo de produtos para
loja sem Hub, site da empresa, planos e mensalidade.

## Objetivo

Ao fim destas duas etapas:

- a VPS está protegida e publica o painel por HTTPS;
- o banco existe, só é acessível de dentro da VPS e tem cópia diária restaurável;
- o Fábio entra no painel, vê as lojas, cria uma loja e convida um dono ou operador;
- um usuário de uma loja não lê nem altera dados de outra, o que é provado por testes.

O painel ainda não mostra produtos, pedidos, clientes nem cupons.

## Nome da primeira loja

Tudo o que existe em `apps/buzzpet` é mantido e evolui conforme as decisões acima. Muda
apenas o nome exibido: de "Buzzpet" para **"Distribuidora Pet Shop"**.

- `lojas.nome` guarda o nome exibido. `lojas.slug` é o identificador interno e fica
  `buzzpet`, assim como a pasta do app e o canal do Hub. Renomear a loja não exige
  mexer em código nem em banco.
- O domínio continua www.buzzpet.com.br até decisão em contrário.
- A troca no site é feita na etapa 5. Pontos já localizados: `client.config.ts`,
  `lib/empresa.ts`, `lib/loja-config.ts` (marca e hashtag), `lib/textos-categorias.ts`,
  `app/page.tsx`, `app/_home/texto-loja.tsx`, `app/_home/ilustracao.tsx`,
  `app/_componentes/logo.tsx` (o logo desenha a palavra "Buzzpet") e os rótulos em
  `packages/core/src/channels.ts` e `features.ts`.

**Decisão em aberto, que não bloqueia as etapas 1 e 2:** já existe `apps/distribuidorapetshop`,
com o mesmo nome, o domínio www.distribuidorapetshop.com.br e o canal `distribuidora`.
Falta definir se a loja renomeada substitui esse app ou se as duas convivem. A resposta
muda o domínio (etapa 5) e a ordem de migração (etapa 6).

## Etapa 1: VPS

### Pré-requisitos

- Ubuntu 24.04 LTS, com acesso SSH e permissão de administrador.
- Mínimo de 4 GB de memória e 40 GB de disco livres para este projeto. Se o Hub
  Comercial for para a mesma VPS, a medição é refeita antes, com os dois somados.
- buzzpet.com.br administrado na mesma conta da Cloudflare.

### Segurança

- SSH só por chave, sem senha e sem login direto de root. Antes de desligar a senha,
  a entrada por chave é testada em uma segunda sessão.
- Firewall fecha todas as portas de entrada, exceto SSH.
- Atualizações de segurança automáticas.
- **Cloudflare Tunnel** liga a VPS à Cloudflare por uma conexão de saída. Com isso, as
  portas 80 e 443 não ficam abertas e o IP da VPS não recebe visitas diretas.

### Serviços

Um projeto Docker Compose, com limite de memória por serviço:

| Serviço | Função | Acesso |
|---|---|---|
| `postgres` | Postgres 17, dados em volume próprio | Só pela rede interna do Docker |
| `painel` | App Next.js do painel | Pelo túnel |
| `cloudflared` | Túnel da Cloudflare | Conexão de saída |
| `backup` | Cópia diária | Conexão de saída |

O site da loja entra no mesmo Compose na etapa 5. Nenhum serviço publica porta no
servidor, porque portas publicadas pelo Docker podem contornar as regras do firewall.

### Publicação

- O GitHub Actions roda os testes, monta a imagem e a guarda no registro do GitHub com
  o identificador do commit. A VPS só baixa a imagem, sem compilar nada.
- A publicação é um comando disparado de propósito, não automática a cada push.
- Ordem: backup, migrations, troca da imagem, verificação em `/api/saude`.
- Se a verificação falhar, a imagem anterior volta. As migrations precisam continuar
  compatíveis com a versão anterior do app; remoção de coluna fica para uma publicação
  posterior.

### Backup

- Todo dia, de madrugada: `pg_dump`, criptografia e envio ao Cloudflare R2.
- Cópias com mais de 30 dias são apagadas.
- A chave de criptografia fica também fora da VPS, guardada pelo Fábio. Sem ela, a
  cópia não abre.
- Falha no backup ou painel fora do ar gera aviso por e-mail, enviado por um serviço de
  monitoramento externo, para funcionar mesmo com a VPS caída.
- A etapa só termina depois de uma restauração completa em um banco vazio, com a
  contagem de linhas conferida.

### Segredos

Ficam em um arquivo de ambiente na VPS, legível só pelo administrador. Não entram no Git,
nas imagens, nas notas nem na conversa.

## Etapa 2: base e painel

### Componentes no monorepo

| Parte | Responsabilidade |
|---|---|
| `packages/plataforma` | Migrations, conexão e as funções `comLoja` e `comAutenticacao`. Único lugar que abre conexão com o banco novo |
| `apps/painel` | Telas, login e regras de permissão. Usa só as funções do pacote |

`apps/admin` continua funcionando para as lojas atuais e não é alterado. O banco novo é
acessado por SQL comum, sem recurso exclusivo de fornecedor.

### Tabelas

| Tabela | Conteúdo |
|---|---|
| `lojas` | id, slug único, nome, situação (`ativa` ou `suspensa`), datas |
| `loja_dominios` | loja_id, domínio único, marcação de principal |
| `usuarios` | id, nome, e-mail único, `acesso_geral`, situação |
| tabelas de login | credenciais, sessões e verificações, no formato da biblioteca |
| `membros` | loja_id, usuario_id, papel (`dono` ou `operador`); um papel por loja |
| `convites` | loja_id, e-mail, papel, hash do código, validade, data de uso |
| `auditoria` | loja_id (vazio em ação geral), usuario_id, ação, alvo, data |

Toda tabela futura que pertença a uma loja terá `loja_id` obrigatório. Referências entre
elas incluem `loja_id` na chave, para que um pedido não aponte para o cliente de outra loja.

### Separação entre lojas

A proteção tem duas camadas: a permissão no app e a regra no próprio banco (RLS). Um erro
em uma consulta não deve bastar para vazar dados.

- `comLoja(lojaId, fn)` abre uma transação, define `app.loja_id` só para ela e executa `fn`.
- As tabelas de loja têm RLS ligada e forçada, na leitura e na escrita:
  `loja_id = app.loja_id`. Sem loja definida, a consulta não retorna nada.
- Três usuários de banco:
  - `plataforma_migracao`: dono das tabelas, usado só nas migrations;
  - `plataforma_app`: usado por `comLoja`, sem poder ignorar a RLS e sem acesso às
    tabelas de login;
  - `plataforma_auth`: usado por `comAutenticacao` para login, convites, lista de lojas do
    usuário e criação de loja; sem acesso a tabelas de operação da loja.
- O acesso geral do Fábio não ignora a RLS: ele escolhe uma loja e passa pelo mesmo
  `comLoja`.
- `lojaId` vem da URL (`/lojas/[slug]`), e o vínculo do usuário é conferido no servidor a
  cada requisição e a cada ação. Loja sem vínculo responde 404, sem revelar que existe.

### Login

- E-mail e senha com a biblioteca Better Auth, com sessões no banco novo. A documentação
  da versão instalada é conferida antes do código.
- Não há cadastro aberto. O primeiro acesso geral é criado por um comando na VPS; os
  demais entram por convite.
- Convite: link de uso único, válido por 7 dias. O painel mostra o link para copiar, e o
  envio por e-mail é usado quando o SMTP estiver configurado.
- Recuperação de senha por e-mail. Sem SMTP, o acesso geral gera um link de redefinição.
- Verificação em duas etapas obrigatória para acesso geral e opcional para os demais.
- Limite de tentativas por e-mail e por IP. A mensagem de erro não diz se o e-mail existe.
- Desativar o usuário ou remover seu vínculo vale já na requisição seguinte.

### Permissões

| Ação | Acesso geral | Dono | Operador |
|---|:---:|:---:|:---:|
| Criar ou suspender loja | Sim | Não | Não |
| Editar nome e domínios da loja | Sim | Só o nome | Não |
| Convidar e remover usuários da loja | Sim | Sim | Não |
| Entrar na loja | Todas | As suas | As suas |

Uma loja não pode ficar sem dono: remover ou rebaixar o último é recusado. Na loja
suspensa, dono e operador veem um aviso e não entram; o acesso geral continua entrando.

### Telas

1. Entrar, recuperar senha e aceitar convite.
2. Lojas: lista para escolher. Quem tem só uma vai direto para ela.
3. Nova loja (acesso geral): nome, slug, domínio e e-mail do dono.
4. Início da loja: nome, domínios e menu. Produtos, Pedidos, Clientes e Cupons só
   aparecem no menu quando a etapa correspondente ficar pronta.
5. Configurações da loja: nome e usuários.

Textos em português e layout utilizável no celular. O endereço inicial é
`painel.buzzpet.com.br`, definido por variável de ambiente, para mudar quando a empresa
tiver nome próprio.

### Erros

- Banco indisponível: o painel mostra uma mensagem simples e registra o detalhe no log.
- `/api/saude` responde 200 só se conseguir consultar o banco, sem expor versão ou erro.
- Logs não guardam senha, código de convite, sessão nem dados de pagamento.
- Ações que alteram dados gravam `auditoria` na mesma transação. As de login são
  registradas por `comAutenticacao`.

## Testes

Os testes de banco rodam em um Postgres de verdade, da mesma versão da VPS, porque a RLS
não pode ser provada com simulação.

**Separação entre lojas**, com duas lojas e usuários distintos:
- ler, inserir, alterar e apagar dados da outra loja falha ou não afeta nenhuma linha;
- consulta sem loja definida retorna zero linhas;
- a loja definida em uma transação não sobra para a próxima na mesma conexão;
- `plataforma_app` não ignora a RLS nem lê as tabelas de login;
- um teste percorre todas as tabelas com `loja_id` e falha se alguma estiver sem RLS
  forçada, o que protege também as tabelas das próximas etapas.

**Login e permissões:** convite usado, vencido e válido; limite de tentativas; cada linha da
tabela de permissões; último dono; loja suspensa; usuário removido com sessão aberta.

**Na VPS:** nenhuma porta aberta além do SSH, vista de fora; SSH recusa senha; volta para a
versão anterior após publicação com falha; restauração do backup; reinício da VPS com
todos os serviços voltando sozinhos.

## Critérios de aceite

1. O Fábio entra em `painel.buzzpet.com.br` com verificação em duas etapas.
2. A loja de slug `buzzpet` aparece com o nome "Distribuidora Pet Shop".
3. Um operador convidado para uma loja de teste não vê nem abre a primeira loja.
4. Os testes de separação passam no GitHub Actions.
5. Um backup feito na VPS foi restaurado e conferido.

## Dependências do Fábio

- IP, usuário, sistema, memória e disco da VPS, e autorização da chave SSH.
- Cloudflare: acesso para criar o túnel, o endereço do painel e o espaço no R2.
- Guardar a chave de criptografia do backup fora da VPS.
- SMTP: desejável agora e obrigatório na etapa 4.
- Decidir como a loja renomeada convive com `apps/distribuidorapetshop` (antes da etapa 5).

## Pontos para as próximas specs

- **Etapa 3:** o Hub guarda variações, kits, atributos, fotos, peso e medidas; definir quais
  dados são enviados, quando e como tratar falha e produto retirado do canal.
- **Etapa 4:** o frete atual usa caixa fixa e 0,5 kg por unidade
  (`packages/core/src/shipping-package.ts`); trocar por peso e medidas reais. O desconto do
  Pix aparece nos cards, mas o checkout cobra o valor cheio. A venda paga continua dando
  baixa no estoque do Hub.
- **Estoque sem ERP:** uma importação no Hub pode trazer de volta um item já vendido. O
  cuidado é operacional até a integração.
