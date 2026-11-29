const listElement = () => document.getElementById("notification-list");
const countElement = () => document.getElementById("notification-count");
const menuElement = () => document.getElementById("session-notifications");

export function renderNotificacoes(notificacoes, naoLidas) {
  const list = listElement();
  const count = countElement();
  if (!list || !count) return;

  count.textContent = naoLidas > 99 ? "99+" : String(naoLidas);
  count.hidden = naoLidas < 1;
  list.replaceChildren();

  if (notificacoes.length === 0) {
    const emptyItem = document.createElement("li");
    emptyItem.className = "notification-empty";
    emptyItem.textContent = "Você não possui notificações.";
    list.append(emptyItem);
    return;
  }

  notificacoes.forEach((notificacao) => {
    const item = document.createElement("li");
    item.className = "notification-entry";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "notification-entry-button";
    button.dataset.notificationId = String(notificacao.id);
    button.dataset.solicitacaoId = String(notificacao.solicitacao_id);
    button.classList.toggle("is-unread", !notificacao.lida_em);

    const title = document.createElement("strong");
    title.textContent = notificacao.titulo;
    const message = document.createElement("span");
    message.textContent = notificacao.mensagem;
    const date = document.createElement("small");
    date.textContent = new Date(notificacao.criada_em).toLocaleString("pt-BR");

    button.append(title, message, date);
    item.append(button);
    list.append(item);
  });
}

export function fecharPainelNotificacoes() {
  const menu = menuElement();
  if (menu) menu.open = false;
}
