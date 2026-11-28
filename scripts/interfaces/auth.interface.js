/**
 * @typedef {Object} LoginPayload
 * @property {string} email
 * @property {string} password
 *
 * @typedef {Object} LoginUsuario
 * @property {number} id
 * @property {string} nome
 * @property {string} email
 * @property {import("./domain.interface.js").PerfilUsuario} perfil
 * @property {boolean} ativo
 * @property {number} [aluno_id]
 *
 * @typedef {Object} LoginResponse
 * @property {string} token
 * @property {LoginUsuario} usuario
 */
