import {
  atualizarConcedente,
  atualizarParametroCurso,
  criarConcedente,
  criarCurso,
  listarConcedentes,
  listarCursosParametros,
} from "../scripts/api/api-cadastros.js";
import { escapeHtml } from "../scripts/utils.js";

export async function renderAdminCatalogos(container, context) {
  const { usuario } = context;
  const [resCursos, resConcedentes] = await Promise.all([
    listarCursosParametros(usuario),
    listarConcedentes(),
  ]);

  if (!resCursos.ok || !resConcedentes.ok) {
    container.innerHTML = `<section class="card"><p>${escapeHtml(resCursos.mensagem || resConcedentes.mensagem)}</p></section>`;
    return;
  }

  renderCatalogos(container, resCursos.cursos, resConcedentes.concedentes, context);
}

function renderCatalogos(container, cursos, concedentes, context) {
  const { usuario, mostrarAlerta, limparAlerta } = context;
  container.innerHTML = `
    <section class="card">
      <h2>Cursos</h2>
      <form id="form-novo-curso">
        <div class="form-group"><label for="curso-nome">Nome</label><input id="curso-nome" maxlength="255" required /></div>
        <div class="form-group"><label for="curso-horas">Carga horária de estágio</label><input id="curso-horas" type="number" min="1" step="1" required /></div>
        <div class="form-group"><label for="curso-equiparacao">Permite equiparação</label><select id="curso-equiparacao"><option value="false">Não</option><option value="true">Sim</option></select></div>
        <button type="submit" class="btn btn-primary">Cadastrar curso</button>
      </form>
      <div class="table-wrapper">
        <table><thead><tr><th>Curso</th><th>Carga horária</th><th>Equiparação no PPC</th><th>Ação</th></tr></thead>
        <tbody>${cursos.map((curso) => `
          <tr>
            <td>${escapeHtml(curso.nome)}</td>
            <td>${escapeHtml(curso.carga_horaria_estagio)}h</td>
            <td>${curso.permite_equiparacao ? "Sim" : "Não"}</td>
            <td><button type="button" class="btn btn-outline btn-toggle-curso" data-id="${escapeHtml(curso.id)}" data-permite="${curso.permite_equiparacao}">Alternar</button></td>
          </tr>`).join("")}</tbody></table>
      </div>
    </section>

    <section class="card">
      <h2>Concedentes</h2>
      <form id="form-nova-concedente">
        <div class="form-group"><label for="concedente-razao">Razão social</label><input id="concedente-razao" maxlength="255" required /></div>
        <div class="form-group"><label for="concedente-identificador">Identificador</label><input id="concedente-identificador" maxlength="100" required /></div>
        <div class="form-group"><label for="concedente-contato">Contato</label><input id="concedente-contato" maxlength="255" required /></div>
        <div class="form-group"><label for="concedente-convenio">Situação do convênio declarada</label><input id="concedente-convenio" maxlength="100" value="NAO_INFORMADO" required /></div>
        <button type="submit" class="btn btn-primary">Cadastrar concedente</button>
      </form>
      <div class="table-wrapper">
        <table><thead><tr><th>Concedente</th><th>Identificador</th><th>Contato</th><th>Convênio declarado</th><th>Ação</th></tr></thead>
        <tbody>${concedentes.map((item) => `
          <tr>
            <td>${escapeHtml(item.razao_social)}</td>
            <td>${escapeHtml(item.identificador)}</td>
            <td>${escapeHtml(item.contato)}</td>
            <td>${escapeHtml(item.situacao_convenio_declarada)}</td>
            <td>
              <details><summary>Editar</summary>
                <form class="form-editar-concedente" data-id="${escapeHtml(item.id)}">
                  <div class="form-group"><label>Razão social<input name="razaoSocial" value="${escapeHtml(item.razao_social)}" maxlength="255" required /></label></div>
                  <div class="form-group"><label>Identificador<input name="identificador" value="${escapeHtml(item.identificador)}" maxlength="100" required /></label></div>
                  <div class="form-group"><label>Contato<input name="contato" value="${escapeHtml(item.contato)}" maxlength="255" required /></label></div>
                  <div class="form-group"><label>Situação do convênio<input name="situacaoConvenio" value="${escapeHtml(item.situacao_convenio_declarada)}" maxlength="100" required /></label></div>
                  <button type="submit" class="btn btn-outline">Salvar</button>
                </form>
              </details>
            </td>
          </tr>`).join("")}</tbody></table>
      </div>
    </section>
  `;

  container.querySelector("#form-novo-curso").addEventListener("submit", async (event) => {
    event.preventDefault();
    limparAlerta?.();
    const resultado = await criarCurso(usuario, {
      nome: container.querySelector("#curso-nome").value,
      cargaHorariaEstagio: container.querySelector("#curso-horas").value,
      permiteEquiparacao: container.querySelector("#curso-equiparacao").value,
    });
    if (!resultado.ok) return mostrarAlerta?.(resultado.mensagem, "error");
    mostrarAlerta?.("Curso cadastrado.", "success");
    await renderAdminCatalogos(container, context);
  });

  container.querySelectorAll(".btn-toggle-curso").forEach((button) => {
    button.addEventListener("click", async () => {
      limparAlerta?.();
      const permitido = button.dataset.permite === "true";
      const resultado = await atualizarParametroCurso(usuario, button.dataset.id, !permitido);
      if (!resultado.ok) return mostrarAlerta?.(resultado.mensagem, "error");
      mostrarAlerta?.("Parâmetro do curso atualizado.", "success");
      await renderAdminCatalogos(container, context);
    });
  });

  container.querySelector("#form-nova-concedente").addEventListener("submit", async (event) => {
    event.preventDefault();
    limparAlerta?.();
    const resultado = await criarConcedente(usuario, {
      razaoSocial: container.querySelector("#concedente-razao").value,
      identificador: container.querySelector("#concedente-identificador").value,
      contato: container.querySelector("#concedente-contato").value,
      situacaoConvenio: container.querySelector("#concedente-convenio").value,
    });
    if (!resultado.ok) return mostrarAlerta?.(resultado.mensagem, "error");
    mostrarAlerta?.("Concedente cadastrado.", "success");
    await renderAdminCatalogos(container, context);
  });

  container.querySelectorAll(".form-editar-concedente").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      limparAlerta?.();
      const resultado = await atualizarConcedente(usuario, form.dataset.id, {
        razaoSocial: form.elements.namedItem("razaoSocial").value,
        identificador: form.elements.namedItem("identificador").value,
        contato: form.elements.namedItem("contato").value,
        situacaoConvenio: form.elements.namedItem("situacaoConvenio").value,
      });
      if (!resultado.ok) return mostrarAlerta?.(resultado.mensagem, "error");
      mostrarAlerta?.("Concedente atualizado.", "success");
      await renderAdminCatalogos(container, context);
    });
  });
}
