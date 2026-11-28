import {
  criarParecer,
  listarDadosVinculadosSolicitacao,
  obterSolicitacaoPorId,
  registrarHorasERelatorio,
} from "../scripts/api.js";
import { PERFIS } from "../scripts/auth.js";
import { escapeHtml, formatarDataHora, formatarStatus } from "../scripts/utils.js";

export async function renderDetalhe(
  container,
  { params, sessao, navegarPara, mostrarAlerta, limparAlerta }
) {
  const usuario = sessao.usuario;
  const solicitacaoId = params?.solicitacaoId;
  if (!solicitacaoId) {
    mostrarAlerta?.("Selecione uma solicitação no painel.", "warning");
    return navegarPara("painel");
  }

  async function carregarERenderizar() {
    const resposta = await obterSolicitacaoPorId(solicitacaoId, usuario);
    if (!resposta.ok) {
      mostrarAlerta?.(resposta.mensagem, "error");
      return navegarPara("painel");
    }

    const sol = resposta.solicitacao;
    const dados = await listarDadosVinculadosSolicitacao(solicitacaoId);
    const podeEditar = usuario.perfil === PERFIS.ALUNO &&
      ["RASCUNHO", "AGUARDANDO_CORRECAO"].includes(sol.status);
    const podeRegistrar = usuario.perfil === PERFIS.ALUNO && sol.status === "EM_EXECUCAO";
    const podeParecer = [PERFIS.PROFESSOR, PERFIS.COORDENACAO].includes(usuario.perfil);

    container.innerHTML = `
      <section class="card">
        <div class="card-header">
          <div>
            <h1>Dossiê ${escapeHtml(sol.id)}</h1>
            <p>Status: <span class="badge-demo">${escapeHtml(formatarStatus(sol.status))}</span></p>
          </div>
          <button type="button" id="btn-voltar-painel" class="btn btn-outline">Voltar ao Painel</button>
        </div>
        <div class="table-wrapper">
          <table>
            <tbody>
              <tr><th>Aluno</th><td>${escapeHtml(sol.alunoNome)} (${escapeHtml(sol.matricula || "Matrícula não disponível")})</td></tr>
              <tr><th>Curso</th><td>${escapeHtml(sol.curso || "Não disponível")}</td></tr>
              <tr><th>Modalidade</th><td>${escapeHtml(sol.modalidade)}</td></tr>
              <tr><th>Concedente</th><td>${escapeHtml(sol.concedente)}</td></tr>
              <tr><th>Criada em</th><td>${escapeHtml(formatarDataHora(sol.criadaEm))}</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      ${podeEditar ? `
        <section class="card">
          <h2>Correção da Solicitação</h2>
          <button type="button" id="btn-editar-solicitacao" class="btn btn-primary">Editar Solicitação</button>
        </section>
      ` : ""}

      ${podeRegistrar ? `
        <section class="card">
          <h2>Registro de Horas e Relatórios</h2>
          <form id="form-acompanhamento">
            <div class="form-group">
              <label for="reg-horas">Horas executadas</label>
              <input id="reg-horas" type="number" min="0" />
            </div>
            <div class="form-group">
              <label for="reg-desc">Descrição</label>
              <input id="reg-desc" type="text" />
            </div>
            <div class="form-group">
              <label for="reg-tipo">Tipo de relatório</label>
              <select id="reg-tipo">
                <option value="">Nenhum</option>
                <option value="PARCIAL">PARCIAL</option>
                <option value="FINAL">FINAL</option>
                <option value="PERIODICO">PERIODICO</option>
              </select>
            </div>
            <button type="submit" class="btn btn-primary">Salvar acompanhamento</button>
          </form>
        </section>
      ` : ""}

      ${podeParecer ? `
        <section class="card">
          <h2>Novo parecer</h2>
          <form id="form-parecer">
            <div class="form-group">
              <label for="parecer-resultado">Resultado</label>
              <input id="parecer-resultado" type="text" required />
            </div>
            <div class="form-group">
              <label for="parecer-justificativa">Justificativa</label>
              <textarea id="parecer-justificativa" rows="3" required></textarea>
            </div>
            <button type="submit" class="btn btn-primary">Registrar parecer</button>
          </form>
        </section>
      ` : ""}

      <section class="card">
        <h2>Documentos</h2>
        ${dados.documentos.length ? `<ul>${dados.documentos.map((item) => `<li>${escapeHtml(item.nome || item.tipo || item.id)}</li>`).join("")}</ul>` : "<p>Nenhum documento disponível.</p>"}
      </section>

      <section class="card">
        <h2>Horas registradas</h2>
        ${dados.registrosHoras.length ? `<ul>${dados.registrosHoras.map((item) => `<li>${escapeHtml(item.data)} — ${escapeHtml(item.horas)}h — ${escapeHtml(item.descricao)}</li>`).join("")}</ul>` : "<p>Nenhum registro disponível.</p>"}
      </section>

      <section class="card">
        <h2>Relatórios</h2>
        ${dados.relatorios.length ? `<ul>${dados.relatorios.map((item) => `<li>${escapeHtml(item.tipo)} — ${escapeHtml(item.periodo)} — ${escapeHtml(item.estado_avaliacao)}</li>`).join("")}</ul>` : "<p>Nenhum relatório disponível.</p>"}
      </section>

      <section class="card">
        <h2>Pareceres</h2>
        ${dados.pareceres.length ? `<ul>${dados.pareceres.map((item) => `<li><strong>${escapeHtml(item.resultado)}</strong>: ${escapeHtml(item.justificativa)}</li>`).join("")}</ul>` : "<p>Nenhum parecer disponível.</p>"}
      </section>

      <section class="card">
        <h2>Histórico</h2>
        ${dados.historico.length ? `<ul>${dados.historico.map((item) => `<li>${escapeHtml(formatarDataHora(item.data))} — ${escapeHtml(item.status_anterior || "-")} → ${escapeHtml(item.status_novo || "-")}</li>`).join("")}</ul>` : "<p>Nenhum histórico disponível.</p>"}
      </section>
    `;

    container.querySelector("#btn-voltar-painel").addEventListener("click", () => navegarPara("painel"));
    container.querySelector("#btn-editar-solicitacao")?.addEventListener("click", () =>
      navegarPara("solicitacao", { solicitacaoId: sol.id })
    );

    container.querySelector("#form-acompanhamento")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      limparAlerta?.();
      const resposta = await registrarHorasERelatorio(sol.id, usuario, {
        horas: container.querySelector("#reg-horas").value,
        descricao: container.querySelector("#reg-desc").value,
        tipoRelatorio: container.querySelector("#reg-tipo").value,
        periodo: "Período atual",
      });
      if (!resposta.ok) return mostrarAlerta?.(resposta.mensagem, "error");
      mostrarAlerta?.("Acompanhamento registrado.", "success");
      await carregarERenderizar();
    });

    container.querySelector("#form-parecer")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      limparAlerta?.();
      const resposta = await criarParecer(sol.id, usuario, {
        resultado: container.querySelector("#parecer-resultado").value,
        justificativa: container.querySelector("#parecer-justificativa").value,
      });
      if (!resposta.ok) return mostrarAlerta?.(resposta.mensagem, "error");
      mostrarAlerta?.("Parecer registrado.", "success");
      await carregarERenderizar();
    });
  }

  await carregarERenderizar();
}
