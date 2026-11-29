import { listarAuditorias } from "../scripts/api/api-auditoria.js";
import { escapeHtml, formatarDataHora } from "../scripts/utils.js";

function formatarDados(value) {
  if (!value) return "—";
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}

export async function renderAdminAuditoria(container, { mostrarAlerta }) {
  container.innerHTML = `
    <section class="card">
      <h2>Trilha de auditoria</h2>
      <p>Registro das alterações administrativas e das ações relevantes dos processos.</p>
      <div id="admin-auditoria-lista" class="table-wrapper">Carregando auditoria...</div>
    </section>
  `;
  const lista = container.querySelector("#admin-auditoria-lista");
  try {
    const eventos = await listarAuditorias();
    if (!eventos.length) {
      lista.innerHTML = "<p>Nenhuma alteração registrada.</p>";
      return;
    }
    lista.innerHTML = `
      <table>
        <thead>
          <tr><th>Data</th><th>Responsável</th><th>Ação</th><th>Entidade</th><th>Alterações</th></tr>
        </thead>
        <tbody>
          ${eventos.map((evento) => `
            <tr>
              <td>${escapeHtml(formatarDataHora(evento.data_hora))}</td>
              <td>${escapeHtml(evento.ator?.nome || `Usuário ${evento.ator_id || "removido"}`)}<br /><small>${escapeHtml(evento.ator_perfil)}</small></td>
              <td>${escapeHtml(evento.acao)}</td>
              <td>${escapeHtml(evento.entidade)}${evento.entidade_id ? ` #${escapeHtml(evento.entidade_id)}` : ""}</td>
              <td>
                <details>
                  <summary>Ver registro</summary>
                  <strong>Antes</strong><pre>${escapeHtml(formatarDados(evento.dados_anteriores))}</pre>
                  <strong>Depois</strong><pre>${escapeHtml(formatarDados(evento.dados_novos))}</pre>
                  ${evento.motivo ? `<p>${escapeHtml(evento.motivo)}</p>` : ""}
                </details>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
  } catch (error) {
    lista.innerHTML = "<p>Não foi possível carregar a trilha de auditoria.</p>";
    mostrarAlerta?.(error.message, "error");
  }
}
