import { apiRequest, ApiRequestError } from "./api-client.js";
import {
  requireInteger,
  requireText,
} from "../service/api-payload.service.js";

export async function obterPlanoAtividadePorSolicitacao(solicitacaoId) {
  try {
    return await apiRequest(
      `/planos-atividade/solicitacao/${requireInteger(solicitacaoId, "Solicitação", { positive: true })}`
    );
  } catch (error) {
    if (
      error instanceof ApiRequestError &&
      error.status === 404 &&
      error.message === "Plano de atividade não encontrado para esta solicitação"
    ) {
      return null;
    }
    throw error;
  }
}

export async function salvarPlanoAtividade(solicitacaoId, dados, planoId) {
  const id = requireInteger(solicitacaoId, "Solicitação", { positive: true });
  /** @type {import("../interfaces/plano-atividade.interface.js").PlanoAtividadePayload} */
  const payload = {
    solicitacao_id: id,
    descricao: requireText(dados.descricao, "Descrição das atividades"),
    tecnicas: requireText(dados.tecnicas, "Técnicas e competências"),
    periodo_inicio: requireText(dados.periodo_inicio, "Data inicial"),
    periodo_fim: requireText(dados.periodo_fim, "Data final"),
    horas_previstas: requireInteger(
      Number(dados.horas_previstas),
      "Horas previstas",
      { positive: true }
    ),
  };
  const existingPlan = planoId
    ? requireInteger(planoId, "Plano de atividade", { positive: true })
    : null;
  return apiRequest(
    existingPlan ? `/planos-atividade/${existingPlan}` : "/planos-atividade",
    {
      method: existingPlan ? "PATCH" : "POST",
      body: JSON.stringify(payload),
    }
  );
}
