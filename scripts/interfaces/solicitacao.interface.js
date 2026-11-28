/**
 * @typedef {Object} Solicitacao
 * @property {number} id
 * @property {number} aluno_id
 * @property {number|null} concedente_id
 * @property {import("./domain.interface.js").ModalidadeEstagio} modalidade
 * @property {import("./domain.interface.js").StatusSolicitacao} status
 * @property {string} criada_em
 * @property {string|null} enviada_em
 *
 * @typedef {Object} CriarSolicitacaoPayload
 * @property {number} aluno_id
 * @property {import("./domain.interface.js").ModalidadeEstagio} modalidade
 * @property {number|null} concedente_id
 *
 * @typedef {Object} AtualizarSolicitacaoPayload
 * @property {import("./domain.interface.js").ModalidadeEstagio} [modalidade]
 * @property {number|null} [concedente_id]
 */
