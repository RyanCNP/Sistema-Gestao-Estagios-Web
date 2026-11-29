import { apiRequest } from "./api-client.js";
import { requireEnum, requireText } from "../service/api-payload.service.js";

export function registrarSituacaoSeguro(solicitacaoId, status, responsavel) {
  const seguroStatus = requireEnum(
    status,
    ["PENDENTE", "CONFIRMADO"],
    "Situação do seguro"
  );
  /** @type {import("../interfaces/seguro.interface.js").AtualizarSeguroPayload} */
  const payload = {
    seguro_status: seguroStatus,
    seguro_responsavel:
      seguroStatus === "CONFIRMADO"
        ? requireText(responsavel, "Responsável pelo seguro", {
            maxLength: 255,
          })
        : null,
  };
  return apiRequest(`/solicitacoes/${solicitacaoId}/seguro`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}
