import { apiRequest, ApiRequestError } from "./api-client.js";
import { PERFIS } from "../service/auth.service.js";
import {
  requireEnum,
  requireInteger,
  requireNullableInteger,
} from "../service/api-payload.service.js";

function obterAlunoId(usuario) {
  const alunoId = usuario?.alunoId;
  if (!Number.isInteger(alunoId) || alunoId <= 0) {
    throw new Error(
      "A API não informou o ID do cadastro de aluno associado à sessão. Faça login novamente ou contate o suporte."
    );
  }
  return alunoId;
}

async function enriquecerSolicitacao(solicitacao) {
  const alunoId = requireInteger(solicitacao.aluno_id, "Aluno", { positive: true });
  const aluno = await apiRequest(`/alunos/${alunoId}`);
  const cursos = await apiRequest("/cursos");
  const curso = cursos.find((item) => item.id === aluno.curso_id)?.nome || "";

  let concedente = "Concedente não informado";
  if (solicitacao.concedente_id !== null) {
    const concedenteId = requireInteger(
      solicitacao.concedente_id,
      "Concedente",
      { positive: true }
    );
    const empresa = await apiRequest(`/concedentes/${concedenteId}`);
    concedente = empresa.razao_social;
  }

  return {
    ...solicitacao,
    id: String(solicitacao.id),
    alunoId,
    alunoNome: `Aluno ${alunoId}`,
    matricula: aluno.matricula,
    curso,
    concedente,
    criadaEm: solicitacao.criada_em,
    enviadaEm: solicitacao.enviada_em,
    protocolo: solicitacao.protocolo,
    seguroStatus: solicitacao.seguro_status,
    seguroResponsavel: solicitacao.seguro_responsavel,
  };
}

export async function listarCursos() {
  const cursos = await apiRequest("/cursos");
  return cursos.map((curso) => ({
    id: requireInteger(curso.id, "Curso", { positive: true }),
    nome: String(curso.nome),
    carga_horaria_estagio: requireInteger(
      curso.carga_horaria_estagio,
      "Carga horária",
      { positive: true }
    ),
    permite_equiparacao: typeof curso.permite_equiparacao === "boolean"
      ? curso.permite_equiparacao
      : curso.permite_equiparacao === 1,
  }));
}

export async function listarConcedentes() {
  const concedentes = await apiRequest("/concedentes");
  return concedentes.map((concedente) => ({
    ...concedente,
    id: requireInteger(concedente.id, "Concedente", { positive: true }),
  }));
}

export async function listarSolicitacoes(usuario, filtros = {}) {
  let solicitacoes;
  if (usuario.perfil === PERFIS.ALUNO) {
    const alunoId = obterAlunoId(usuario);
    solicitacoes = await apiRequest(`/solicitacoes/aluno/${alunoId}`);
  } else if (usuario.perfil === PERFIS.DIRECAO) {
    solicitacoes = await apiRequest("/solicitacoes/direcao");
  } else {
    solicitacoes = await apiRequest("/solicitacoes");
  }

  let resultado = await Promise.all(solicitacoes.map(enriquecerSolicitacao));

  if (filtros.status) {
    resultado = resultado.filter((item) => item.status === filtros.status);
  }
  if (filtros.curso) {
    const termo = filtros.curso.toLowerCase();
    resultado = resultado.filter((item) => item.curso.toLowerCase().includes(termo));
  }
  if (filtros.busca) {
    const termo = filtros.busca.toLowerCase();
    resultado = resultado.filter((item) =>
      [item.protocolo, item.id, item.alunoNome, item.concedente]
        .some((valor) => String(valor || "").toLowerCase().includes(termo))
    );
  }
  return resultado;
}

export async function obterSolicitacaoPorId(id, usuario) {
  try {
    const solicitacao = await apiRequest(`/solicitacoes/${id}`);
    const enriquecida = await enriquecerSolicitacao(solicitacao);
    return { ok: true, solicitacao: enriquecida };
  } catch (erro) {
    return { ok: false, mensagem: erro.message };
  }
}

export async function salvarSolicitacao(payload) {
  try {
    let solicitacao;

    if (payload.id) {
      /** @type {import("../interfaces/solicitacao.interface.js").AtualizarSolicitacaoPayload} */
      const body = {
        modalidade: requireEnum(
          payload.modalidade,
          ["ESTAGIO_REGULAR", "EQUIVALENCIA", "EQUIPARACAO"],
          "Modalidade"
        ),
        concedente_id: requireNullableInteger(payload.concedenteId, "Concedente"),
      };
      solicitacao = await apiRequest(`/solicitacoes/${payload.id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
    } else {
      /** @type {import("../interfaces/solicitacao.interface.js").CriarSolicitacaoPayload} */
      const body = {
        modalidade: requireEnum(
          payload.modalidade,
          ["ESTAGIO_REGULAR", "EQUIVALENCIA", "EQUIPARACAO"],
          "Modalidade"
        ),
        concedente_id: requireNullableInteger(payload.concedenteId, "Concedente"),
      };
      solicitacao = await apiRequest("/solicitacoes", {
        method: "POST",
        body: JSON.stringify(body),
      });
    }

    return {
      ok: true,
      solicitacao: await enriquecerSolicitacao(solicitacao),
    };
  } catch (erro) {
    return { ok: false, mensagem: erro.message };
  }
}

export async function listarDadosVinculadosSolicitacao(id) {
  const respostasVazias = new Set([
    "Nenhum documento encontrado para esta solicitação",
    "Nenhum parecer encontrado para esta solicitação",
    "Nenhum registro de hora encontrado para esta solicitação",
    "Nenhum relatório encontrado para esta solicitação",
    "Nenhum histórico encontrado para esta solicitação",
    "Plano de atividade não encontrado para esta solicitação",
  ]);
  const recursos = [
    ["documentos", `/documentos/solicitacao/${id}`],
    ["planoAtividade", `/planos-atividade/solicitacao/${id}`],
    ["pareceres", `/pareceres/solicitacao/${id}`],
    ["registrosHoras", `/registros-hora/solicitacao/${id}`],
    ["relatorios", `/relatorios/solicitacao/${id}`],
    ["historico", `/historico-status/solicitacao/${id}`],
    ["assinaturas", `/assinaturas-solicitacao/solicitacao/${id}`],
  ];

  const dados = await Promise.all(
    recursos.map(async ([nome, path]) => {
      try {
        return [nome, await apiRequest(path)];
      } catch (erro) {
        if (
          erro instanceof ApiRequestError &&
          erro.status === 404 &&
          respostasVazias.has(erro.message)
        ) {
          return [nome, nome === "planoAtividade" ? null : []];
        }
        throw erro;
      }
    })
  );
  return Object.fromEntries(dados);
}
