/**
 * @typedef {object} Notificacao
 * @property {number} id
 * @property {number} solicitacao_id
 * @property {string} titulo
 * @property {string} mensagem
 * @property {string} status_solicitacao
 * @property {string} criada_em
 * @property {string | null} lida_em
 */

/**
 * @typedef {object} ListaNotificacoes
 * @property {Notificacao[]} notificacoes
 * @property {number} nao_lidas
 */

export {};
