# Sistema-Gestao-Estagios-Web
Interface web responsiva do Sistema de Gestão de Estágios Supervisionados (Fatec Votorantim - Benedicto Pagliato).

## Notificações

O sino do cabeçalho lista as notificações persistidas do usuário autenticado.
Atualizações em tempo real usam Socket.IO; configure a URL da API em
`scripts/service/enviroment.service.js` e inclua a origem desta aplicação em
`WEB_ORIGINS` na API. O envio opcional de e-mail é configurado somente no
backend pelas variáveis SMTP do `.env`.
