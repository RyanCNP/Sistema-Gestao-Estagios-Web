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
 * @property {string} periodo_inicio
 * @property {string} periodo_fim
 * @property {number} arquivo_id
 *
 * @typedef {Object} ParecerPayload
 * @property {number} solicitacao_id
 * @property {string} resultado
 * @property {string} justificativa
 * @property {number} [horas_reconhecidas]
 *
 * @typedef {Object} TransicaoSolicitacaoPayload
 * @property {import("./domain.interface.js").StatusSolicitacao} status_novo
 * @property {string} motivo
 */

/**
 * @typedef {"APROVADO"|"SOLICITAR_AJUSTE"} ResultadoAvaliacaoRelatorio
 */
