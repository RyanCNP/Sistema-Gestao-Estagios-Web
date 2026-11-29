/**
 * @typedef {Object} Usuario
 * @property {number} id
 * @property {string} nome
 * @property {string} email
 * @property {import("./domain.interface.js").PerfilUsuario} perfil
 * @property {boolean} ativo
 * @property {number} [aluno_id]
 *
 * @typedef {Object} CriarUsuarioPayload
 * @property {string} nome
 * @property {string} email
 * @property {string} password
 * @property {import("./domain.interface.js").PerfilUsuario} perfil
 * @property {boolean} ativo
 */
