import {
  baixarDocumento,
  enviarDocumento,
  MAX_PDF_SIZE_BYTES,
  registrarAvaliacaoDocumento,
} from "../scripts/api/api-documentos.js";
import { escapeHtml, formatarDataHora } from "../scripts/utils.js";

const TIPOS_DOCUMENTO = Object.freeze({
  TCE: "Termo de Compromisso de Estágio (TCE)",
  PAE: "Plano de Atividades de Estágio (PAE)",
  COMPROVANTE_VINCULO: "Comprovante de vínculo ou experiência",
  RELATORIO_ORIENTADOR: "Relatório do orientador",
  COMPROVANTE_SEGURO: "Comprovante de seguro contra acidentes pessoais",
  RELATORIO_PARCIAL: "Relatório parcial",
  RELATORIO_FINAL: "Relatório final",
  OUTRO: "Outro documento",
});

const RESULTADOS_AVALIACAO = Object.freeze({
  APROVADO: "Aprovado",
  AJUSTE_NECESSARIO: "Ajuste necessário",
});

export function documentosAguardamConferencia(documentos = []) {
  const documentoMaisRecentePorTipo = new Map();
  documentos.forEach((documento) =>
    documentoMaisRecentePorTipo.set(documento.tipo, documento)
  );
  return [...documentoMaisRecentePorTipo.values()].some((documento) => {
    const avaliacoes = Array.isArray(documento.avaliacoes)
      ? documento.avaliacoes
      : [];
    const ultimaAvaliacao = avaliacoes.at(-1);
    return (
      ultimaAvaliacao?.resultado !== "APROVADO" ||
      ultimaAvaliacao?.perfil_avaliador !== "SECRETARIA"
    );
  });
}

function renderAvaliacoes(avaliacoes = []) {
  if (!avaliacoes.length) {
    return "<p>Conferência documental pendente.</p>";
  }

  return `
    <ol class="document-review-history">
      ${avaliacoes.map((avaliacao) => `
        <li>
          <strong>${escapeHtml(RESULTADOS_AVALIACAO[avaliacao.resultado] || avaliacao.resultado)}</strong>
          — ${escapeHtml(avaliacao.avaliador?.nome || "Secretaria")}
          (${escapeHtml(avaliacao.perfil_avaliador)})
          — ${escapeHtml(formatarDataHora(avaliacao.data_hora))}
          <p>${escapeHtml(avaliacao.justificativa)}</p>
        </li>
      `).join("")}
    </ol>
  `;
}

function renderDocumento(documento, { podeAvaliar }) {
  const tipo = TIPOS_DOCUMENTO[documento.tipo] || documento.tipo;
  const avaliacoes = Array.isArray(documento.avaliacoes)
    ? documento.avaliacoes
    : [];
  const ultimaAvaliacao = avaliacoes.at(-1);

  return `
    <li class="document-entry">
      <div class="document-entry-heading">
        <div>
          <strong>${escapeHtml(tipo)}</strong>
          <span>${escapeHtml(documento.nome_arquivo)}</span>
          <small>Enviado em ${escapeHtml(formatarDataHora(documento.data_envio))}</small>
        </div>
        <button
          type="button"
          class="btn btn-outline btn-download-documento"
          data-document-id="${escapeHtml(documento.id)}"
          data-filename="${escapeHtml(documento.nome_arquivo)}"
        >Baixar PDF</button>
      </div>
      <p class="document-review-status">
        Situação: ${escapeHtml(
          ultimaAvaliacao
            ? RESULTADOS_AVALIACAO[ultimaAvaliacao.resultado] ||
                ultimaAvaliacao.resultado
            : "Aguardando conferência da Secretaria"
        )}
      </p>
      ${renderAvaliacoes(avaliacoes)}
      ${podeAvaliar ? `
        <form class="form-review-document" data-document-id="${escapeHtml(documento.id)}">
          <div class="form-group">
            <label for="review-result-${escapeHtml(documento.id)}">Conferência documental</label>
            <select id="review-result-${escapeHtml(documento.id)}" name="resultado" required>
              <option value="APROVADO">Aprovado</option>
              <option value="AJUSTE_NECESSARIO">Solicitar correção</option>
            </select>
          </div>
          <div class="form-group">
            <label for="review-reason-${escapeHtml(documento.id)}">Justificativa</label>
            <textarea id="review-reason-${escapeHtml(documento.id)}" name="justificativa" rows="2" maxlength="1000" required></textarea>
          </div>
          <button type="submit" class="btn btn-outline">Registrar conferência</button>
        </form>
      ` : ""}
    </li>
  `;
}

