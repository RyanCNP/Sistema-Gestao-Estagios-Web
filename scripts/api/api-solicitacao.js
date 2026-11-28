import { apiRequest } from "./api-client.js";
import { PERFIS } from "../auth.js";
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
  let alunoNome = `Aluno ${solicitacao.aluno_id}`;
  let matricula = "";
  let curso = "";
  let concedente = `Concedente ${solicitacao.concedente_id || "não informado"}`;

  try {
    if (solicitacao.aluno_id) {
      const aluno = await apiRequest(`/alunos/${solicitacao.aluno_id}`);
      matricula = aluno.matricula;
      if (aluno.usuario_id) {
        try {
          const usuario = await apiRequest(`/usuarios/${aluno.usuario_id}`);
          alunoNome = usuario.nome;
        } catch {}
      }

      const cursos = await apiRequest("/cursos");
      curso = cursos.find((item) => item.id === aluno.curso_id)?.nome || "";
    }
  } catch {}

  try {
    if (solicitacao.concedente_id) {
      const empresa = await apiRequest(`/concedentes/${solicitacao.concedente_id}`);
      concedente = empresa.razao_social;
    }
  } catch {}

  return {
    ...solicitacao,
    id: String(solicitacao.id),
    alunoId: solicitacao.aluno_id,
    alunoNome,
    matricula,
    curso,
    concedente,
    criadaEm: solicitacao.criada_em,
    enviadaEm: solicitacao.enviada_em,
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
      [item.id, item.alunoNome, item.concedente]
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

export async function salvarSolicitacao(payload, usuario, { enviar = false } = {}) {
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
      const alunoId = requireInteger(obterAlunoId(usuario), "Aluno", { positive: true });
      /** @type {import("../interfaces/solicitacao.interface.js").CriarSolicitacaoPayload} */
      const body = {
        aluno_id: alunoId,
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
      enviada: enviar,
    };
  } catch (erro) {
    return { ok: false, mensagem: erro.message };
  }
}

export async function listarDadosVinculadosSolicitacao(id) {
  const recursos = [
    ["documentos", `/documentos/solicitacao/${id}`],
    ["pareceres", `/pareceres/solicitacao/${id}`],
    ["registrosHoras", `/registros-hora/solicitacao/${id}`],
    ["relatorios", `/relatorios/solicitacao/${id}`],
    ["historico", `/historico-status/solicitacao/${id}`],
  ];

  const resultado = {};
  await Promise.all(recursos.map(async ([nome, path]) => {
    try {
      resultado[nome] = await apiRequest(path);
    } catch {
      resultado[nome] = [];
    }
  }));
  return resultado;
}
