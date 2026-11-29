import {
  listarDadosVinculadosSolicitacao,
  obterSolicitacaoPorId,
} from "../scripts/api/api-solicitacao.js";
import {
  criarParecer,
  avaliarRelatorio,
  executarAcaoWorkflow,
  registrarHorasERelatorio,
} from "../scripts/api/api-workflow.js";
import { registrarSituacaoSeguro } from "../scripts/api/api-seguro.js";
import { PERFIS } from "../scripts/service/auth.service.js";
import {
  escapeHtml,
  formatarData,
  formatarDataHora,
  formatarStatus,
} from "../scripts/utils.js";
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
    const statusRetorno = sol.status === "AGUARDANDO_CORRECAO"
      ? obterStatusRetornoCorrecao(dados.historico, dados.documentos)
      : null;
    const podeRegistrarHoras =
      usuario.perfil === PERFIS.ALUNO && sol.status === "EM_EXECUCAO";
    const podeEnviarRelatorio =
      usuario.perfil === PERFIS.ALUNO &&
      (sol.status === "EM_EXECUCAO" ||
        (sol.status === "AGUARDANDO_CORRECAO" &&
          ["EM_EXECUCAO", "EM_AVALIACAO_FINAL"].includes(statusRetorno)));
    const podeEnviarDocumento =
      usuario.perfil === PERFIS.ALUNO &&
      ["RASCUNHO", "AGUARDANDO_CORRECAO", "EM_EXECUCAO"].includes(sol.status);
    const tiposDocumentoPermitidos =
      sol.status === "EM_EXECUCAO" ||
      ["EM_EXECUCAO", "EM_AVALIACAO_FINAL"].includes(statusRetorno)
        ? ["RELATORIO_PARCIAL", "RELATORIO_FINAL"]
        : [
            "TCE",
            "PAE",
            "COMPROVANTE_VINCULO",
            "COMPROVANTE_SEGURO",
            "OUTRO",
          ];
    const podeAvaliarDocumento =
      usuario.perfil === PERFIS.SECRETARIA &&
      sol.status === "EM_CONFERENCIA";
    const podeRegistrarSeguro =
      usuario.perfil === PERFIS.SECRETARIA &&
      sol.status === "EM_CONFERENCIA" &&
      sol.modalidade === "ESTAGIO_REGULAR";
    const podeAvaliarRelatorio =
      usuario.perfil === PERFIS.PROFESSOR &&
      ["EM_EXECUCAO", "EM_AVALIACAO_FINAL"].includes(sol.status);
    const relatorioParaCorrecao =
      sol.status === "AGUARDANDO_CORRECAO"
        ? [...dados.relatorios]
            .reverse()
            .find((item) => item.estado_avaliacao === "SOLICITAR_AJUSTE")
        : null;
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
    } else if (
      usuario.perfil === PERFIS.SECRETARIA &&
      sol.status === "EM_AVALIACAO_FINAL" &&
      [...dados.relatorios].reverse().find((item) => item.tipo === "FINAL")
        ?.estado_avaliacao === "APROVADO"
    ) {
      acaoWorkflow.push({
        statusNovo: "CONCLUIDO",
        label: "Registrar encerramento",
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
              <tr><th>Protocolo interno</th><td>${escapeHtml(sol.protocolo || "Aguardando encaminhamento pela Secretaria")}</td></tr>
              <tr><th>Concedente</th><td>${escapeHtml(sol.concedente)}</td></tr>
              <tr><th>Seguro contra acidentes</th><td>${escapeHtml(sol.seguroStatus || "PENDENTE")}${sol.seguroResponsavel ? ` — Responsável: ${escapeHtml(sol.seguroResponsavel)}` : ""}</td></tr>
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

      <section class="card">
        <h2>Plano de atividades / comprovação</h2>
        ${dados.planoAtividade ? `
          <dl>
            <dt>Atividades</dt><dd>${escapeHtml(dados.planoAtividade.descricao)}</dd>
            <dt>Técnicas e competências</dt><dd>${escapeHtml(dados.planoAtividade.tecnicas)}</dd>
            <dt>Período</dt><dd>${escapeHtml(formatarData(dados.planoAtividade.periodo_inicio))} a ${escapeHtml(formatarData(dados.planoAtividade.periodo_fim))}</dd>
            <dt>Horas previstas</dt><dd>${escapeHtml(dados.planoAtividade.horas_previstas)}</dd>
          </dl>
        ` : "<p>Plano de atividade ainda não cadastrado.</p>"}
      </section>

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

      ${podeRegistrarSeguro ? `
        <section class="card">
          <h2>Conferência do seguro contra acidentes pessoais</h2>
          <p>Somente a Secretaria pode registrar a situação do seguro e seu responsável.</p>
          <form id="form-seguro">
            <div class="form-group">
              <label for="seguro-status">Situação</label>
              <select id="seguro-status" required>
                <option value="PENDENTE" ${sol.seguroStatus !== "CONFIRMADO" ? "selected" : ""}>Pendente de confirmação</option>
                <option value="CONFIRMADO" ${sol.seguroStatus === "CONFIRMADO" ? "selected" : ""}>Confirmado</option>
              </select>
            </div>
            <div class="form-group">
              <label for="seguro-responsavel">Responsável pela contratação</label>
              <input id="seguro-responsavel" type="text" maxlength="255" value="${escapeHtml(sol.seguroResponsavel || "")}" />
            </div>
            <button type="submit" class="btn btn-primary">Registrar seguro</button>
          </form>
        </section>
      ` : ""}

      ${(podeRegistrarHoras || podeEnviarRelatorio) ? `
        <section class="card">
          <h2>Registro de Horas e Relatórios</h2>
          <form id="form-acompanhamento">
            ${podeRegistrarHoras ? `<div class="form-group">
              <label for="reg-horas">Horas executadas</label>
              <input id="reg-horas" type="number" min="0" />
            </div>
            <div class="form-group">
              <label for="reg-desc">Descrição</label>
              <input id="reg-desc" type="text" />
            </div>` : ""}
            ${podeEnviarRelatorio ? `
            <div class="form-group">
              <label for="reg-tipo">Tipo de relatório</label>
              <select id="reg-tipo">
                <option value="">Nenhum</option>
                <option value="PARCIAL" ${relatorioParaCorrecao?.tipo === "PARCIAL" ? "selected" : ""}>PARCIAL</option>
                <option value="FINAL" ${relatorioParaCorrecao?.tipo === "FINAL" ? "selected" : ""}>FINAL</option>
                <option value="PERIODICO" ${relatorioParaCorrecao?.tipo === "PERIODICO" ? "selected" : ""}>PERIODICO</option>
              </select>
            </div>
            <div class="form-group">
              <label for="reg-periodo-inicio">Início do período</label>
              <input id="reg-periodo-inicio" type="date" value="${escapeHtml(relatorioParaCorrecao?.periodo_inicio || "")}" />
            </div>
            <div class="form-group">
              <label for="reg-periodo-fim">Fim do período</label>
              <input id="reg-periodo-fim" type="date" value="${escapeHtml(relatorioParaCorrecao?.periodo_fim || "")}" />
            </div>
            <div class="form-group">
              <label for="reg-arquivo">PDF do relatório enviado</label>
              <select id="reg-arquivo">
                <option value="">Selecione um PDF já anexado</option>
              </select>
            </div>
            ` : ""}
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
        tiposPermitidos: tiposDocumentoPermitidos,
        podeAvaliar: podeAvaliarDocumento,
      })}

      <section class="card">
        <h2>Horas registradas</h2>
        ${dados.registrosHoras.length ? `<ul>${dados.registrosHoras.map((item) => `<li>${escapeHtml(formatarDataHora(item.data))} — ${escapeHtml(item.horas)}h — ${escapeHtml(item.descricao)}</li>`).join("")}</ul>` : "<p>Nenhum registro disponível.</p>"}
      </section>

      <section class="card">
        <h2>Relatórios</h2>
        ${dados.relatorios.length ? `<ul>${dados.relatorios.map((item) => `
          <li>
            <strong>${escapeHtml(item.tipo)}</strong> — ${escapeHtml(
              item.periodo_inicio && item.periodo_fim
                ? `${formatarData(item.periodo_inicio)} a ${formatarData(item.periodo_fim)}`
                : item.periodo || "—"
            )} — ${escapeHtml(item.estado_avaliacao)}
            ${item.justificativa_avaliacao ? `<p>${escapeHtml(item.justificativa_avaliacao)}</p>` : ""}
            ${podeAvaliarRelatorio &&
              item.estado_avaliacao === "PENDENTE" &&
              (item.tipo === "FINAL"
                ? sol.status === "EM_AVALIACAO_FINAL"
                : sol.status === "EM_EXECUCAO") ? `
              <form class="form-avaliar-relatorio" data-report-id="${escapeHtml(item.id)}">
                <div class="form-group">
                  <label for="report-result-${escapeHtml(item.id)}">Avaliação do Professor</label>
                  <select id="report-result-${escapeHtml(item.id)}" name="resultado">
                    <option value="APROVADO">Aprovado</option>
                    <option value="SOLICITAR_AJUSTE">Solicitar correção</option>
                  </select>
                </div>
                <div class="form-group">
                  <label for="report-reason-${escapeHtml(item.id)}">Justificativa</label>
                  <textarea id="report-reason-${escapeHtml(item.id)}" name="justificativa" rows="2" required></textarea>
                </div>
                <button type="submit" class="btn btn-outline">Registrar avaliação</button>
              </form>
            ` : ""}
          </li>
        `).join("")}</ul>` : "<p>Nenhum relatório disponível.</p>"}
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

    const tipoRelatorioEl = container.querySelector("#reg-tipo");
    const arquivoRelatorioEl = container.querySelector("#reg-arquivo");
    const atualizarArquivosRelatorio = () => {
      if (!tipoRelatorioEl || !arquivoRelatorioEl) return;
      const tipoDocumento = tipoRelatorioEl.value === "FINAL"
        ? "RELATORIO_FINAL"
        : "RELATORIO_PARCIAL";
      const documentosCompativeis = dados.documentos.filter(
        (documento) => documento.tipo === tipoDocumento
      );
      arquivoRelatorioEl.innerHTML = `
        <option value="">Selecione um PDF já anexado</option>
        ${documentosCompativeis.map((documento) => `
          <option value="${escapeHtml(documento.id)}">${escapeHtml(documento.nome_arquivo)}</option>
        `).join("")}
      `;
    };
    tipoRelatorioEl?.addEventListener("change", atualizarArquivosRelatorio);
    atualizarArquivosRelatorio();

    container.querySelector("#form-acompanhamento")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      limparAlerta?.();
      const tipoRelatorio = container.querySelector("#reg-tipo")?.value || "";
      const resposta = await registrarHorasERelatorio(sol.id, usuario, {
        horas: container.querySelector("#reg-horas")?.value || 0,
        descricao: container.querySelector("#reg-desc")?.value || "",
        tipoRelatorio,
        periodoInicio: container.querySelector("#reg-periodo-inicio")?.value,
        periodoFim: container.querySelector("#reg-periodo-fim")?.value,
        arquivoId: container.querySelector("#reg-arquivo")?.value,
      });
      if (!resposta.ok) return mostrarAlerta?.(resposta.mensagem, "error");
      if (tipoRelatorio === "FINAL" && sol.status === "EM_EXECUCAO") {
        const transicaoFinal = await executarAcaoWorkflow(sol.id, usuario, {
          statusNovo: "EM_AVALIACAO_FINAL",
          motivo: "Relatório final enviado para avaliação do Professor.",
        });
        if (!transicaoFinal.ok) {
          mostrarAlerta?.(
            `Relatório registrado, mas não foi possível encaminhar para avaliação: ${transicaoFinal.mensagem}`,
            "error"
          );
          await carregarERenderizar();
          return;
        }
      }
      mostrarAlerta?.("Acompanhamento registrado.", "success");
      await carregarERenderizar();
    });

    container.querySelector("#form-seguro")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      limparAlerta?.();
      try {
        await registrarSituacaoSeguro(
          sol.id,
          container.querySelector("#seguro-status").value,
          container.querySelector("#seguro-responsavel").value
        );
        mostrarAlerta?.("Situação do seguro registrada.", "success");
        await carregarERenderizar();
      } catch (error) {
        mostrarAlerta?.(error.message, "error");
      }
    });

    container.querySelectorAll(".form-avaliar-relatorio").forEach((form) => {
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        limparAlerta?.();
        const resultado = form.querySelector('[name="resultado"]').value;
        const justificativa = form.querySelector('[name="justificativa"]').value;
        const avaliacao = await avaliarRelatorio(
          form.dataset.reportId,
          usuario,
          { resultado, justificativa }
        );
        if (!avaliacao.ok) {
          mostrarAlerta?.(avaliacao.mensagem, "error");
          return;
        }
        if (resultado === "SOLICITAR_AJUSTE") {
          const transicao = await executarAcaoWorkflow(sol.id, usuario, {
            statusNovo: "AGUARDANDO_CORRECAO",
            motivo: justificativa,
          });
          if (!transicao.ok) {
            mostrarAlerta?.(
              `Avaliação registrada, mas o processo não foi devolvido: ${transicao.mensagem}`,
              "error"
            );
            await carregarERenderizar();
            return;
          }
        }
        mostrarAlerta?.("Avaliação do relatório registrada.", "success");
        await carregarERenderizar();
      });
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
