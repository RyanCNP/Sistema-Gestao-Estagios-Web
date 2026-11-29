import { apiRequest, apiRequestBlob } from "./api-client.js";

export const MAX_PDF_SIZE_BYTES = 10 * 1024 * 1024;

/**
 * @param {number|string} solicitacaoId
 * @param {import("../interfaces/documento.interface.js").TipoDocumento} tipo
 * @param {File} arquivo
 */
export function enviarDocumento(solicitacaoId, tipo, arquivo) {
  const body = new FormData();
  body.append("tipo", tipo);
  body.append("arquivo", arquivo, arquivo.name);
  return apiRequest(`/documentos/solicitacao/${solicitacaoId}`, {
    method: "POST",
    body,
  });
}

/**
 * @param {number|string} documentoId
 * @param {import("../interfaces/documento.interface.js").ResultadoAvaliacaoDocumento} resultado
 * @param {string} justificativa
 */
export function registrarAvaliacaoDocumento(
  documentoId,
  resultado,
  justificativa
) {
  return apiRequest(`/documentos/${documentoId}/avaliacoes`, {
    method: "POST",
    body: JSON.stringify({ resultado, justificativa }),
  });
}

/**
 * @param {number|string} documentoId
 * @returns {Promise<Blob>}
 */
export function baixarDocumento(documentoId) {
  return apiRequestBlob(`/documentos/${documentoId}/arquivo`);
}
