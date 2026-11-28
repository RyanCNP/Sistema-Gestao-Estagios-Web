import { apiRequest } from "./api-client.js";
import {
  requireBoolean,
  requireEnum,
  requireInteger,
  requireText,
} from "../service/api-payload.service.js";

export async function listarContas(usuario) {
  try {
    if (usuario.perfil === "ADMIN") {
      return { ok: true, contas: await apiRequest("/usuarios") };
    }
    if (usuario.perfil === "SECRETARIA") {
      return { ok: true, contas: await apiRequest("/alunos") };
    }
    return { ok: false, mensagem: "Acesso negado." };
  } catch (erro) {
    return { ok: false, mensagem: erro.message };
  }
}

export async function criarConta(usuario, dados) {
  try {
    let conta;

    if (usuario.perfil === "ADMIN") {
      /** @type {import("../interfaces/usuario.interface.js").CriarUsuarioPayload} */
      const payload = {
        nome: requireText(dados.nome, "Nome", { maxLength: 255 }),
        email: requireText(dados.email, "E-mail", { maxLength: 254 }).toLowerCase(),
        password: requireText(dados.password || "EstagioDemo@2026", "Senha", { minLength: 8 }),
        perfil: requireEnum(
          dados.perfil,
          ["ALUNO", "SECRETARIA", "PROFESSOR", "COORDENACAO", "DIRECAO", "ADMIN"],
          "Perfil"
        ),
        ativo: true,
      };
      conta = await apiRequest("/usuarios", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    } else if (usuario.perfil !== "SECRETARIA") {
      return { ok: false, mensagem: "Acesso negado." };
    }

    if (dados.perfil === "ALUNO") {
      if (usuario.perfil === "SECRETARIA" && !dados.usuarioId) {
        return { ok: false, mensagem: "A Secretaria precisa informar o usuário já cadastrado." };
      }
      const usuarioId = usuario.perfil === "ADMIN"
        ? requireInteger(conta.id, "Usuário", { positive: true })
        : requireInteger(dados.usuarioId, "Usuário", { positive: true });
      const curso = await apiRequest(`/cursos`);
      const cursoSelecionado = curso.find(
        (item) => item.id === requireInteger(dados.cursoId, "Curso", { positive: true })
      );
      if (!cursoSelecionado) {
        return { ok: false, mensagem: "Curso não encontrado." };
      }

      /** @type {import("../interfaces/aluno.interface.js").CriarAlunoPayload} */
      const payload = {
        usuario_id: usuarioId,
        matricula: requireText(dados.matricula, "Matrícula", { maxLength: 50 }),
        curso_id: requireInteger(cursoSelecionado.id, "Curso", { positive: true }),
        situacao_matricula: requireEnum(
          dados.situacaoMatricula || "REGULAR",
          ["REGULAR", "IRREGULAR"],
          "Situação da matrícula"
        ),
      };
      const aluno = await apiRequest("/alunos", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      return { ok: true, conta: aluno };
    }

    return { ok: true, conta };
  } catch (erro) {
    return { ok: false, mensagem: erro.message };
  }
}

export async function alternarSituacaoMatricula(usuario, contaId) {
  if (usuario.perfil !== "SECRETARIA") {
    return { ok: false, mensagem: "Apenas a Secretaria pode alterar matrícula." };
  }

  try {
    const alunoId = requireInteger(contaId, "Aluno", { positive: true });
    const alunos = await apiRequest("/alunos");
    const aluno = alunos.find((item) => item.id === alunoId);
    if (!aluno) return { ok: false, mensagem: "Aluno não encontrado." };

    const situacaoMatricula = requireEnum(
      aluno.situacao_matricula === "REGULAR" ? "IRREGULAR" : "REGULAR",
      ["REGULAR", "IRREGULAR"],
      "Situação da matrícula"
    );
    const atualizada = await apiRequest(`/alunos/${alunoId}`, {
      method: "PATCH",
      body: JSON.stringify({
        situacao_matricula: situacaoMatricula,
      }),
    });
    return { ok: true, conta: atualizada };
  } catch (erro) {
    return { ok: false, mensagem: erro.message };
  }
}

export async function listarCursosParametros(usuario) {
  try {
    if (!["SECRETARIA", "COORDENACAO", "ADMIN"].includes(usuario.perfil)) {
      return { ok: false, mensagem: "Acesso negado." };
    }
    return { ok: true, cursos: await apiRequest("/cursos") };
  } catch (erro) {
    return { ok: false, mensagem: erro.message };
  }
}

export async function atualizarParametroCurso(usuario, cursoId, permiteEquiparacao) {
  try {
    if (!["SECRETARIA", "COORDENACAO", "ADMIN"].includes(usuario.perfil)) {
      return { ok: false, mensagem: "Acesso negado." };
    }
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
