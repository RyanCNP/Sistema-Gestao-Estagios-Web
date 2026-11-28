import {
  listarDadosVinculadosSolicitacao,
  obterSolicitacaoPorId,
} from "../scripts/api/api-solicitacao.js";
import {
  criarParecer,
  executarAcaoWorkflow,
  registrarHorasERelatorio,
} from "../scripts/api/api-workflow.js";
import { PERFIS } from "../scripts/service/auth.service.js";
import { escapeHtml, formatarDataHora, formatarStatus } from "../scripts/utils.js";
import {
  conectarEventosDocumentos,
  documentosAguardamConferencia,
  renderSecaoDocumentos,
} from "./documentos.js";

function obterStatusRetornoCorrecao(historico, documentos) {
  const correcao = [...historico]
    .sort((a, b) => b.id - a.id)
    .find((item) => item.status_novo === "AGUARDANDO_CORRECAO");
  if (!correcao?.status_anterior) return null;
  const statusRetorno = correcao.status_anterior === "EM_ANALISE_ACADEMICA"
    ? "EM_ANALISE_PROFESSOR"
    : correcao.status_anterior;
  if (
    ["EM_ANALISE_PROFESSOR", "EM_ANALISE_COORDENACAO"].includes(statusRetorno) &&
    documentosAguardamConferencia(documentos)
  ) {
    return "EM_CONFERENCIA";
  }
  return statusRetorno;
}

