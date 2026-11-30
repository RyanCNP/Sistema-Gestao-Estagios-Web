# Sistema de Gestão de Estágios — Web

Interface web responsiva para o Sistema de Gestão de Estágios Supervisionados
da Fatec Votorantim. A aplicação usa JavaScript com módulos ES nativos e é
servida como conteúdo estático; não há etapa de compilação nem framework de UI.

## Requisitos

- Node.js e npm.
- A [API](https://github.com/RyanCNP/Sistema-Gestao-Estagios-API#readme)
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

- `scripts/api/` contém módulos de integração separados por recurso. Cada tela
  importa somente as operações de que precisa; `api-client.js` centraliza
  transporte HTTP, token e erros, não os endpoints.
- `scripts/service/` reúne autenticação e sessão, configuração da API,
  validação de payloads e coordenação das notificações.
- `scripts/interfaces/` descreve contratos com JSDoc para dados enviados e
  recebidos pela API.
- `screens/` contém uma tela por fluxo. As telas administrativas e de
  notificações têm módulos próprios para manter as responsabilidades menores.
- `scripts/router.js` controla navegação, acesso visual por perfil e renderização
  das telas; `scripts/utils.js` reúne utilitários compartilhados.
- `styles/` separa estilos base, layout e componentes.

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

## Limitações do protótipo

O sistema usa protocolo interno e decisões/documentos com conferência humana.
A ciência da Direção é demonstrativa e não substitui assinatura oficial,
trâmite pelo SEI ou integração institucional. Exportações e indicadores
analíticos permanecem fora do escopo obrigatório deste MVP.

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
  ![Dossiê do Aluno](./docs/screen-prints/screen-aluno-dossieEnviarSolicitacao-anexarTCE.jpg)

### 3. Visão da Secretaria / Setor de Estágios

* **Fila da Secretaria (Consulta e filtros por status, curso e protocolo)**
  ![Painel da Secretaria](./docs/screen-prints/screen-secretaria-painel.png)
* **Dossiê recebido — Início da conferência documental**
  ![Dossiê Secretaria](./docs/screen-prints/screen-secretaria-dossieEnviarConferencia.jpg)
* **Gerenciamento de Cadastros e Parâmetros (Alunos, Cursos e Concedentes)**
  ![Gerenciar Cadastros](./docs/screen-prints/screen-secretariaAdmin-gerenciarCadastros.jpg)

### 4. Visão do Professor Responsável

* **Painel do Professor Responsável**
  ![Painel do Professor](./docs/screen-prints/screen-professor-painel.png)
* **Dossiê em Análise do Professor — Conferência dos documentos aprovados e emissão de parecer**
  ![Dossiê Professor](./docs/screen-prints/screen-professor-dossie.jpg)

### 5. Visão da Coordenação de Curso

* **Painel da Coordenação de Curso**
  ![Painel da Coordenação](./docs/screen-prints/screen-coordenacao-painel.png)
* **Dossiê em Análise da Coordenação — Histórico de pareceres e decisão acadêmica**
  ![Dossiê Coordenação](./docs/screen-prints/screen-coordenacao-dossieAnalise.jpg)

### 6. Visão da Direção da Unidade

* **Painel da Direção da Unidade (Fila de dossiês aguardando formalização)**
  ![Painel da Direção](./docs/screen-prints/screen-direcao-painel.png)
* **Dossiê Aguardando Assinatura — Registro de ciência institucional simulada**
  ![Dossiê Direção](./docs/screen-prints/screen-direcao-dossieAssinatura.jpg)