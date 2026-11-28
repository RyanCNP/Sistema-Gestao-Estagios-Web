import {
  alternarSituacaoMatricula,
  atualizarParametroCurso,
  criarConta,
  listarContas,
  listarCursosParametros,
} from "../scripts/api.js";
import { PERFIS } from "../scripts/auth.js";
import { escapeHtml } from "../scripts/utils.js";

export async function renderAdmin(
  container,
  { sessao, navegarPara, mostrarAlerta, limparAlerta }
) {
  const usuario = sessao.usuario;
  if (![PERFIS.SECRETARIA, PERFIS.ADMIN].includes(usuario.perfil)) {
    mostrarAlerta?.("Acesso restrito à Secretaria e ao Administrador técnico.", "error");
    return navegarPara("painel");
  }

  async function renderizarConteudo() {
    const resContas = await listarContas(usuario);
    const resCursos = await listarCursosParametros(usuario);
    if (!resContas.ok || !resCursos.ok) {
      mostrarAlerta?.(resContas.mensagem || resCursos.mensagem, "error");
      return;
    }

    container.innerHTML = `
      <section class="card">
        <div class="card-header">
          <div><h1>Cadastros e Parâmetros</h1><p>Dados obtidos diretamente da API.</p></div>
          <button type="button" id="btn-voltar-painel" class="btn btn-outline">Voltar</button>
        </div>
      </section>

      ${usuario.perfil === PERFIS.ADMIN ? `
        <section class="card">
          <h2>Cadastrar usuário</h2>
          <form id="form-nova-conta">
            <div class="form-group"><label for="cad-nome">Nome</label><input id="cad-nome" required /></div>
            <div class="form-group"><label for="cad-email">E-mail</label><input id="cad-email" type="email" required /></div>
            <div class="form-group"><label for="cad-senha">Senha</label><input id="cad-senha" type="password" minlength="8" required /></div>
            <div class="form-group">
              <label for="cad-perfil">Perfil</label>
              <select id="cad-perfil">
                <option value="ALUNO">Aluno</option>
                <option value="SECRETARIA">Secretaria</option>
                <option value="PROFESSOR">Professor</option>
                <option value="COORDENACAO">Coordenação</option>
                <option value="DIRECAO">Direção</option>
                <option value="ADMIN">Administrador</option>
              </select>
            </div>
            <div id="campos-aluno">
              <div class="form-group"><label for="cad-matricula">Matrícula</label><input id="cad-matricula" /></div>
              <div class="form-group">
                <label for="cad-curso">Curso</label>
                <select id="cad-curso">
                  ${resCursos.cursos.map((curso) => `<option value="${escapeHtml(curso.id)}">${escapeHtml(curso.nome)}</option>`).join("")}
                </select>
              </div>
              <div class="form-group">
                <label for="cad-situacao">Situação da matrícula</label>
                <select id="cad-situacao"><option value="REGULAR">REGULAR</option><option value="IRREGULAR">IRREGULAR</option></select>
              </div>
            </div>
            <button type="submit" class="btn btn-primary">Cadastrar</button>
          </form>
        </section>
      ` : ""}

      <section class="card">
        <h2>Contas / Alunos</h2>
        <div class="table-wrapper">
          <table>
            <thead><tr><th>ID</th><th>Nome / Matrícula</th><th>Perfil / Situação</th><th>Ação</th></tr></thead>
            <tbody>
              ${resContas.contas.map((conta) => `
                <tr>
                  <td>${escapeHtml(conta.id)}</td>
                  <td>${escapeHtml(conta.nome || conta.matricula || "-")}</td>
                  <td>${escapeHtml(conta.perfil || "ALUNO")} / ${escapeHtml(conta.situacao_matricula || "-")}</td>
                  <td>${conta.matricula ? `<button type="button" class="btn btn-outline btn-toggle-mat" data-id="${escapeHtml(conta.id)}">Alternar matrícula</button>` : "-"}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="card">
        <h2>Cursos</h2>
        <div class="table-wrapper">
          <table>
            <thead><tr><th>Curso</th><th>Carga</th><th>Permite equiparação</th><th>Ação</th></tr></thead>
            <tbody>
              ${resCursos.cursos.map((curso) => `
                <tr>
                  <td>${escapeHtml(curso.nome)}</td>
                  <td>${escapeHtml(curso.carga_horaria_estagio)}h</td>
                  <td>${curso.permite_equiparacao ? "Sim" : "Não"}</td>
                  <td><button type="button" class="btn btn-outline btn-toggle-ppc" data-id="${escapeHtml(curso.id)}" data-permite="${curso.permite_equiparacao}">Alternar</button></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </section>
    `;

    container.querySelector("#btn-voltar-painel").addEventListener("click", () => navegarPara("painel"));

    container.querySelector("#form-nova-conta")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      limparAlerta?.();
      const perfil = container.querySelector("#cad-perfil").value;
      const resposta = await criarConta(usuario, {
        nome: container.querySelector("#cad-nome").value,
        email: container.querySelector("#cad-email").value,
        password: container.querySelector("#cad-senha").value,
        perfil,
        matricula: container.querySelector("#cad-matricula")?.value,
        cursoId: container.querySelector("#cad-curso")?.value,
        situacaoMatricula: container.querySelector("#cad-situacao")?.value,
      });
      if (!resposta.ok) return mostrarAlerta?.(resposta.mensagem, "error");
      mostrarAlerta?.("Cadastro realizado pela API.", "success");
      await renderizarConteudo();
    });

    container.querySelectorAll(".btn-toggle-mat").forEach((botao) => {
      botao.addEventListener("click", async () => {
        const resposta = await alternarSituacaoMatricula(usuario, botao.dataset.id);
        if (!resposta.ok) return mostrarAlerta?.(resposta.mensagem, "error");
        mostrarAlerta?.("Situação de matrícula atualizada.", "success");
        await renderizarConteudo();
      });
    });

    container.querySelectorAll(".btn-toggle-ppc").forEach((botao) => {
      botao.addEventListener("click", async () => {
        const atual = botao.dataset.permite === "true";
        const resposta = await atualizarParametroCurso(usuario, botao.dataset.id, !atual);
        if (!resposta.ok) return mostrarAlerta?.(resposta.mensagem, "error");
        mostrarAlerta?.("Parâmetro do curso atualizado.", "success");
        await renderizarConteudo();
      });
    });
  }

  await renderizarConteudo();
}
