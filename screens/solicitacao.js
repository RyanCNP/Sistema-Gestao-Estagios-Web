import {
  listarConcedentes,
  obterSolicitacaoPorId,
  salvarSolicitacao,
} from "../scripts/api/api-solicitacao.js";
import {
  obterPlanoAtividadePorSolicitacao,
  salvarPlanoAtividade,
} from "../scripts/api/api-plano-atividade.js";
import { escapeHtml } from "../scripts/utils.js";

export async function renderSolicitacao(
  container,
  { params, sessao, navegarPara, mostrarAlerta, limparAlerta }
) {
  const usuario = sessao.usuario;
  let existente = null;
  let planoExistente = null;

  if (params?.solicitacaoId) {
    const resposta = await obterSolicitacaoPorId(params.solicitacaoId, usuario);
    if (!resposta.ok) {
      mostrarAlerta?.(resposta.mensagem, "error");
      return navegarPara("painel");
    }
    existente = resposta.solicitacao;
    try {
      planoExistente = await obterPlanoAtividadePorSolicitacao(existente.id);
    } catch (erro) {
      mostrarAlerta?.(erro.message, "error");
      return;
    }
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
          <p>Salve a solicitação como rascunho. No dossiê, envie os documentos em PDF e acompanhe a conferência da Secretaria.</p>
        </div>
        <button type="button" id="btn-voltar-painel" class="btn btn-outline">Voltar ao Painel</button>
      </div>

      ${
        usuario.situacaoMatricula === "IRREGULAR"
          ? `<div class="alert alert-error">Para enviar um estágio regular, regularize a matrícula junto à Secretaria.</div>`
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
          <select id="sol-concedente">
            <option value="">Não se aplica / selecione</option>
            ${concedentes.map((item) => `
              <option value="${escapeHtml(item.id)}" ${existente?.concedente_id === item.id ? "selected" : ""}>
                ${escapeHtml(item.razao_social)}
              </option>
            `).join("")}
          </select>
        </div>

        <h2>Plano de atividades / comprovação</h2>
        <p>Informe o período e as atividades. Para estágio regular, estes dados compõem o PAE; para equivalência ou equiparação, descrevem a experiência apresentada.</p>
        <div class="form-group">
          <label for="sol-descricao-atividade">Descrição das atividades</label>
          <textarea id="sol-descricao-atividade" rows="3" maxlength="4000" required>${escapeHtml(planoExistente?.descricao || "")}</textarea>
        </div>
        <div class="form-group">
          <label for="sol-tecnicas">Técnicas e competências</label>
          <textarea id="sol-tecnicas" rows="3" maxlength="4000" required>${escapeHtml(planoExistente?.tecnicas || "")}</textarea>
        </div>
        <div class="form-group">
          <label for="sol-periodo-inicio">Início previsto</label>
          <input id="sol-periodo-inicio" type="date" value="${escapeHtml(planoExistente?.periodo_inicio || "")}" required />
        </div>
        <div class="form-group">
          <label for="sol-periodo-fim">Término previsto</label>
          <input id="sol-periodo-fim" type="date" value="${escapeHtml(planoExistente?.periodo_fim || "")}" required />
        </div>
        <div class="form-group">
          <label for="sol-horas-previstas">Horas previstas</label>
          <input id="sol-horas-previstas" type="number" min="1" step="1" value="${escapeHtml(planoExistente?.horas_previstas || "")}" required />
        </div>

        <button type="submit" class="btn btn-primary">${existente ? "Salvar alterações" : "Salvar rascunho"}</button>
      </form>
    </section>
  `;

  container.querySelector("#btn-voltar-painel").addEventListener("click", () => navegarPara("painel"));

  const modalidadeSelect = container.querySelector("#sol-modalidade");
  const concedenteSelect = container.querySelector("#sol-concedente");
  const atualizarObrigatoriedadeConcedente = () => {
    concedenteSelect.required =
      modalidadeSelect.value === "ESTAGIO_REGULAR";
  };
  modalidadeSelect.addEventListener("change", atualizarObrigatoriedadeConcedente);
  atualizarObrigatoriedadeConcedente();

  container.querySelector("#form-solicitacao").addEventListener("submit", async (event) => {
    event.preventDefault();
    limparAlerta?.();

    const modalidade = modalidadeSelect.value;
    const valorConcedente = concedenteSelect.value;
    const concedenteId = valorConcedente ? Number(valorConcedente) : null;
    if (modalidade === "ESTAGIO_REGULAR" && !concedenteId) {
      mostrarAlerta?.("Selecione um concedente.", "error");
      return;
    }

    const resposta = await salvarSolicitacao(
      {
        id: existente?.id || null,
        modalidade,
        concedenteId,
      }
    );

    if (!resposta.ok) {
      mostrarAlerta?.(resposta.mensagem, "error");
      return;
    }

    existente = resposta.solicitacao;
    try {
      planoExistente = await obterPlanoAtividadePorSolicitacao(existente.id);
      planoExistente = await salvarPlanoAtividade(
        existente.id,
        {
          descricao: container.querySelector("#sol-descricao-atividade").value,
          tecnicas: container.querySelector("#sol-tecnicas").value,
          periodo_inicio: container.querySelector("#sol-periodo-inicio").value,
          periodo_fim: container.querySelector("#sol-periodo-fim").value,
          horas_previstas: container.querySelector("#sol-horas-previstas").value,
        },
        planoExistente?.id
      );
    } catch (erro) {
      mostrarAlerta?.(
        `Rascunho ${existente.id} salvo, mas os dados do plano não foram salvos: ${erro.message}`,
        "error"
      );
      return;
    }

    mostrarAlerta?.(
      "Dados e plano salvos. O status não foi avançado.",
      "success"
    );
    navegarPara("detalhe", { solicitacaoId: resposta.solicitacao.id });
  });
}
