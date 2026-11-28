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
    api-notificacoes.js
    api-solicitacao.js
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

```text
index.html → scripts/router.js → screens/ → scripts/api/<recurso>.js
                                      → scripts/service/
scripts/api/<recurso>.js → scripts/api/api-client.js → API REST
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
| Direção | Registra ciência simulada na etapa de formalização. |
| Administrador técnico | Gerencia contas e cadastros administrativos, sem acesso ao dossiê acadêmico. |

Esses controles melhoram a navegação, mas não são uma barreira de segurança:
a API continua responsável por autenticação, autorização, propriedade dos
dados e validação das transições.

## Documentos

O Aluno pode anexar PDFs de até 10 MiB no rascunho ou ao corrigir uma
solicitação. A Secretaria registra a conferência manual durante a etapa
documental; o front exibe os resultados e o histórico, além de permitir baixar
arquivos conforme as permissões da API. Se uma nova versão for enviada após
ajuste acadêmico, o fluxo a encaminha novamente à Secretaria antes da análise.
A aplicação não valida conteúdo ou assinaturas automaticamente. Consulte o
README da API para os endpoints, armazenamento privado e migration necessária.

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

O front depende dos recursos disponíveis na API. As etapas de avaliação final
e encerramento documental ainda não estão disponíveis. A ciência da Direção é
demonstrativa e não substitui assinatura oficial ou trâmite pelo SEI.
