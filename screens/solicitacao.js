import {
  listarConcedentes,
  obterSolicitacaoPorId,
  salvarSolicitacao,
} from "../scripts/api.js";
import { escapeHtml } from "../scripts/utils.js";

export async function renderSolicitacao(
  container,
  { params, sessao, navegarPara, mostrarAlerta, limparAlerta }
) {
  const usuario = sessao.usuario;
  let existente = null;

  if (params?.solicitacaoId) {
    const resposta = await obterSolicitacaoPorId(params.solicitacaoId, usuario);
    if (!resposta.ok) {
      mostrarAlerta?.(resposta.mensagem, "error");
      return navegarPara("painel");
    }
    existente = resposta.solicitacao;
  }

  let concedentes = [];
  try {
    concedentes = await listarConcedentes();
  } catch (erro) {
    mostrarAlerta?.(erro.message, "error");
  }

  container.innerHTML = `
    <section class="card" aria-labelledby="solicitacao-title">
      <div class="card-header">
        <div>
          <h1 id="solicitacao-title">${existente ? `Editar Solicitação ${escapeHtml(existente.id)}` : "Nova Solicitação de Estágio"}</h1>
          <p>Informe a modalidade e a instituição concedente.</p>
        </div>
        <button type="button" id="btn-voltar-painel" class="btn btn-outline">Voltar ao Painel</button>
      </div>

      ${
        usuario.situacaoMatricula === "IRREGULAR"
          ? `<div class="alert alert-error">A matrícula está irregular. Regularize a situação junto à Secretaria.</div>`
          : ""
      }

      <form id="form-solicitacao" novalidate>
        <div class="form-group">
          <label for="sol-modalidade">Modalidade</label>
          <select id="sol-modalidade" required>
            <option value="ESTAGIO_REGULAR" ${existente?.modalidade === "ESTAGIO_REGULAR" ? "selected" : ""}>Estágio Regular</option>
            <option value="EQUIVALENCIA" ${existente?.modalidade === "EQUIVALENCIA" ? "selected" : ""}>Equivalência</option>
            <option value="EQUIPARACAO" ${existente?.modalidade === "EQUIPARACAO" ? "selected" : ""}>Equiparação</option>
          </select>
        </div>

        <div class="form-group">
          <label for="sol-concedente">Concedente</label>
          <select id="sol-concedente" required>
            <option value="">Selecione um concedente</option>
            ${concedentes.map((item) => `
              <option value="${escapeHtml(item.id)}" ${existente?.concedente_id === item.id ? "selected" : ""}>
                ${escapeHtml(item.razao_social)}
              </option>
            `).join("")}
          </select>
        </div>

        <button type="submit" class="btn btn-primary">${existente ? "Salvar alterações" : "Criar solicitação"}</button>
      </form>
    </section>
  `;

  container.querySelector("#btn-voltar-painel").addEventListener("click", () => navegarPara("painel"));

  container.querySelector("#form-solicitacao").addEventListener("submit", async (event) => {
    event.preventDefault();
    limparAlerta?.();

    const concedenteId = Number(container.querySelector("#sol-concedente").value);
    if (!concedenteId) {
      mostrarAlerta?.("Selecione um concedente.", "error");
      return;
    }

    const resposta = await salvarSolicitacao(
      {
        id: existente?.id || null,
        modalidade: container.querySelector("#sol-modalidade").value,
        concedenteId,
      },
      usuario,
      { enviar: true }
    );

    if (!resposta.ok) {
      mostrarAlerta?.(resposta.mensagem, "error");
      return;
    }

    mostrarAlerta?.("Solicitação salva com sucesso.", "success");
    navegarPara("detalhe", { solicitacaoId: resposta.solicitacao.id });
  });
}
