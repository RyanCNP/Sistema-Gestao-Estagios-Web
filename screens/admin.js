import { PERFIS } from "../scripts/service/auth.service.js";
import { renderAdminContas } from "./admin-contas.js";
import { renderAdminCatalogos } from "./admin-catalogos.js";

export async function renderAdmin(
  container,
  { sessao, navegarPara, mostrarAlerta, limparAlerta }
) {
  const usuario = sessao.usuario;
  if (![PERFIS.SECRETARIA, PERFIS.ADMIN].includes(usuario.perfil)) {
    mostrarAlerta?.("Acesso restrito à Secretaria e ao Administrador técnico.", "error");
    return navegarPara("painel");
  }

  container.innerHTML = `
    <section class="card">
      <div class="card-header">
        <div>
          <h1>Cadastros e parâmetros</h1>
          <p>As operações disponíveis dependem do perfil e das permissões da API.</p>
        </div>
        <button type="button" id="btn-voltar-painel" class="btn btn-outline">Voltar</button>
      </div>
    </section>
    <div id="admin-contas"></div>
    <div id="admin-catalogos"></div>
  `;

  container.querySelector("#btn-voltar-painel").addEventListener("click", () => {
    navegarPara("painel");
  });

  await Promise.all([
    renderAdminContas(container.querySelector("#admin-contas"), {
      usuario,
      mostrarAlerta,
      limparAlerta,
    }),
    renderAdminCatalogos(container.querySelector("#admin-catalogos"), {
      usuario,
      mostrarAlerta,
      limparAlerta,
    }),
  ]);
}
