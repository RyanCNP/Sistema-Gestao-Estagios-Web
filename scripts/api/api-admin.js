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
    if (usuario.perfil !== "ADMIN") {
      return { ok: false, mensagem: "Acesso negado." };
    }

    /** @type {import("../interfaces/usuario.interface.js").CriarUsuarioPayload} */
    const payload = {
      nome: requireText(dados.nome, "Nome", { maxLength: 255 }),
      email: requireText(dados.email, "E-mail", { maxLength: 254 }).toLowerCase(),
      password: requireText(dados.password, "Senha", { minLength: 8 }),
      perfil: requireEnum(
        dados.perfil,
        ["ALUNO", "SECRETARIA", "PROFESSOR", "COORDENACAO", "DIRECAO", "ADMIN"],
        "Perfil"
      ),
      ativo: true,
    };
    const conta = await apiRequest("/usuarios", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return { ok: true, conta };
  } catch (erro) {
    return { ok: false, mensagem: erro.message };
  }
}

export async function criarCadastroAluno(usuario, dados) {
  if (usuario.perfil !== "SECRETARIA") {
    return { ok: false, mensagem: "Apenas a Secretaria pode cadastrar dados acadêmicos do aluno." };
  }

  try {
    const cursos = await apiRequest("/cursos");
    const curso = cursos.find(
      (item) => item.id === requireInteger(dados.cursoId, "Curso", { positive: true })
    );
    if (!curso) return { ok: false, mensagem: "Curso não encontrado." };

    /** @type {import("../interfaces/aluno.interface.js").CriarAlunoPayload} */
    const payload = {
      usuario_id: requireInteger(dados.usuarioId, "Usuário", { positive: true }),
      matricula: requireText(dados.matricula, "Matrícula", { maxLength: 50 }),
      curso_id: requireInteger(curso.id, "Curso", { positive: true }),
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
    return { ok: true, aluno };
  } catch (erro) {
    return { ok: false, mensagem: erro.message };
  }
}

export async function atualizarConta(usuario, id, dados) {
  if (usuario.perfil !== "ADMIN") {
    return { ok: false, mensagem: "Acesso negado." };
  }

  try {
    const payload = {};
    if (dados.nome !== undefined) {
      payload.nome = requireText(dados.nome, "Nome", { maxLength: 255 });
    }
    if (dados.email !== undefined) {
      payload.email = requireText(dados.email, "E-mail", { maxLength: 254 }).toLowerCase();
    }
    if (dados.perfil !== undefined) {
      payload.perfil = requireEnum(
        dados.perfil,
        ["ALUNO", "SECRETARIA", "PROFESSOR", "COORDENACAO", "DIRECAO", "ADMIN"],
        "Perfil"
      );
    }
    if (dados.ativo !== undefined) {
      payload.ativo = requireBoolean(dados.ativo, "Ativo");
    }
    if (dados.password) {
      payload.password = requireText(dados.password, "Senha", { minLength: 8 });
    }
    if (Object.keys(payload).length === 0) {
      return { ok: false, mensagem: "Informe ao menos um campo para atualizar." };
    }

    const conta = await apiRequest(`/usuarios/${requireInteger(id, "Usuário", { positive: true })}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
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

