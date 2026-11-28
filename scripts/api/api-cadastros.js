import { apiRequest } from "./api-client.js";
import {
  requireBoolean,
  requireInteger,
  requireText,
} from "../service/api-payload.service.js";

const PERFIS_CURSOS = ["SECRETARIA", "COORDENACAO", "ADMIN"];
const PERFIS_CONCEDENTES = ["SECRETARIA", "ADMIN"];

export async function listarCursosParametros(usuario) {
  if (!PERFIS_CURSOS.includes(usuario.perfil)) {
    return { ok: false, mensagem: "Acesso negado." };
  }

  try {
    return { ok: true, cursos: await apiRequest("/cursos") };
  } catch (erro) {
    return { ok: false, mensagem: erro.message };
  }
}

export async function criarCurso(usuario, dados) {
  if (!PERFIS_CURSOS.includes(usuario.perfil)) {
    return { ok: false, mensagem: "Acesso negado." };
  }

  try {
    const payload = {
      nome: requireText(dados.nome, "Nome do curso", { maxLength: 255 }),
      carga_horaria_estagio: requireInteger(
        dados.cargaHorariaEstagio,
        "Carga horária",
        { positive: true }
      ),
      permite_equiparacao: requireBoolean(
        dados.permiteEquiparacao,
        "Permite equiparação"
      ),
    };
    const resultado = await apiRequest("/cursos", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return { ok: true, curso: resultado.curso || resultado };
  } catch (erro) {
    return { ok: false, mensagem: erro.message };
  }
}

export async function atualizarParametroCurso(usuario, cursoId, permiteEquiparacao) {
  if (!PERFIS_CURSOS.includes(usuario.perfil)) {
    return { ok: false, mensagem: "Acesso negado." };
  }

  try {
    const cursos = await apiRequest("/cursos");
    const curso = cursos.find(
      (item) => item.id === requireInteger(cursoId, "Curso", { positive: true })
    );
    if (!curso) return { ok: false, mensagem: "Curso não encontrado." };

    /** @type {import("../interfaces/curso.interface.js").AtualizarCursoPayload} */
    const payload = {
      carga_horaria_estagio: requireInteger(
        curso.carga_horaria_estagio,
        "Carga horária",
        { positive: true }
      ),
      permite_equiparacao: requireBoolean(
        permiteEquiparacao,
        "Permite equiparação"
      ),
    };
    const atualizada = await apiRequest(`/cursos/${encodeURIComponent(curso.nome)}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    return { ok: true, curso: atualizada.curso || atualizada };
  } catch (erro) {
    return { ok: false, mensagem: erro.message };
  }
}

export async function listarConcedentes() {
  try {
    return { ok: true, concedentes: await apiRequest("/concedentes") };
  } catch (erro) {
    return { ok: false, mensagem: erro.message };
  }
}

export async function criarConcedente(usuario, dados) {
  if (!PERFIS_CONCEDENTES.includes(usuario.perfil)) {
    return { ok: false, mensagem: "Acesso negado." };
  }

  try {
    const payload = {
      razao_social: requireText(dados.razaoSocial, "Razão social", { maxLength: 255 }),
      identificador: requireText(dados.identificador, "Identificador", { maxLength: 100 }),
      contato: requireText(dados.contato, "Contato", { maxLength: 255 }),
      situacao_convenio_declarada: requireText(
        dados.situacaoConvenio || "NAO_INFORMADO",
        "Situação do convênio",
        { maxLength: 100 }
      ),
    };
    const concedente = await apiRequest("/concedentes", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return { ok: true, concedente };
  } catch (erro) {
    return { ok: false, mensagem: erro.message };
  }
}

export async function atualizarConcedente(usuario, id, dados) {
  if (!PERFIS_CONCEDENTES.includes(usuario.perfil)) {
    return { ok: false, mensagem: "Acesso negado." };
  }

  try {
    const payload = {
      razao_social: requireText(dados.razaoSocial, "Razão social", { maxLength: 255 }),
      identificador: requireText(dados.identificador, "Identificador", { maxLength: 100 }),
      contato: requireText(dados.contato, "Contato", { maxLength: 255 }),
      situacao_convenio_declarada: requireText(
        dados.situacaoConvenio || "NAO_INFORMADO",
        "Situação do convênio",
        { maxLength: 100 }
      ),
    };
    const concedente = await apiRequest(
      `/concedentes/${requireInteger(id, "Concedente", { positive: true })}`,
      { method: "PATCH", body: JSON.stringify(payload) }
    );
    return { ok: true, concedente };
  } catch (erro) {
    return { ok: false, mensagem: erro.message };
  }
}