function obterDestinoParecer(usuario, solicitacao, resultado) {
  if (resultado === "SOLICITAR_AJUSTE") return "AGUARDANDO_CORRECAO";
  if (resultado === "INDEFERIDO") return "INDEFERIDO";
  if (usuario.perfil === PERFIS.PROFESSOR) {
    return ["APROVADO", "DEFERIDO"].includes(resultado)
      ? "EM_ANALISE_COORDENACAO"
      : null;
  }
  if (usuario.perfil === PERFIS.COORDENACAO) {
    if (["APROVADO", "DEFERIDO"].includes(resultado)) {
      return solicitacao.modalidade === "ESTAGIO_REGULAR"
        ? "AGUARDANDO_ASSINATURA"
        : "CONCLUIDO";
    }
    if (resultado === "DEFERIDO_PARCIALMENTE") {
      return solicitacao.modalidade === "ESTAGIO_REGULAR"
        ? "AGUARDANDO_ASSINATURA"
        : "PARCIAL";
    }
  }
  return null;
}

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
    let dados;
    try {
      dados = await listarDadosVinculadosSolicitacao(solicitacaoId);
    } catch (erro) {
      container.innerHTML = `
        <section class="card">
          <h1>Dossiê ${escapeHtml(sol.id)}</h1>
          <p>Não foi possível carregar todos os dados associados ao processo.</p>
          <button type="button" id="btn-voltar-painel" class="btn btn-outline">Voltar ao Painel</button>
        </section>
      `;
      container.querySelector("#btn-voltar-painel").addEventListener("click", () => navegarPara("painel"));
      mostrarAlerta?.(erro.message, "error");
      return;
    }
    const podeEditar = usuario.perfil === PERFIS.ALUNO &&
      ["RASCUNHO", "AGUARDANDO_CORRECAO"].includes(sol.status);
    const podeRegistrar = usuario.perfil === PERFIS.ALUNO && sol.status === "EM_EXECUCAO";
    const podeEnviarDocumento =
      usuario.perfil === PERFIS.ALUNO &&
      ["RASCUNHO", "AGUARDANDO_CORRECAO"].includes(sol.status);
    const podeAvaliarDocumento =
      usuario.perfil === PERFIS.SECRETARIA &&
      sol.status === "EM_CONFERENCIA";
    const podeParecer =
      (usuario.perfil === PERFIS.PROFESSOR &&
        sol.status === "EM_ANALISE_PROFESSOR") ||
      (usuario.perfil === PERFIS.COORDENACAO &&
        sol.status === "EM_ANALISE_COORDENACAO");
    const acaoWorkflow = [];

    if (usuario.perfil === PERFIS.ALUNO && sol.status === "RASCUNHO") {
      acaoWorkflow.push({ statusNovo: "ENVIADO", label: "Enviar solicitação" });
    } else if (
      usuario.perfil === PERFIS.ALUNO &&
      sol.status === "AGUARDANDO_CORRECAO"
    ) {
      const statusRetorno = obterStatusRetornoCorrecao(
        dados.historico,
        dados.documentos
      );
      if (statusRetorno) {
        acaoWorkflow.push({
          statusNovo: statusRetorno,
          label: "Reenviar após correção",
        });
      }
    } else if (
      usuario.perfil === PERFIS.SECRETARIA &&
      sol.status === "ENVIADO"
    ) {
      acaoWorkflow.push({
        statusNovo: "EM_CONFERENCIA",
        label: "Iniciar conferência documental",
      });
    } else if (
      usuario.perfil === PERFIS.SECRETARIA &&
      sol.status === "EM_CONFERENCIA"
    ) {
      acaoWorkflow.push(
        {
          statusNovo: "EM_ANALISE_PROFESSOR",
          label: "Encaminhar para análise acadêmica",
        },
        {
          statusNovo: "AGUARDANDO_CORRECAO",
          label: "Devolver para correção",
        }
      );
    } else if (
      usuario.perfil === PERFIS.DIRECAO &&
      sol.status === "AGUARDANDO_ASSINATURA"
    ) {
      acaoWorkflow.push({
        statusNovo: "FORMALIZADO",
        label: "Registrar ciência simulada",
      });
    } else if (
      usuario.perfil === PERFIS.SECRETARIA &&
      sol.status === "FORMALIZADO"
    ) {
      acaoWorkflow.push({
        statusNovo: "EM_EXECUCAO",
        label: "Iniciar execução",
      });
    }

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

      ${acaoWorkflow.length ? `
        <section class="card">
          <h2>Etapa do workflow</h2>
          <div class="form-group">
            <label for="workflow-motivo">Motivo / observação</label>
            <textarea id="workflow-motivo" rows="3" required></textarea>
          </div>
          ${acaoWorkflow.map((acao) => `
            <button type="button" class="btn btn-primary btn-transicao" data-status-novo="${escapeHtml(acao.statusNovo)}">
              ${escapeHtml(acao.label)}
            </button>
          `).join("")}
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
              <select id="parecer-resultado" required>
                <option value="APROVADO">Aprovado</option>
                ${usuario.perfil === PERFIS.COORDENACAO ? '<option value="DEFERIDO_PARCIALMENTE">Deferido parcialmente</option>' : ""}
                <option value="SOLICITAR_AJUSTE">Solicitar ajuste</option>
                <option value="INDEFERIDO">Indeferido</option>
              </select>
            </div>
            ${usuario.perfil === PERFIS.COORDENACAO ? `
              <div id="horas-reconhecidas-group" class="form-group" hidden>
                <label for="parecer-horas">Horas reconhecidas</label>
                <input id="parecer-horas" type="number" min="1" />
              </div>
            ` : ""}
            <div class="form-group">
              <label for="parecer-justificativa">Justificativa</label>
              <textarea id="parecer-justificativa" rows="3" required></textarea>
            </div>
            <button type="submit" class="btn btn-primary">Registrar parecer</button>
          </form>
        </section>
      ` : ""}

      ${renderSecaoDocumentos(dados.documentos, {
        podeEnviar: podeEnviarDocumento,
        podeAvaliar: podeAvaliarDocumento,
      })}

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
        ${dados.pareceres.length ? `<ul>${dados.pareceres.map((item) => `<li><strong>${escapeHtml(item.resultado)}</strong>${item.horas_reconhecidas ? ` — ${escapeHtml(item.horas_reconhecidas)} horas reconhecidas` : ""}: ${escapeHtml(item.justificativa)}</li>`).join("")}</ul>` : "<p>Nenhum parecer disponível.</p>"}
      </section>

      <section class="card">
        <h2>Ciência simulada</h2>
        ${dados.assinaturas.length ? `<ul>${dados.assinaturas.map((item) => `<li>Direção — ${escapeHtml(formatarDataHora(item.registrada_em))}: ${escapeHtml(item.observacao)}</li>`).join("")}</ul>` : "<p>Nenhum registro de ciência simulado.</p>"}
      </section>

      <section class="card">
        <h2>Histórico</h2>
        ${dados.historico.length ? `<ul>${dados.historico.map((item) => `<li>${escapeHtml(formatarDataHora(item.data_hora))} — ${escapeHtml(item.status_anterior || "-")} → ${escapeHtml(item.status_novo || "-")}: ${escapeHtml(item.motivo || "")}</li>`).join("")}</ul>` : "<p>Nenhum histórico disponível.</p>"}
      </section>
    `;

    conectarEventosDocumentos(container, {
      solicitacaoId: sol.id,
      onUpdated: carregarERenderizar,
      mostrarAlerta,
      limparAlerta,
    });
    container.querySelector("#btn-voltar-painel").addEventListener("click", () => navegarPara("painel"));
    container.querySelector("#btn-editar-solicitacao")?.addEventListener("click", () =>
      navegarPara("solicitacao", { solicitacaoId: sol.id })
    );

    container.querySelectorAll(".btn-transicao").forEach((botao) => {
      botao.addEventListener("click", async () => {
        limparAlerta?.();
        const motivo = container.querySelector("#workflow-motivo").value;
        const resposta = await executarAcaoWorkflow(sol.id, usuario, {
          statusNovo: botao.dataset.statusNovo,
          motivo,
        });
        if (!resposta.ok) return mostrarAlerta?.(resposta.mensagem, "error");
        mostrarAlerta?.("Etapa atualizada e registrada no histórico.", "success");
        await carregarERenderizar();
      });
    });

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
      const resultado = container.querySelector("#parecer-resultado").value;
      const resposta = await criarParecer(sol.id, usuario, {
        resultado,
        justificativa: container.querySelector("#parecer-justificativa").value,
        horasReconhecidas:
          resultado === "DEFERIDO_PARCIALMENTE"
            ? Number(container.querySelector("#parecer-horas").value)
            : undefined,
      });
      if (!resposta.ok) return mostrarAlerta?.(resposta.mensagem, "error");

      const statusNovo = obterDestinoParecer(usuario, sol, resultado);
      const transicao = await executarAcaoWorkflow(sol.id, usuario, {
        statusNovo,
        motivo: container.querySelector("#parecer-justificativa").value,
      });
      if (!transicao.ok) {
        mostrarAlerta?.(
          `Parecer registrado, mas a etapa não avançou: ${transicao.mensagem}`,
          "error"
        );
        await carregarERenderizar();
        return;
      }
      mostrarAlerta?.("Parecer registrado e etapa atualizada.", "success");
      await carregarERenderizar();
    });

    container.querySelector("#parecer-resultado")?.addEventListener("change", (event) => {
      const horasGroup = container.querySelector("#horas-reconhecidas-group");
      if (horasGroup) {
        horasGroup.hidden = event.target.value !== "DEFERIDO_PARCIALMENTE";
        container.querySelector("#parecer-horas").required =
          event.target.value === "DEFERIDO_PARCIALMENTE";
      }
    });
  }

  await carregarERenderizar();
}
