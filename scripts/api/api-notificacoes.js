import { apiRequest } from "./api-client.js";

/**
 * @returns {Promise<import("../interfaces/notificacao.interface.js").ListaNotificacoes>}
 */
export function obterNotificacoes() {
  return apiRequest("/notificacoes");
}

/**
 * @param {number} notificacaoId
 * @returns {Promise<import("../interfaces/notificacao.interface.js").Notificacao>}
 */
export function marcarNotificacaoComoLida(notificacaoId) {
  return apiRequest(`/notificacoes/${notificacaoId}/lida`, {
    method: "PATCH",
  });
}