export function renderSecaoDocumentos(documentos, options) {
  const tiposPermitidos = options.tiposPermitidos || Object.keys(TIPOS_DOCUMENTO);
  return `
    <section class="card" aria-labelledby="documentos-title">
      <h2 id="documentos-title">Documentos anexados</h2>
      <p>A Secretaria registra a conferência documental. A análise do conteúdo é humana; este protótipo não valida assinaturas nem substitui assinatura oficial.</p>
      ${options.podeEnviar ? `
        <form id="form-upload-documento" class="document-upload-form">
          <div class="form-group">
            <label for="documento-tipo">Tipo de documento</label>
            <select id="documento-tipo" name="tipo" required>
              ${tiposPermitidos.map((tipo) => [tipo, TIPOS_DOCUMENTO[tipo]]).map(([tipo, label]) => `
                <option value="${escapeHtml(tipo)}">${escapeHtml(label)}</option>
              `).join("")}
            </select>
          </div>
          <div class="form-group">
            <label for="documento-arquivo">Arquivo PDF (máximo 10 MB)</label>
            <input id="documento-arquivo" name="arquivo" type="file" accept=".pdf,application/pdf" required />
          </div>
          <button type="submit" class="btn btn-primary">Enviar documento</button>
        </form>
      ` : ""}
      ${documentos.length
        ? `<ul class="document-list">${documentos.map((documento) =>
            renderDocumento(documento, options)
          ).join("")}</ul>`
        : "<p>Nenhum documento foi enviado.</p>"}
    </section>
  `;
}

function setFormBusy(form, busy) {
  form.querySelectorAll("button").forEach((button) => {
    button.disabled = busy;
  });
}

function startDownload(blob, filename) {
  const safeFilename = filename.replace(/[\\/]/g, "_");
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = safeFilename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export function conectarEventosDocumentos(
  container,
  { solicitacaoId, onUpdated, mostrarAlerta, limparAlerta }
) {
  container
    .querySelector("#form-upload-documento")
    ?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const arquivo = form.querySelector('[name="arquivo"]').files?.[0];
      if (!arquivo) {
        mostrarAlerta?.("Selecione um arquivo PDF.", "error");
        return;
      }
      if (
        arquivo.type !== "application/pdf" ||
        !arquivo.name.toLowerCase().endsWith(".pdf")
      ) {
        mostrarAlerta?.("Somente arquivos PDF são aceitos.", "error");
        return;
      }
      if (arquivo.size > MAX_PDF_SIZE_BYTES) {
        mostrarAlerta?.("O tamanho máximo permitido por arquivo é 10 MB.", "error");
        return;
      }

      limparAlerta?.();
      setFormBusy(form, true);
      try {
        await enviarDocumento(
          solicitacaoId,
          form.querySelector('[name="tipo"]').value,
          arquivo
        );
        mostrarAlerta?.("Documento enviado para conferência.", "success");
        await onUpdated();
      } catch (error) {
        mostrarAlerta?.(error.message, "error");
      } finally {
        if (form.isConnected) setFormBusy(form, false);
      }
    });

  container.querySelectorAll(".btn-download-documento").forEach((button) => {
    button.addEventListener("click", async () => {
      limparAlerta?.();
      button.disabled = true;
      try {
        const arquivo = await baixarDocumento(button.dataset.documentId);
        startDownload(arquivo, button.dataset.filename || "documento.pdf");
      } catch (error) {
        mostrarAlerta?.(error.message, "error");
      } finally {
        button.disabled = false;
      }
    });
  });

  container.querySelectorAll(".form-review-document").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      limparAlerta?.();
      setFormBusy(form, true);
      try {
        await registrarAvaliacaoDocumento(
          form.dataset.documentId,
          form.querySelector('[name="resultado"]').value,
          form.querySelector('[name="justificativa"]').value
        );
        mostrarAlerta?.("Conferência documental registrada.", "success");
        await onUpdated();
      } catch (error) {
        mostrarAlerta?.(error.message, "error");
      } finally {
        if (form.isConnected) setFormBusy(form, false);
      }
    });
  });
}
