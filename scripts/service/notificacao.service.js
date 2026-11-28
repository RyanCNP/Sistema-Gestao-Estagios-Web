import { API_BASE_URL } from "./enviroment.service.js";
import {
  marcarNotificacaoComoLida,
  obterNotificacoes,
} from "../api/api-notificacoes.js";
import {
  fecharPainelNotificacoes,
  renderNotificacoes,
} from "../../screens/notificacoes.js";

/** @typedef {import("../interfaces/notificacao.interface.js").Notificacao} Notificacao */
/** @typedef {{ on(event: string, callback: (payload?: unknown) => void): void, disconnect(): void }} SocketIoClient */
/** @typedef {(url: string, options: { auth: { token: string } }) => SocketIoClient} SocketIoFactory */

/** @type {SocketIoClient | null} */
let socket = null;
/** @type {string | null} */
let activeToken = null;
/** @type {Notificacao[]} */
let notifications = [];
let unreadCount = 0;
let navigateTo = null;
let showAlert = null;
let listenersInitialized = false;
/** @type {Promise<SocketIoFactory> | null} */
let socketLibraryPromise = null;

function isNotification(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    Number.isSafeInteger(value.id) &&
    Number.isSafeInteger(value.solicitacao_id) &&
    typeof value.titulo === "string" &&
    typeof value.mensagem === "string" &&
    typeof value.status_solicitacao === "string" &&
    typeof value.criada_em === "string" &&
    (typeof value.lida_em === "string" || value.lida_em === null)
  );
}

function render() {
  renderNotificacoes(notifications, unreadCount);
}

async function refreshNotifications() {
  const response = await obterNotificacoes();
  if (
    !response ||
    !Array.isArray(response.notificacoes) ||
    !Number.isSafeInteger(response.nao_lidas) ||
    response.nao_lidas < 0 ||
    !response.notificacoes.every(isNotification)
  ) {
    throw new Error("A API retornou um formato inválido para as notificações.");
  }

  notifications = response.notificacoes;
  unreadCount = response.nao_lidas;
  render();
}

function loadSocketIo() {
  /** @type {Window & { io?: SocketIoFactory }} */
  const browserWindow = window;
  if (typeof browserWindow.io === "function") {
    return Promise.resolve(browserWindow.io);
  }
  if (socketLibraryPromise) return socketLibraryPromise;

  socketLibraryPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `${API_BASE_URL.replace(/\/$/, "")}/socket.io/socket.io.js`;
    script.async = true;
    script.onload = () => {
      if (typeof browserWindow.io !== "function") {
        socketLibraryPromise = null;
        reject(new Error("O cliente Socket.IO não foi carregado pela API."));
        return;
      }
      resolve(browserWindow.io);
    };
    script.onerror = () => {
      socketLibraryPromise = null;
      reject(new Error("Não foi possível carregar o cliente Socket.IO."));
    };
    document.head.append(script);
  });
  return socketLibraryPromise;
}

function addNotification(payload) {
  if (!isNotification(payload)) {
    console.error("A API enviou uma notificação em formato inválido.");
    return;
  }
  if (notifications.some((notification) => notification.id === payload.id)) return;

  notifications = [payload, ...notifications].slice(0, 50);
  unreadCount += payload.lida_em ? 0 : 1;
  render();
}

async function handleNotificationClick(event) {
  const target = event.target.closest("button[data-notification-id]");
  if (!target) return;

  const notificationId = Number(target.dataset.notificationId);
  const notification = notifications.find((item) => item.id === notificationId);
  if (!notification) return;

  target.disabled = true;
  try {
    if (!notification.lida_em) {
      const updatedNotification = await marcarNotificacaoComoLida(notificationId);
      if (!isNotification(updatedNotification)) {
        throw new Error("A API retornou uma notificação inválida.");
      }
      notifications = notifications.map((item) =>
        item.id === notificationId ? updatedNotification : item
      );
      unreadCount = Math.max(0, unreadCount - 1);
      render();
    }

    fecharPainelNotificacoes();
    await navigateTo?.("detalhe", {
      solicitacaoId: notification.solicitacao_id,
    });
  } catch (error) {
    target.disabled = false;
    showAlert?.(error.message, "error");
  }
}

function initializeNotificationEvents() {
  if (listenersInitialized) return;
  document
    .getElementById("notification-list")
    ?.addEventListener("click", handleNotificationClick);
  listenersInitialized = true;
}

export async function iniciarNotificacoes({ token, navegarPara, mostrarAlerta }) {
  if (!token || token === activeToken) return;

  pararNotificacoes();
  activeToken = token;
  navigateTo = navegarPara;
  showAlert = mostrarAlerta;
  initializeNotificationEvents();

  try {
    await refreshNotifications();
  } catch (error) {
    if (activeToken === token) activeToken = null;
    throw error;
  }
  if (activeToken !== token) return;

  try {
    const io = await loadSocketIo();
    if (activeToken !== token) return;
    socket = io(API_BASE_URL, { auth: { token } });
    socket.on("notificacao:nova", (payload) => {
      if (activeToken === token) addNotification(payload);
    });
    socket.on("connect", () => {
      if (activeToken !== token) return;
      void refreshNotifications().catch((error) => {
        console.error("Falha ao atualizar notificações após reconectar", error);
      });
    });
    socket.on("connect_error", (error) => {
      if (activeToken === token) {
        console.error("Falha na conexão Socket.IO de notificações", error);
      }
    });
  } catch (error) {
    console.error("Notificações em tempo real indisponíveis", error);
    mostrarAlerta?.(
      "Notificações em tempo real indisponíveis. O histórico continua acessível.",
      "warning"
    );
  }
}

export function pararNotificacoes() {
  socket?.disconnect();
  socket = null;
  activeToken = null;
  notifications = [];
  unreadCount = 0;
  navigateTo = null;
  showAlert = null;
  render();
}
