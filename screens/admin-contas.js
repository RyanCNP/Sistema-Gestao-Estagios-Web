import {
  alternarSituacaoMatricula,
  atualizarConta,
  criarCadastroAluno,
  criarConta,
  listarContas,
} from "../scripts/api/api-admin.js";
import { listarCursosParametros } from "../scripts/api/api-cadastros.js";
import { PERFIS } from "../scripts/service/auth.service.js";
import { escapeHtml } from "../scripts/utils.js";

const PERFIS_CONTA = [
  ["ALUNO", "Aluno"],
  ["SECRETARIA", "Secretaria"],
  ["PROFESSOR", "Professor"],
  ["COORDENACAO", "Coordenação"],
  ["DIRECAO", "Direção"],
  ["ADMIN", "Administrador técnico"],
];

export async function renderAdminContas(container, context) {
  const { usuario, mostrarAlerta, limparAlerta } = context;
  const respostaContas = await listarContas(usuario);
  if (!respostaContas.ok) {
    container.innerHTML = `<section class="card"><p>${escapeHtml(respostaContas.mensagem)}</p></section>`;
    return;
  }

  if (usuario.perfil === PERFIS.ADMIN) {
    renderContasUsuario(container, respostaContas.contas, context);
  } else {
    const respostaCursos = await listarCursosParametros(usuario);
    if (!respostaCursos.ok) {
      container.innerHTML = `<section class="card"><p>${escapeHtml(respostaCursos.mensagem)}</p></section>`;
      return;
    }
    renderCadastrosAcademicos(
      container,
      respostaContas.contas,
      respostaCursos.cursos,
      context
    );
  }
}

