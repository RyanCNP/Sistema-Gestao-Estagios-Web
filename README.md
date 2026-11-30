# Sistema de Gestão de Estágios — Web

Interface web responsiva para o Sistema de Gestão de Estágios Supervisionados
da Fatec Votorantim. A aplicação usa JavaScript com módulos ES nativos e é
servida como conteúdo estático; não há etapa de compilação nem framework de UI.

## Requisitos

* Node.js e npm.

* A [API](https://github.com/RyanCNP/Sistema-Gestao-Estagios-API#readme)
  configurada e em execução.

## Execução local

1. Instale as dependências:

   ```powershell
   npm install
   ```

2. Confira o endereço principal da API em
   `scripts/service/enviroment.service.js`. O valor padrão é
   `http://localhost:3000`.

3. Na API, inclua a origem do front em `WEB_ORIGINS`. Com os comandos abaixo,
   o endereço é `http://localhost:4200`.

4. Inicie o front:

   ```powershell
   npm run dev
   ```

5. Acesse `http://localhost:4200` no navegador.

O comando `npm start` também serve os arquivos na porta 4200. Para outros
ambientes, atualize a URL da API e permita a origem real em `WEB_ORIGINS`.
Credenciais SMTP são configuradas somente no `.env` da API; não devem ser
armazenadas no front.

Para testar o login, prepare o banco na API com `npm run migrate` e
`npm run seed`, depois use uma das contas da seção
[Contas de teste do README da API](https://github.com/RyanCNP/Sistema-Gestao-Estagios-API#contas-de-teste).

## Organização do código

```text
index.html
scripts/
  router.js
  utils.js
  api/
    api-client.js
    api-admin.js
    api-cadastros.js
    api-documentos.js
    api-auditoria.js
    api-notificacoes.js
    api-plano-atividade.js
    api-solicitacao.js
    api-seguro.js
    api-workflow.js
  interfaces/
    *.interface.js
  service/
    api-payload.service.js
    auth.service.js
    enviroment.service.js
    notificacao.service.js
screens/
  admin.js
  admin-catalogos.js
  admin-contas.js
  admin-auditoria.js
  detalhe.js
  documentos.js
  login.js
  notificacoes.js
  painel.js
  solicitacao.js
styles/
  base.css
  components.css
  layout.css
```

* `scripts/api/` contém módulos de integração separados por recurso. Cada tela
  importa somente as operações de que precisa; `api-client.js` centraliza
  transporte HTTP, token e erros, não os endpoints.

* `scripts/service/` reúne autenticação e sessão, configuração da API,
  validação de payloads e coordenação das notificações.

* `scripts/interfaces/` descreve contratos com JSDoc para dados enviados e
  recebidos pela API.

* `screens/` contém uma tela por fluxo. As telas administrativas e de
  notificações têm módulos próprios para manter as responsabilidades menores.

* `scripts/router.js` controla navegação, acesso visual por perfil e renderização
  das telas; `scripts/utils.js` reúne utilitários compartilhados.

* `styles/` separa estilos base, layout e componentes.

### Fluxo de integração

```mermaid
flowchart LR
    HTML[index.html] --> Router[scripts/router.js]
    Router --> Screens[screens/*.js]
    Screens --> Services[scripts/service/*]
    Screens --> APIModules[scripts/api/<recurso>.js]
    APIModules --> Client[scripts/api/api-client.js]
    Client <-->|REST / JSON / Multipart| Backend[(API REST)]
    Services <-->|Socket.IO / Tempo Real| Backend
```

Para acrescentar uma chamada, use ou crie o módulo do recurso em
`scripts/api/`, valide os dados com `api-payload.service.js` e mantenha os
contratos em `scripts/interfaces/`. Evite colocar endpoints nas telas ou
agrupar chamadas de recursos diferentes num único módulo.

## Fluxos e permissões visuais

O front apresenta as ações disponíveis para cada perfil:

| Perfil | Área principal |
| --- | --- |
| Aluno | Consulta solicitações próprias, acompanha o processo e abre ou corrige pedidos. |
| Secretaria | Consulta processos, atua na conferência e acessa os cadastros permitidos. |
| Professor | Analisa solicitações na etapa de parecer do Professor. |
| Coordenação | Emite decisão acadêmica na etapa da Coordenação. |
| Direção | Consulta somente dossiês autorizados e registra ciência simulada na formalização. |
| Administrador técnico | Gerencia contas/cadastros e consulta a trilha de auditoria, sem acesso ao dossiê acadêmico ou edição de pareceres. |

Esses controles melhoram a navegação, mas não são uma barreira de segurança:
a API continua responsável por autenticação, autorização, propriedade dos
dados e validação das transições.

### Relacionamento e cooperação entre perfis

Os seis perfis do sistema operam de forma encadeada sobre a solicitação (`solicitacoes`), separando responsabilidades administrativas, acadêmicas e institucionais:

```mermaid
flowchart TD
    Admin[Administrador Técnico] -->|1. Cria conta de acesso| User[(Conta de Usuário)]
    Sec[Secretaria / Setor de Estágios] -->|2. Vincula matrícula e curso| Aluno[Aluno]
    Sec -.->|Mantém catálogos| Cat[(Cursos e Concedentes)]
    Coord[Coordenação de Curso] -.->|Configura equiparação no PPC| Cat

    Aluno -->|3. Abre rascunho, preenche plano e anexa PDFs| Sol[(Solicitação / Dossiê)]
    Sol -->|4. Conferência documental e seguro| Sec
    Sec -->|Devolve ajuste| Aluno
    Sec -->|5. Encaminha com protocolo| Prof[Professor Responsável]
    Prof -->|6. Parecer técnico| Coord
    Prof -->|Solicita ajuste| Aluno
    Coord -->|7. Decisão acadêmica| Dir[Direção da Unidade]
    Coord -->|Devolve / Indefere / Conclui Equivalência| Sol
    Dir -->|8. Ciência simulada| Sec
    Sec -->|9. Libera execução| Aluno
    Aluno -->|10. Registra horas e relatórios parcial/final| Prof
    Prof -->|11. Avalia relatórios| Sec
    Sec -->|12. Encerra processo| Sol
```

* **Administrador Técnico ↔ Secretaria ↔ Aluno:** O Administrador cria as credenciais de acesso (`/usuarios`), enquanto a Secretaria vincula o `usuario_id` ao cadastro acadêmico (`/alunos`, matrícula, curso e situação regular/irregular) que habilita o Aluno a abrir processos.

* **Secretaria ↔ Coordenação (Catálogos):** Ambas podem manter cursos e parâmetros de carga horária/equiparação no PPC; a Secretaria também gerencia concedentes e convênios declarados.

* **Aluno ↔ Secretaria (Instrução e Conferência):** O Aluno cria a solicitação, preenche o plano de atividades e anexa PDFs (TCE, PAE ou comprovantes). A Secretaria confere os documentos, valida o seguro contra acidentes e gera o protocolo interno (`EST-AAAA-NNNNNN`), podendo devolver o dossiê ao Aluno (`AGUARDANDO_CORRECAO`) caso haja pendência.

* **Professor ↔ Coordenação ↔ Direção (Análise e Formalização):** O Professor avalia a compatibilidade técnica do plano e emite parecer; a Coordenação emite a decisão acadêmica (deferimento, deferimento parcial com horas reconhecidas, ajuste ou indeferimento). No estágio regular, o processo segue para a Direção registrar a ciência simulada (`FORMALIZADO`).

* **Aluno ↔ Professor ↔ Secretaria (Execução e Encerramento):** Após a Secretaria iniciar a execução (`EM_EXECUCAO`), o Aluno lança horas e envia os relatórios parcial (obrigatório antes do final para estágios regulares $\ge 240\text{h}$) e final. O Professor avalia os relatórios e, após a aprovação do relatório final, a Secretaria conclui o processo (`CONCLUIDO`).

### Fluxo de estados do processo (Workflow na interface)

A tela de **Dossiê** (`screens/detalhe.js`) adapta dinamicamente os formulários e botões de transição conforme o perfil autenticado e o status atual do processo:

```mermaid
stateDiagram-v2
    [*] --> RASCUNHO : Aluno salva solicitação e plano
    RASCUNHO --> ENVIADO : Aluno anexa PDFs e envia

    ENVIADO --> EM_CONFERENCIA : Secretaria inicia conferência
    EM_CONFERENCIA --> AGUARDANDO_CORRECAO : Secretaria solicita ajuste documental
    AGUARDANDO_CORRECAO --> ENVIADO : Aluno corrige e reenvia
    AGUARDANDO_CORRECAO --> EM_CONFERENCIA : Aluno anexa nova versão após ajuste acadêmico

    EM_CONFERENCIA --> EM_ANALISE_PROFESSOR : Secretaria aprova docs, confirma seguro e gera protocolo
    EM_ANALISE_PROFESSOR --> AGUARDANDO_CORRECAO : Professor solicita ajuste
    EM_ANALISE_PROFESSOR --> INDEFERIDO : Professor indefere
    EM_ANALISE_PROFESSOR --> EM_ANALISE_COORDENACAO : Professor emite parecer favorável

    EM_ANALISE_COORDENACAO --> AGUARDANDO_CORRECAO : Coordenação solicita ajuste
    EM_ANALISE_COORDENACAO --> INDEFERIDO : Coordenação indefere
    EM_ANALISE_COORDENACAO --> CONCLUIDO : Coordenação defere (Equivalência / Equiparação)
    EM_ANALISE_COORDENACAO --> PARCIAL : Coordenação defere parcialmente (com horas reconhecidas)
    EM_ANALISE_COORDENACAO --> AGUARDANDO_ASSINATURA : Coordenação defere (Estágio Regular)

    AGUARDANDO_ASSINATURA --> FORMALIZADO : Direção registra ciência simulada
    FORMALIZADO --> EM_EXECUCAO : Secretaria inicia acompanhamento

    EM_EXECUCAO --> AGUARDANDO_CORRECAO : Professor solicita ajuste no relatório parcial
    AGUARDANDO_CORRECAO --> EM_EXECUCAO : Aluno reenvia relatório parcial corrigido
    EM_EXECUCAO --> EM_AVALIACAO_FINAL : Aluno envia relatório final

    EM_AVALIACAO_FINAL --> AGUARDANDO_CORRECAO : Professor solicita ajuste no relatório final
    AGUARDANDO_CORRECAO --> EM_AVALIACAO_FINAL : Aluno reenvia relatório final corrigido
    EM_AVALIACAO_FINAL --> CONCLUIDO : Secretaria encerra após aprovação do relatório final

    CONCLUIDO --> [*]
    PARCIAL --> [*]
    INDEFERIDO --> [*]
```

## Documentos

O Aluno preenche os dados do PAE/atividade e anexa PDFs de até 10 MiB no
rascunho ou ao corrigir uma solicitação. Durante a execução, pode anexar
relatórios parcial/final e registrar horas. A Secretaria registra manualmente
a conferência documental e a situação do seguro e responsável; o front exibe o
protocolo interno, pareceres, avaliações, histórico e permite baixar arquivos
conforme as permissões da API. Se uma nova versão for enviada após ajuste
acadêmico, o fluxo a encaminha novamente à Secretaria quando necessário.
A aplicação não valida conteúdo ou assinaturas automaticamente. Consulte o
README da API para as regras de período e encerramento.

## Avaliação final e auditoria

O Professor avalia relatórios anexados e pode aprovar ou solicitar correção com
justificativa. O Aluno encaminha o relatório final para avaliação; depois da
aprovação, a Secretaria registra o encerramento. Para estágios regulares com
plano de 240 horas ou mais, o relatório parcial precisa estar aprovado antes
do final. A tela administrativa do perfil `ADMIN` apresenta os eventos da
trilha de auditoria; senhas e hashes não são incluídos nos registros.

## Notificações

O sino do cabeçalho mostra notificações persistidas do usuário autenticado. O
histórico é carregado pela API REST; novas notificações chegam em tempo real
por Socket.IO. O front carrega o cliente Socket.IO servido pela própria API.
Consulte o README da API para configurar `WEB_ORIGINS` e SMTP.

## Verificações

Execute o teste de importações para confirmar que os módulos JavaScript e suas
dependências entre arquivos podem ser resolvidos:

```powershell
npm test
```

Esse teste é um smoke test de módulos; ele não substitui testes de interface no
navegador nem a validação integrada com a API.

## Limitações do protótipo e melhorias previstas

O sistema usa protocolo interno e decisões/documentos com conferência humana.
A ciência da Direção é demonstrativa e não substitui assinatura oficial,
trâmite pelo SEI ou integração institucional. Exportações e indicadores
analíticos permanecem fora do escopo obrigatório deste MVP.

### Melhorias previstas

* **Responsividade e usabilidade da janela de notificações (`index.html`, `styles/components.css`, `styles/layout.css` e `screens/notificacoes.js`):**
  * Atualmente, o painel suspenso `.notification-panel` dentro de `#session-notifications` utiliza posicionamento absoluto ancorado à direita (`position: absolute; top: calc(100% + 8px); right: 0; width: min(360px, calc(100vw - 32px)); max-height: 420px;`), sem regra de adaptação específica no *breakpoint* `@media (max-width: 640px)` (quando `.header-content` quebra em coluna e `.user-session` redistribui os elementos) nem ajuste para viewports de altura reduzida.
  * **Evolução prevista:** Adaptar o comportamento do painel em telas estreitas (por exemplo, posicionamento fixo centralizado ou largura total com margem segura e `max-height` relativo a `dvh`) e adicionar ações em lote em `screens/notificacoes.js` / `scripts/api/api-notificacoes.js`, como marcar todas as notificações como lidas.

* **Criação, anexos e envio direto da solicitação (`screens/solicitacao.js`, `screens/detalhe.js` e `screens/documentos.js`):**
  * No fluxo atual, o formulário em `screens/solicitacao.js` executa apenas `salvarSolicitacao` (`POST /solicitacoes` ou `PATCH /solicitacoes/:id`) e `salvarPlanoAtividade` (`POST /planos-atividade` ou `PATCH /planos-atividade/:id`), mantendo o processo em `RASCUNHO` e redirecionando para `screens/detalhe.js`. O envio de PDFs (`enviarDocumento` em `screens/documentos.js`) e a transição para `ENVIADO` (`executarAcaoWorkflow` em `screens/detalhe.js`) ficam isolados na tela de Dossiê.
  * **Evolução prevista:** Incorporar o upload dos documentos iniciais obrigatórios (como TCE e PAE no estágio regular, ou comprovantes nas demais modalidades) diretamente na tela de abertura/edição (`screens/solicitacao.js`) e oferecer o botão **"Salvar e enviar solicitação"** ao lado de **"Salvar rascunho"**, encadeando o cadastro, os anexos e a transição `RASCUNHO → ENVIADO` em uma única operação quando os requisitos mínimos estiverem preenchidos.

* **Cobertura e sincronização de notificações por etapa e acompanhamento (`scripts/service/notificacao.service.js`, `screens/detalhe.js`, `scripts/api/api-workflow.js` e `scripts/api/api-documentos.js`):**
  * No front-end, `notificacao.service.js` consome `GET /notificacoes` e escuta o evento Socket.IO `notificacao:nova`, refletindo apenas os eventos disparados pela API. Algumas ações intermediárias do ciclo (como envio de novos documentos, avaliações individuais de TCE/PAE, confirmação de seguro, lançamentos de horas em `registrarHorasERelatorio` e avaliações de relatórios parciais/finais) podem não gerar notificações específicas para todos os perfis interessados conforme o status atual do processo.
  * **Evolução prevista:** Revisar os gatilhos de notificação na API para cobrir de forma consistente todas as transições, conferências documentais, pareceres, avaliações de relatórios e registros de acompanhamento, além de sincronizar automaticamente a visualização do dossiê (`screens/detalhe.js`) caso o usuário já esteja com o processo aberto ao receber um evento via Socket.IO.

### Observações de comportamento da aplicação web

* **Identificação do aluno na listagem e no dossiê:** No enriquecimento das solicitações (`scripts/api/api-solicitacao.js`), o nome exibido para o aluno é formatado a partir do ID (`Aluno <id>`) em vez de consultar o nome completo do usuário vinculado, enquanto o cabeçalho exibe o nome da sessão autenticada.
* **Composição de dados e chamadas auxiliares:** Ao autenticar um perfil `ALUNO` (`scripts/service/auth.service.js`) ou listar/detalhar solicitações (`scripts/api/api-solicitacao.js`), o front consulta endpoints complementares (`/alunos/:id`, `/cursos` e `/concedentes`) para compor matrícula, curso, situação e concedente na interface.
* **Resiliência em ações encadeadas (`screens/detalhe.js`):** Em operações que registram um recurso e em seguida disparam transição de estado (envio de relatório final, avaliação de relatório com solicitação de ajuste e registro de parecer), o front trata separadamente o sucesso do registro e o eventual bloqueio ou falha da transição de etapa, exibindo mensagens específicas ao usuário.

## Evidências de interface (telas do sistema)

As capturas de tela abaixo demonstram a navegação e os principais fluxos da aplicação web para cada perfil de acesso.

> **Observação:** Subcomponentes como upload e listagem de documentos, lançamento de horas, submissão de relatórios, pareceres, ciência simulada e histórico de status são renderizados contextualmente dentro da tela unificada de **Dossiê** (`screens/detalhe.js`), variando conforme o perfil autenticado e o status atual do processo.

### 1. Autenticação

* **Tela de Login institucional**
  ![Tela de Login](./docs/screen-prints/screen-login.png)

### 2. Visão do Aluno

* **Painel do Aluno (Minhas Solicitações de Estágio)**
  ![Painel do Aluno](./docs/screen-prints/screen-aluno-painel.png)

* **Formulário de Nova Solicitação de Estágio e Plano de Atividades**
  ![Nova Solicitação](./docs/screen-prints/screen-aluno-novaSolicitacao.png)

* **Dossiê em Rascunho — Envio de documentos (TCE/PAE) e submissão do processo**
  ![Dossiê do Aluno](./docs/screen-prints/screen-aluno-dossieEnviarSolicitacao-anexarTCE.png)

### 3. Visão da Secretaria / Setor de Estágios

* **Fila da Secretaria (Consulta e filtros por status, curso e protocolo)**
  ![Painel da Secretaria](./docs/screen-prints/screen-secretaria-painel.png)

* **Dossiê recebido — Início da conferência documental**
  ![Conferência Documental](./docs/screen-prints/screen-secretaria-dossieEnviarConferencia.png)

* **Gerenciamento de Cadastros e Parâmetros (Alunos, Cursos e Concedentes)**
  ![Cadastros e Parâmetros](./docs/screen-prints/screen-secretariaAdmin-gerenciarCadastros.png)

### 4. Visão do Professor Responsável

* **Painel do Professor Responsável**
  ![Painel do Professor](./docs/screen-prints/screen-professor-painel.png)

* **Dossiê em Análise do Professor — Conferência dos documentos aprovados e emissão de parecer**
  ![Dossiê do Professor](./docs/screen-prints/screen-professor-dossie.png)

### 5. Visão da Coordenação de Curso

* **Painel da Coordenação de Curso**
  ![Painel da Coordenação](./docs/screen-prints/screen-coordenacao-painel.png)

* **Dossiê em Análise da Coordenação — Histórico de pareceres e decisão acadêmica**
  ![Dossiê da Coordenação](./docs/screen-prints/screen-coordenacao-dossieAnalise.png)

### 6. Visão da Direção da Unidade

* **Painel da Direção da Unidade (Fila de dossiês aguardando formalização)**
  ![Painel da Direção](./docs/screen-prints/screen-direcao-painel.png)

* **Dossiê Aguardando Assinatura — Registro de ciência institucional simulada**
  ![Dossiê da Direção](./docs/screen-prints/screen-direcao-dossieAssinatura.png)