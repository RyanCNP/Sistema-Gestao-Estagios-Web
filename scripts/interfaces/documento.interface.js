/**
 * @typedef {"TCE"|"PAE"|"COMPROVANTE_VINCULO"|"RELATORIO_ORIENTADOR"|"COMPROVANTE_SEGURO"|"RELATORIO_PARCIAL"|"RELATORIO_FINAL"|"OUTRO"} TipoDocumento
 */

/**
 * @typedef {"APROVADO" | "AJUSTE_NECESSARIO"} ResultadoAvaliacaoDocumento
 */

/**
 * @typedef {object} AvaliacaoDocumento
 * @property {number} id
 * @property {number} documento_id
 * @property {number} avaliador_id
 * @property {string} perfil_avaliador
 * @property {ResultadoAvaliacaoDocumento} resultado
 * @property {string} justificativa
 * @property {string} data_hora
 * @property {{id: number, nome: string, perfil: string}} [avaliador]
 */

/**
 * @typedef {object} Documento
 * @property {number} id
 * @property {number} solicitacao_id
 * @property {TipoDocumento} tipo
 * @property {string} nome_arquivo
 * @property {number} enviado_por
 * @property {string} data_envio
 * @property {AvaliacaoDocumento[]} [avaliacoes]
 */

export {};
