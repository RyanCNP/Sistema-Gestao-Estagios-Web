import { apiRequest } from "./api-client.js";
import {
  requireEnum,
  requireInteger,
  requireText,
} from "../service/api-payload.service.js";

export async function registrarHorasERelatorio(id, usuario, dados) {
  if (usuario.perfil !== "ALUNO") {
    return { ok: false, mensagem: "Apenas o aluno titular pode registrar acompanhamento." };
  }

  try {
    const solicitacaoId = requireInteger(id, "Solicitação", { positive: true });
    const horas = requireInteger(dados.horas || 0, "Horas");
    if (horas > 0) {
      /** @type {import("../interfaces/workflow.interface.js").RegistroHoraPayload} */
      const payload = {
        solicitacao_id: solicitacaoId,
        data: new Date().toISOString(),
        horas,
        descricao: requireText(dados.descricao || "Atividades supervisionadas", "Descrição"),
      };
      await apiRequest("/registros-hora", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    }

    if (dados.tipoRelatorio) {
      /** @type {import("../interfaces/workflow.interface.js").RelatorioPayload} */
      const payload = {
        solicitacao_id: solicitacaoId,
        tipo: requireEnum(dados.tipoRelatorio, ["PARCIAL", "FINAL", "PERIODICO"], "Tipo de relatório"),
        periodo: requireText(dados.periodo || "Período atual", "Período", { maxLength: 100 }),
        arquivo_id: null,
      };
      await apiRequest("/relatorios", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    }

    return { ok: true };
  } catch (erro) {
    return { ok: false, mensagem: erro.message };
  }
}

export async function criarParecer(id, usuario, dados) {
  if (!["PROFESSOR", "COORDENACAO"].includes(usuario.perfil)) {
    return { ok: false, mensagem: "Seu perfil não pode emitir parecer." };
  }

  try {
    /** @type {import("../interfaces/workflow.interface.js").ParecerPayload} */
    const payload = {
      solicitacao_id: requireInteger(id, "Solicitação", { positive: true }),
      resultado: requireText(dados.resultado, "Resultado", { maxLength: 100 }),
      justificativa: requireText(dados.justificativa, "Justificativa"),
    };
    const parecer = await apiRequest("/pareceres", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return { ok: true, parecer };
  } catch (erro) {
    return { ok: false, mensagem: erro.message };
  }
}

export async function executarAcaoWorkflow() {
  return {
    ok: false,
    mensagem: "A API não disponibiliza endpoint para transição de status neste momento.",
  };
}
