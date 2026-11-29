import { apiRequest } from "./api-client.js";

/** @returns {Promise<import("../interfaces/auditoria.interface.js").Auditoria[]>} */
export function listarAuditorias(limit = 100) {
  const parsedLimit = Number(limit);
  if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 500) {
    throw new Error("O limite de auditoria deve estar entre 1 e 500.");
  }
  return apiRequest(`/auditorias?limit=${parsedLimit}`);
}
