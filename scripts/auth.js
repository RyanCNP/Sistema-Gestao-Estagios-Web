import { apiRequest } from "./api/api-client.js";
import {
  requireEnum,
  requireInteger,
  requireText,
} from "./service/api-payload.service.js";

export const SESSION_KEY = "estagios_session_v1";

export const PERFIS = Object.freeze({
  ALUNO: "ALUNO",
  SECRETARIA: "SECRETARIA",
  PROFESSOR: "PROFESSOR",
  COORDENACAO: "COORDENACAO",
  DIRECAO: "DIRECAO",
  ADMIN: "ADMIN",
});

export const PERFIL_LABELS = Object.freeze({
  ALUNO: "Aluno",
  SECRETARIA: "Secretaria / Setor de Estágios",
  PROFESSOR: "Professor responsável",
  COORDENACAO: "Coordenação",
  DIRECAO: "Direção",
  ADMIN: "Administrador técnico",
});

export function getSessao() {
  try {
    const sessao = JSON.parse(sessionStorage.getItem(SESSION_KEY));
    if (!sessao?.token || !sessao?.usuario?.perfil) return null;
    return sessao;
  } catch {
    return null;
  }
}

export function isAutenticado() {
  return Boolean(getSessao());
}

export async function loginComCredenciais(email, senha) {
  try {
    /** @type {import("./interfaces/auth.interface.js").LoginPayload} */
    const payload = {
      email: requireText(email, "E-mail", { maxLength: 254 }).toLowerCase(),
      password: requireText(senha, "Senha", { maxLength: 1024 }),
    };
    const resultado = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    const sessao = {
      token: resultado.token,
      loginEm: new Date().toISOString(),
      usuario: {
        ...resultado.usuario,
        id: requireInteger(resultado.usuario.id, "Usuário", { positive: true }),
        nome: requireText(resultado.usuario.nome, "Nome"),
        email: requireText(resultado.usuario.email, "E-mail").toLowerCase(),
        perfil: requireEnum(
          resultado.usuario.perfil,
          ["ALUNO", "SECRETARIA", "PROFESSOR", "COORDENACAO", "DIRECAO", "ADMIN"],
          "Perfil"
        ),
        ativo: resultado.usuario.ativo === true,
      },
    };

    sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessao));

    if (
      resultado.usuario.perfil === PERFIS.ALUNO &&
      resultado.usuario.aluno_id !== undefined
    ) {
      try {
        const alunoId = requireInteger(
          resultado.usuario.aluno_id,
          "ID do cadastro de aluno",
          { positive: true }
        );
        const [aluno, cursos] = await Promise.all([
          apiRequest(`/alunos/${alunoId}`),
          apiRequest("/cursos"),
        ]);
        sessao.usuario = {
          ...sessao.usuario,
          alunoId,
          matricula: aluno.matricula,
          cursoId: aluno.curso_id,
          curso: cursos.find((curso) => curso.id === aluno.curso_id)?.nome || "",
          situacaoMatricula: aluno.situacao_matricula,
        };
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessao));
      } catch (erro) {
        sessionStorage.removeItem(SESSION_KEY);
        return { ok: false, mensagem: erro.message };
      }
    }

    return { ok: true, sessao };
  } catch (erro) {
    return { ok: false, mensagem: erro.message };
  }
}

export function logout() {
  sessionStorage.removeItem(SESSION_KEY);
}

export function temPerfil(perfisPermitidos = []) {
  const sessao = getSessao();
  if (!sessao) return false;
  if (!Array.isArray(perfisPermitidos) || perfisPermitidos.length === 0) return true;
  return perfisPermitidos.includes(sessao.usuario.perfil);
}
