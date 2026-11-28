/**
 * @typedef {Object} RegistroHoraPayload
 * @property {number} solicitacao_id
 * @property {string} data
 * @property {number} horas
 * @property {string} descricao
 *
 * @typedef {Object} RelatorioPayload
 * @property {number} solicitacao_id
 * @property {import("./domain.interface.js").TipoRelatorio} tipo
 * @property {string} periodo
 * @property {number|null} arquivo_id
 *
 * @typedef {Object} ParecerPayload
 * @property {number} solicitacao_id
 * @property {string} resultado
 * @property {string} justificativa
 */