function renderContasUsuario(container, contas, context) {
  const { usuario, mostrarAlerta, limparAlerta } = context;
  container.innerHTML = `
    <section class="card">
      <h2>Contas de usuários</h2>
      <form id="form-nova-conta">
        <div class="form-group"><label for="cad-nome">Nome</label><input id="cad-nome" maxlength="255" required /></div>
        <div class="form-group"><label for="cad-email">E-mail</label><input id="cad-email" type="email" maxlength="254" required /></div>
        <div class="form-group"><label for="cad-senha">Senha inicial</label><input id="cad-senha" type="password" minlength="8" maxlength="72" required /></div>
        <div class="form-group">
          <label for="cad-perfil">Perfil</label>
          <select id="cad-perfil">${PERFIS_CONTA.map(([valor, texto]) => `<option value="${valor}">${texto}</option>`).join("")}</select>
        </div>
        <button type="submit" class="btn btn-primary">Criar conta</button>
        <p id="aviso-cadastro-aluno" class="alert alert-warning" hidden>
          Após criar a conta Aluno, a Secretaria deve registrar o cadastro acadêmico usando o ID gerado.
        </p>
      </form>
    </section>

    <section class="card">
      <h2>Usuários cadastrados</h2>
      <div class="table-wrapper">
        <table>
          <thead><tr><th>Nome e e-mail</th><th>Perfil</th><th>Situação</th><th>Editar</th></tr></thead>
          <tbody>
            ${contas.map((conta) => {
              const proprioUsuario = conta.id === usuario.id;
              return `
                <tr>
                  <td>${escapeHtml(conta.nome)}<br /><small>${escapeHtml(conta.email)}</small></td>
                  <td>${escapeHtml(conta.perfil)}</td>
                  <td>${conta.ativo ? "Ativa" : "Inativa"}</td>
                  <td>
                    <details>
                      <summary>Editar</summary>
                      <form class="form-editar-conta" data-id="${escapeHtml(conta.id)}">
                        <div class="form-group"><label>Nome<input name="nome" value="${escapeHtml(conta.nome)}" maxlength="255" required /></label></div>
                        <div class="form-group"><label>E-mail<input name="email" type="email" value="${escapeHtml(conta.email)}" maxlength="254" required /></label></div>
                        <div class="form-group">
                          <label>Perfil
                            <select name="perfil" ${proprioUsuario ? "disabled" : ""}>
                              ${PERFIS_CONTA.map(([valor, texto]) => `<option value="${valor}" ${conta.perfil === valor ? "selected" : ""}>${texto}</option>`).join("")}
                            </select>
                          </label>
                        </div>
                        <label><input name="ativo" type="checkbox" ${conta.ativo ? "checked" : ""} ${proprioUsuario ? "disabled" : ""} /> Conta ativa</label>
                        <div class="form-group"><label>Nova senha (opcional)<input name="password" type="password" minlength="8" maxlength="72" /></label></div>
                        <button type="submit" class="btn btn-outline">Salvar alterações</button>
                      </form>
                    </details>
                  </td>
                </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </section>
  `;

  const perfilSelect = container.querySelector("#cad-perfil");
  const avisoAluno = container.querySelector("#aviso-cadastro-aluno");
  avisoAluno.hidden = perfilSelect.value !== PERFIS.ALUNO;
  perfilSelect.addEventListener("change", () => {
    avisoAluno.hidden = perfilSelect.value !== PERFIS.ALUNO;
  });

  container.querySelector("#form-nova-conta").addEventListener("submit", async (event) => {
    event.preventDefault();
    limparAlerta?.();
    const resultado = await criarConta(usuario, {
      nome: container.querySelector("#cad-nome").value,
      email: container.querySelector("#cad-email").value,
      password: container.querySelector("#cad-senha").value,
      perfil: perfilSelect.value,
    });
    if (!resultado.ok) return mostrarAlerta?.(resultado.mensagem, "error");

    const mensagem = resultado.conta.perfil === PERFIS.ALUNO
      ? `Conta criada (ID ${resultado.conta.id}). A Secretaria deve concluir o cadastro acadêmico.`
      : `Conta ${resultado.conta.email} criada.`;
    mostrarAlerta?.(mensagem, "success");
    await renderAdminContas(container, context);
  });

  container.querySelectorAll(".form-editar-conta").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      limparAlerta?.();
      const id = Number(form.dataset.id);
      const dados = {
        nome: form.elements.namedItem("nome").value,
        email: form.elements.namedItem("email").value,
        password: form.elements.namedItem("password").value || undefined,
      };
      if (id !== usuario.id) {
        dados.perfil = form.elements.namedItem("perfil").value;
        dados.ativo = form.elements.namedItem("ativo").checked;
      }

      const resultado = await atualizarConta(usuario, id, dados);
      if (!resultado.ok) return mostrarAlerta?.(resultado.mensagem, "error");
      mostrarAlerta?.("Conta atualizada.", "success");
      await renderAdminContas(container, context);
    });
  });
}

function renderCadastrosAcademicos(container, alunos, cursos, context) {
  const { usuario, mostrarAlerta, limparAlerta } = context;
  container.innerHTML = `
    <section class="card">
      <h2>Cadastro acadêmico do aluno</h2>
      <p>O Administrador cria a conta de acesso. A Secretaria vincula essa conta ao cadastro acadêmico.</p>
      <form id="form-cadastro-aluno">
        <div class="form-group"><label for="aluno-usuario-id">ID da conta criada pelo Administrador</label><input id="aluno-usuario-id" type="number" min="1" step="1" required /></div>
        <div class="form-group"><label for="aluno-matricula">Matrícula</label><input id="aluno-matricula" maxlength="50" required /></div>
        <div class="form-group">
          <label for="aluno-curso">Curso</label>
          <select id="aluno-curso" required>${cursos.map((curso) => `<option value="${escapeHtml(curso.id)}">${escapeHtml(curso.nome)}</option>`).join("")}</select>
        </div>
        <div class="form-group">
          <label for="aluno-situacao">Situação da matrícula</label>
          <select id="aluno-situacao"><option value="REGULAR">Regular</option><option value="IRREGULAR">Irregular</option></select>
        </div>
        <button type="submit" class="btn btn-primary">Cadastrar aluno</button>
      </form>
    </section>

    <section class="card">
      <h2>Alunos cadastrados</h2>
      <div class="table-wrapper">
        <table>
          <thead><tr><th>ID do aluno</th><th>ID do usuário</th><th>Matrícula</th><th>Curso</th><th>Situação</th><th>Ação</th></tr></thead>
          <tbody>${alunos.map((aluno) => `
            <tr>
              <td>${escapeHtml(aluno.id)}</td>
              <td>${escapeHtml(aluno.usuario_id)}</td>
              <td>${escapeHtml(aluno.matricula)}</td>
              <td>${escapeHtml(cursos.find((curso) => curso.id === aluno.curso_id)?.nome || aluno.curso_id)}</td>
              <td>${escapeHtml(aluno.situacao_matricula)}</td>
              <td><button type="button" class="btn btn-outline btn-toggle-matricula" data-id="${escapeHtml(aluno.id)}">Alternar situação</button></td>
            </tr>`).join("")}</tbody>
        </table>
      </div>
    </section>
  `;

  container.querySelector("#form-cadastro-aluno").addEventListener("submit", async (event) => {
    event.preventDefault();
    limparAlerta?.();
    const resultado = await criarCadastroAluno(usuario, {
      usuarioId: container.querySelector("#aluno-usuario-id").value,
      matricula: container.querySelector("#aluno-matricula").value,
      cursoId: container.querySelector("#aluno-curso").value,
      situacaoMatricula: container.querySelector("#aluno-situacao").value,
    });
    if (!resultado.ok) return mostrarAlerta?.(resultado.mensagem, "error");
    mostrarAlerta?.("Cadastro acadêmico criado.", "success");
    await renderAdminContas(container, context);
  });

  container.querySelectorAll(".btn-toggle-matricula").forEach((button) => {
    button.addEventListener("click", async () => {
      limparAlerta?.();
      const resultado = await alternarSituacaoMatricula(usuario, button.dataset.id);
      if (!resultado.ok) return mostrarAlerta?.(resultado.mensagem, "error");
      mostrarAlerta?.("Situação da matrícula atualizada.", "success");
      await renderAdminContas(container, context);
    });
  });
}
