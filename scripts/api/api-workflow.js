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
        periodo_inicio: requireText(dados.periodoInicio, "Início do período"),
        periodo_fim: requireText(dados.periodoFim, "Fim do período"),
        arquivo_id: requireInteger(dados.arquivoId, "PDF do relatório", { positive: true }),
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

export async function avaliarRelatorio(id, usuario, dados) {
  if (usuario.perfil !== "PROFESSOR") {
    return { ok: false, mensagem: "Apenas o Professor pode avaliar relatórios." };
  }
  try {
    const resultado = requireEnum(
      dados.resultado,
      ["APROVADO", "SOLICITAR_AJUSTE"],
      "Resultado"
    );
    const justificativa = requireText(dados.justificativa, "Justificativa");
    const relatorio = await apiRequest(
      `/relatorios/${requireInteger(id, "Relatório", { positive: true })}/avaliacao`,
      {
        method: "POST",
        body: JSON.stringify({ resultado, justificativa }),
      }
    );
    return { ok: true, relatorio };
  } catch (error) {
    return { ok: false, mensagem: error.message };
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
      resultado: requireEnum(
        dados.resultado,
        ["APROVADO", "DEFERIDO", "DEFERIDO_PARCIALMENTE", "SOLICITAR_AJUSTE", "INDEFERIDO"],
        "Resultado"
      ),
      justificativa: requireText(dados.justificativa, "Justificativa"),
    };
    if (dados.horasReconhecidas !== undefined) {
      payload.horas_reconhecidas = requireInteger(
        dados.horasReconhecidas,
        "Horas reconhecidas",
        { positive: true }
      );
    }
    const parecer = await apiRequest("/pareceres", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return { ok: true, parecer };
  } catch (erro) {
    return { ok: false, mensagem: erro.message };
  }
}

export async function executarAcaoWorkflow(id, usuario, dados) {
  const perfisPermitidos = [
    "ALUNO",
    "SECRETARIA",
    "PROFESSOR",
    "COORDENACAO",
    "DIRECAO",
  ];
  if (!perfisPermitidos.includes(usuario.perfil)) {
    return { ok: false, mensagem: "Seu perfil não pode avançar esta solicitação." };
  }

  try {
    /** @type {import("../interfaces/workflow.interface.js").TransicaoSolicitacaoPayload} */
    const payload = {
      status_novo: requireEnum(
        dados.statusNovo,
        [
          "RASCUNHO",
          "ENVIADO",
          "EM_CONFERENCIA",
          "AGUARDANDO_CORRECAO",
          "EM_ANALISE_ACADEMICA",
          "EM_ANALISE_PROFESSOR",
          "EM_ANALISE_COORDENACAO",
          "AGUARDANDO_ASSINATURA",
          "FORMALIZADO",
          "EM_EXECUCAO",
          "EM_AVALIACAO_FINAL",
          "CONCLUIDO",
          "PARCIAL",
          "INDEFERIDO",
          "CANCELADO",
        ],
        "Status"
      ),
      motivo: requireText(dados.motivo, "Motivo"),
    };
    const resposta = await apiRequest(
      `/solicitacoes/${requireInteger(id, "Solicitação", { positive: true })}/transicoes`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
    return { ok: true, ...resposta };
  } catch (erro) {
    return { ok: false, mensagem: erro.message };
  }
}
